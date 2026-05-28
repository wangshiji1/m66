import { create } from "zustand";

export interface LogEntry {
  id: string;
  deviceId: string;
  level: "info" | "warn" | "error" | "debug";
  message: string;
  timestamp: string;
  source?: string;
}

export interface FaultRecord {
  id: string;
  deviceId: string;
  faultCode: string;
  description: string;
  level: "minor" | "major" | "critical";
  timestamp: string;
  resolved: boolean;
}

export interface LogStatistics {
  byLevel: { level: string; count: number }[];
  byDevice: { device: string; count: number }[];
  trend: { date: string; count: number }[];
}

type LogLevel = "info" | "warn" | "error" | "debug";
type TimeRange = "1h" | "6h" | "24h" | "7d" | "30d";

interface LogState {
  logEntries: LogEntry[];
  faultRecords: FaultRecord[];
  statistics: LogStatistics;
  logLevel: LogLevel[];
  timeRange: TimeRange;
  autoScroll: boolean;
  loading: boolean;
  error: string | null;
  notification: { type: "success" | "error" | "info"; message: string } | null;
  fetchLogs: (deviceId: string) => Promise<void>;
  fetchFaults: (deviceId: string) => Promise<void>;
  exportFaults: (deviceId: string, format: "csv" | "excel") => Promise<void>;
  fetchStatistics: (deviceId: string) => Promise<void>;
  setLogLevel: (levels: LogLevel[]) => void;
  setTimeRange: (range: TimeRange) => void;
  setAutoScroll: (enabled: boolean) => void;
  clearNotification: () => void;
}

export const useLogStore = create<LogState>((set) => ({
  logEntries: [],
  faultRecords: [],
  statistics: {
    byLevel: [],
    byDevice: [],
    trend: [],
  },
  logLevel: ["info", "warn", "error"],
  timeRange: "24h",
  autoScroll: true,
  loading: false,
  error: null,
  notification: null,

  fetchLogs: async (deviceId) => {
    set({ loading: true, error: null });
    try {
      const state = useLogStore.getState();
      const params = new URLSearchParams();
      state.logLevel.forEach((l) => params.append("level", l));
      params.set("timeRange", state.timeRange);
      const res = await fetch(`/api/logs/${deviceId}?${params}`);
      if (!res.ok) throw new Error("获取日志失败");
      const result = await res.json();
      set({ logEntries: result.data || result, loading: false });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  fetchFaults: async (deviceId) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/faults/${deviceId}`);
      if (!res.ok) throw new Error("获取故障记录失败");
      const result = await res.json();
      set({ faultRecords: result.data || result, loading: false });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  exportFaults: async (deviceId, format) => {
    try {
      const res = await fetch(
        `/api/faults/export?deviceId=${deviceId}&format=${format}`
      );
      if (!res.ok) throw new Error("导出故障记录失败");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `faults_${deviceId}.${format === "excel" ? "xlsx" : "csv"}`;
      a.click();
      window.URL.revokeObjectURL(url);
      set({ notification: { type: "success", message: "导出成功" } });
      setTimeout(() => set({ notification: null }), 3000);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ notification: { type: "error", message: msg } });
      setTimeout(() => set({ notification: null }), 3000);
    }
  },

  fetchStatistics: async (deviceId) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/faults/statistics?deviceId=${deviceId}`);
      if (!res.ok) throw new Error("获取统计数据失败");
      const result = await res.json();
      set({ statistics: result.data || result, loading: false });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  setLogLevel: (levels) => set({ logLevel: levels }),
  setTimeRange: (range) => set({ timeRange: range }),
  setAutoScroll: (enabled) => set({ autoScroll: enabled }),
  clearNotification: () => set({ notification: null }),
}));
