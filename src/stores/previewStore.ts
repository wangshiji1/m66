import { create } from "zustand";

export interface ScreenCapture {
  id: string;
  deviceId: string;
  filePath: string;
  timestamp: string;
  thumbnail?: string;
}

interface PreviewState {
  screenImage: string | null;
  captures: ScreenCapture[];
  autoRefresh: boolean;
  refreshInterval: number;
  zoom: number;
  loading: boolean;
  error: string | null;
  notification: { type: "success" | "error" | "info"; message: string } | null;
  streaming: boolean;
  fps: number;
  quality: number;
  streamWidth: number;
  frameCount: number;
  lastFrameTime: number;
  dedupeHash: string;
  streamConnected: boolean;
  fetchScreen: (deviceId: string, quality?: number, width?: number) => Promise<void>;
  captureScreen: (deviceId: string) => Promise<void>;
  fetchCaptures: () => Promise<void>;
  deleteCapture: (captureId: string) => Promise<void>;
  setAutoRefresh: (enabled: boolean) => void;
  setRefreshInterval: (interval: number) => void;
  setZoom: (zoom: number) => void;
  setQuality: (quality: number) => void;
  setStreamWidth: (width: number) => void;
  clearNotification: () => void;
  startStream: (deviceId: string) => void;
  stopStream: () => void;
  reconnectStream: () => void;
}

let eventSource: EventSource | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempts = 0;
let lastStreamDeviceId = "";
let fpsFrameTimes: number[] = [];

function computeDedupeHash(svg: string): string {
  return `${svg.length}:${svg.substring(0, 100)}`;
}

function isDuplicateFrame(newSvg: string, oldHash: string): boolean {
  const newHash = computeDedupeHash(newSvg);
  return newHash === oldHash;
}

function updateFps(): number {
  const now = Date.now();
  fpsFrameTimes.push(now);
  fpsFrameTimes = fpsFrameTimes.filter((t) => now - t < 1000);
  return fpsFrameTimes.length;
}

export const usePreviewStore = create<PreviewState>((set, get) => ({
  screenImage: null,
  captures: [],
  autoRefresh: false,
  refreshInterval: 5,
  zoom: 100,
  loading: false,
  error: null,
  notification: null,
  streaming: false,
  fps: 0,
  quality: 60,
  streamWidth: 400,
  frameCount: 0,
  lastFrameTime: 0,
  dedupeHash: "",
  streamConnected: false,

  fetchScreen: async (deviceId, quality, width) => {
    set({ loading: true, error: null });
    try {
      const q = quality ?? 95;
      const w = width ?? 800;
      const res = await fetch(`/api/preview/${deviceId}?quality=${q}&width=${w}`);
      if (res.status === 304) {
        set({ loading: false });
        return;
      }
      if (!res.ok) throw new Error("获取屏幕画面失败");
      const svg = await res.text();
      const svgDataUrl = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
      set({
        screenImage: svgDataUrl,
        dedupeHash: computeDedupeHash(svg),
        loading: false,
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  captureScreen: async (deviceId) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/preview/${deviceId}/capture`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("截屏失败");
      const result = await res.json();
      const capture = result.data || result;
      set((s) => ({
        captures: [capture, ...s.captures],
        loading: false,
      }));
      set({ notification: { type: "success", message: "截屏保存成功" } });
      setTimeout(() => set({ notification: null }), 3000);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
      set({ notification: { type: "error", message: msg } });
      setTimeout(() => set({ notification: null }), 3000);
    }
  },

  fetchCaptures: async () => {
    try {
      const res = await fetch("/api/preview/captures/list");
      if (!res.ok) throw new Error("获取截屏列表失败");
      const result = await res.json();
      set({ captures: result.data || result });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg });
    }
  },

  deleteCapture: async (captureId) => {
    try {
      const res = await fetch(`/api/preview/captures/${captureId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("删除截屏失败");
      set((s) => ({ captures: s.captures.filter((c) => c.id !== captureId) }));
      set({ notification: { type: "info", message: "截屏已删除" } });
      setTimeout(() => set({ notification: null }), 3000);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ notification: { type: "error", message: msg } });
      setTimeout(() => set({ notification: null }), 3000);
    }
  },

  setAutoRefresh: (enabled) => {
    set({ autoRefresh: enabled });
    if (!enabled) {
      get().stopStream();
    }
  },
  setRefreshInterval: (interval) => set({ refreshInterval: interval }),
  setZoom: (zoom) => set({ zoom }),
  setQuality: (quality) => set({ quality }),
  setStreamWidth: (width) => set({ streamWidth: width }),
  clearNotification: () => set({ notification: null }),

  startStream: (deviceId) => {
    get().stopStream();
    lastStreamDeviceId = deviceId;
    reconnectAttempts = 0;
    fpsFrameTimes = [];

    const { quality, streamWidth } = get();
    const url = `/api/preview/${deviceId}/stream?quality=${quality}&width=${streamWidth}&fps=2`;
    const es = new EventSource(url);
    eventSource = es;

    set({ streaming: true, streamConnected: false });

    es.onopen = () => {
      reconnectAttempts = 0;
      set({ streamConnected: true });
    };

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const svg = data.svg as string;
        if (isDuplicateFrame(svg, get().dedupeHash)) return;

        const svgDataUrl = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
        const fps = updateFps();
        set({
          screenImage: svgDataUrl,
          dedupeHash: computeDedupeHash(svg),
          frameCount: get().frameCount + 1,
          lastFrameTime: Date.now(),
          fps,
        });
      } catch {
        // skip malformed frame
      }
    };

    es.onerror = () => {
      set({ streamConnected: false });
      es.close();
      eventSource = null;
      const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 8000);
      reconnectAttempts++;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        if (get().autoRefresh && lastStreamDeviceId) {
          get().startStream(lastStreamDeviceId);
        }
      }, delay);
    };
  },

  stopStream: () => {
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    fpsFrameTimes = [];
    set({ streaming: false, streamConnected: false, fps: 0 });
  },

  reconnectStream: () => {
    if (lastStreamDeviceId) {
      reconnectAttempts = 0;
      get().startStream(lastStreamDeviceId);
    }
  },
}));
