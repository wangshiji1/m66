import { create } from "zustand";

interface Device {
  id: string;
  name: string;
  type: string;
  status: string;
  firmware_version?: string;
  ip_address?: string;
}

interface ParamValue {
  id: string;
  name: string;
  value: string | number;
  unit?: string;
  min?: string | number;
  max?: string | number;
  group?: string;
}

interface ComparisonParam {
  name: string;
  group: string;
  hasDifference: boolean;
  values: Record<string, ParamValue | null>;
}

interface ComparisonGroup {
  group: string;
  params: ComparisonParam[];
}

interface ComparisonResult {
  devices: Device[];
  comparison: ComparisonGroup[];
  summary: {
    totalParams: number;
    differentParams: number;
    sameParams: number;
  };
}

interface CompareState {
  selectedDevices: string[];
  comparisonResult: ComparisonResult | null;
  loading: boolean;
  error: string | null;
  setSelectedDevices: (devices: string[]) => void;
  toggleDevice: (deviceId: string) => void;
  doComparison: (deviceIds: string[]) => Promise<boolean>;
  clearComparison: () => void;
}

export const useCompareStore = create<CompareState>((set, get) => ({
  selectedDevices: [],
  comparisonResult: null,
  loading: false,
  error: null,

  setSelectedDevices: (devices) => {
    set({ selectedDevices: devices });
  },

  toggleDevice: (deviceId) => {
    const current = get().selectedDevices;
    const next = current.includes(deviceId)
      ? current.filter(id => id !== deviceId)
      : [...current, deviceId];
    set({ selectedDevices: next });
  },

  doComparison: async (deviceIds) => {
    set({ loading: true, error: null });
    try {
      const params = new URLSearchParams();
      deviceIds.forEach(id => params.append('deviceIds', id));
      const res = await fetch(`/api/compare/compare?${params.toString()}`);
      if (!res.ok) throw new Error("参数对比失败");
      const result = await res.json();
      set({ comparisonResult: result.data, loading: false });
      return true;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
      return false;
    }
  },

  clearComparison: () => {
    set({ comparisonResult: null, selectedDevices: [], error: null });
  },
}));
