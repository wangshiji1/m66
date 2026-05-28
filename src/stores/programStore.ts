import { create } from "zustand";

export interface FirmwareInfo {
  id: string;
  name: string;
  version: string;
  releaseDate: string;
  size: number;
  status: "available" | "installed" | "deprecated";
  description?: string;
  deviceType?: string;
}

interface ChunkStatus {
  uploaded: boolean;
  retries: number;
  failed: boolean;
}

interface ProgramState {
  uploadProgress: number;
  uploadSpeed: string;
  uploadRemaining: string;
  uploadChecksum: string;
  uploading: boolean;
  currentVersion: string;
  targetVersion: string;
  firmwareList: FirmwareInfo[];
  upgradeLog: string[];
  upgrading: boolean;
  rollingBack: boolean;
  loading: boolean;
  error: string | null;
  notification: { type: "success" | "error" | "info"; message: string } | null;
  chunkProgress: Record<number, ChunkStatus>;
  uploadRetries: number;
  upgradePhase: string;
  upgradeId: string | null;
  upgradeProgress: number;
  maxRetries: number;
  fileChecksum: string;
  fileId: string | null;
  totalChunks: number;
  abortUpgrade: () => void;
  uploadProgram: (deviceId: string, file: File) => Promise<void>;
  upgradeFirmware: (deviceId: string, targetVersion: string) => Promise<void>;
  rollbackFirmware: (deviceId: string) => Promise<void>;
  fetchVersions: (deviceId: string) => Promise<void>;
  fetchFirmwareList: () => Promise<void>;
  clearNotification: () => void;
  resetUpload: () => void;
}

const CHUNK_SIZE = 512 * 1024;

async function computeFileChecksum(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function computeChunkChecksum(chunk: Blob): Promise<string> {
  const buffer = await chunk.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const useProgramStore = create<ProgramState>((set, get) => ({
  uploadProgress: 0,
  uploadSpeed: "",
  uploadRemaining: "",
  uploadChecksum: "",
  uploading: false,
  currentVersion: "",
  targetVersion: "",
  firmwareList: [],
  upgradeLog: [],
  upgrading: false,
  rollingBack: false,
  loading: false,
  error: null,
  notification: null,
  chunkProgress: {},
  uploadRetries: 0,
  upgradePhase: "idle",
  upgradeId: null,
  upgradeProgress: 0,
  maxRetries: 3,
  fileChecksum: "",
  fileId: null,
  totalChunks: 0,

  uploadProgram: async (deviceId, file) => {
    set({ uploading: true, uploadProgress: 0, error: null, uploadChecksum: "", fileChecksum: "", chunkProgress: {}, uploadRetries: 0 });
    try {
      const startTime = Date.now();
      const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
      const checksum = await computeFileChecksum(file);
      set({ fileChecksum: checksum, totalChunks });

      const initRes = await fetch("/api/program/upload/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          fileSize: file.size,
          fileChecksum: checksum,
          totalChunks,
          deviceId,
          version: "1.0.0",
        }),
      });
      if (!initRes.ok) throw new Error("初始化上传失败");
      const initResult = await initRes.json();
      const fileId = initResult.data.fileId;
      set({ fileId });

      const chunkStatusRes = await fetch("/api/program/upload/chunk-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId }),
      });
      const chunkStatus = await chunkStatusRes.json();
      const existingChunks = chunkStatus.data.existingChunks || [];

      const newChunkProgress: Record<number, ChunkStatus> = {};
      for (let i = 0; i < totalChunks; i++) {
        newChunkProgress[i] = { uploaded: existingChunks.includes(i), retries: 0, failed: false };
      }
      set({ chunkProgress: newChunkProgress });

      let uploadedCount = existingChunks.length;
      const failedChunks: number[] = [];

      for (let i = 0; i < totalChunks; i++) {
        if (existingChunks.includes(i)) continue;
        const chunk = file.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
        const chunkChecksum = await computeChunkChecksum(chunk);
        let success = false;
        let retries = 0;

        while (!success && retries < get().maxRetries) {
          try {
            const formData = new FormData();
            formData.append("chunk", chunk, `chunk_${i}`);
            formData.append("fileId", fileId);
            formData.append("chunkIndex", String(i));
            formData.append("totalChunks", String(totalChunks));
            formData.append("checksum", chunkChecksum);

            const chunkRes = await fetch("/api/program/upload/chunk", { method: "POST", body: formData });
            if (!chunkRes.ok) throw new Error("分块上传失败");
            success = true;
            uploadedCount++;
            set((s) => ({
              uploadProgress: Math.round((uploadedCount / totalChunks) * 100),
              chunkProgress: { ...s.chunkProgress, [i]: { uploaded: true, retries, failed: false } },
            }));
          } catch (err: unknown) {
            retries++;
            set((s) => ({
              uploadRetries: s.uploadRetries + 1,
              chunkProgress: { ...s.chunkProgress, [i]: { uploaded: false, retries, failed: retries >= get().maxRetries } },
            }));
            if (retries >= get().maxRetries) {
              failedChunks.push(i);
            }
          }
        }

        const elapsed = (Date.now() - startTime) / 1000;
        const uploadedBytes = uploadedCount * CHUNK_SIZE;
        const speed = uploadedBytes / 1024 / 1024 / elapsed;
        const remaining = ((totalChunks - uploadedCount) * CHUNK_SIZE) / (speed * 1024 * 1024);
        set({ uploadSpeed: `${speed.toFixed(1)} MB/s`, uploadRemaining: `${Math.ceil(remaining)}s` });
      }

      if (failedChunks.length > 0) {
        throw new Error(`部分分块上传失败: ${failedChunks.join(", ")}`);
      }

      const completeRes = await fetch("/api/program/upload/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId }),
      });
      if (!completeRes.ok) throw new Error("文件合并失败");
      const completeResult = await completeRes.json();

      set({
        uploading: false,
        uploadProgress: 100,
        uploadChecksum: completeResult.data.checksum,
      });
      set({ notification: { type: "success", message: "程序上传成功" } });
      setTimeout(() => set({ notification: null }), 3000);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ uploading: false, error: msg });
      set({ notification: { type: "error", message: msg } });
      setTimeout(() => set({ notification: null }), 3000);
    }
  },

  upgradeFirmware: async (deviceId, targetVersion) => {
    set({ upgrading: true, upgradeLog: [], error: null, upgradePhase: "preparing", upgradeProgress: 0 });
    try {
      const res = await fetch("/api/program/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: deviceId, firmware_id: targetVersion }),
      });
      if (!res.ok) throw new Error("启动升级失败");
      const initResult = await res.json();
      const upgradeId = initResult.data.upgradeId;
      set({ upgradeId, upgradeLog: [`[${new Date().toLocaleTimeString("zh-CN")}] 启动升级流程...`] });

      const upgradeInterval = setInterval(async () => {
        try {
          const statusRes = await fetch(`/api/program/upgrade/status/${upgradeId}`);
          if (!statusRes.ok) throw new Error("获取升级状态失败");
          const statusResult = await statusRes.json();
          const data = statusResult.data;

          set({
            upgradePhase: data.phase,
            upgradeProgress: data.progress,
            upgradeLog: [...get().upgradeLog, `[${new Date().toLocaleTimeString("zh-CN")}] ${data.phaseName}...`],
          });

          if (data.status === "success") {
            clearInterval(upgradeInterval);
            set({
              upgrading: false,
              currentVersion: targetVersion,
              upgradePhase: "done",
              upgradeLog: [...get().upgradeLog, `[${new Date().toLocaleTimeString("zh-CN")}] 升级完成: ${data.phaseName}`],
            });
            set({ notification: { type: "success", message: "固件升级成功" } });
            setTimeout(() => set({ notification: null }), 3000);
          } else if (data.status === "failed") {
            clearInterval(upgradeInterval);
            const msg = data.error || "升级失败";
            set({
              upgrading: false,
              error: msg,
              upgradeLog: [...get().upgradeLog, `[${new Date().toLocaleTimeString("zh-CN")}] 升级失败: ${msg}, 正在自动回滚...`],
            });
            await get().rollbackFirmware(deviceId);
            set({ notification: { type: "error", message: `升级失败，已自动回滚: ${msg}` } });
            setTimeout(() => set({ notification: null }), 5000);
          }
        } catch (err: unknown) {
          clearInterval(upgradeInterval);
          const msg = err instanceof Error ? err.message : "未知错误";
          set({ upgrading: false, error: msg });
          set({ upgradeLog: [...get().upgradeLog, `[${new Date().toLocaleTimeString("zh-CN")}] 状态查询失败: ${msg}`] });
          set({ notification: { type: "error", message: msg } });
          setTimeout(() => set({ notification: null }), 3000);
        }
      }, 500);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ upgrading: false, error: msg });
      set({ upgradeLog: [...get().upgradeLog, `[${new Date().toLocaleTimeString("zh-CN")}] 升级失败: ${msg}, 正在自动回滚...`] });
      await get().rollbackFirmware(deviceId);
      set({ notification: { type: "error", message: `升级失败，已自动回滚: ${msg}` } });
      setTimeout(() => set({ notification: null }), 5000);
    }
  },

  rollbackFirmware: async (deviceId) => {
    set({ rollingBack: true, error: null });
    try {
      const res = await fetch("/api/program/rollback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: deviceId, target_version: get().currentVersion || "v3.1.0" }),
      });
      if (!res.ok) throw new Error("回滚失败");
      const result = await res.json();
      const data = result.data || result;
      set((s) => ({
        rollingBack: false,
        currentVersion: data.new_version || "v3.1.0",
        upgradeLog: [...s.upgradeLog, `[${new Date().toLocaleTimeString("zh-CN")}] 已回滚至: ${data.new_version || "v3.1.0"}`],
      }));
      set({ notification: { type: "success", message: "固件回滚成功" } });
      setTimeout(() => set({ notification: null }), 3000);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ rollingBack: false, error: msg });
      set({ notification: { type: "error", message: msg } });
      setTimeout(() => set({ notification: null }), 3000);
    }
  },

  abortUpgrade: async () => {
    const { upgradeId } = get();
    if (!upgradeId) return;
    try {
      await fetch("/api/program/upgrade/abort", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ upgradeId }),
      });
      set({ upgrading: false, upgradePhase: "aborted" });
      set({ notification: { type: "info", message: "升级已中止" } });
      setTimeout(() => set({ notification: null }), 3000);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg });
      set({ notification: { type: "error", message: msg } });
      setTimeout(() => set({ notification: null }), 3000);
    }
  },

  fetchVersions: async (deviceId) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/program/versions/${deviceId}`);
      if (!res.ok) throw new Error("获取版本信息失败");
      const result = await res.json();
      const data = result.data || result;
      set({
        currentVersion: data.currentVersion || data.firmwareVersion || "",
        targetVersion: data.targetVersion || "",
        loading: false,
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  fetchFirmwareList: async () => {
    set({ loading: true, error: null });
    try {
      const res = await fetch("/api/program/firmware-list");
      if (!res.ok) throw new Error("获取固件列表失败");
      const result = await res.json();
      set({ firmwareList: result.data || result, loading: false });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  resetUpload: () => {
    set({
      uploadProgress: 0,
      uploadSpeed: "",
      uploadRemaining: "",
      uploadChecksum: "",
      chunkProgress: {},
      uploadRetries: 0,
      fileChecksum: "",
      fileId: null,
      totalChunks: 0,
    });
  },

  clearNotification: () => set({ notification: null }),
}));
