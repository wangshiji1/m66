import { create } from "zustand";

export interface DeviceLedger {
  id: string;
  device_id: string;
  device_name?: string;
  device_type?: string;
  device_status?: string;
  firmware_version?: string;
  ip_address?: string;
  connection_type?: string;
  model?: string;
  manufacturer?: string;
  purchase_date?: string;
  warranty_date?: string;
  location?: string;
  responsible_person?: string;
  last_maintenance_date?: string;
  next_maintenance_date?: string;
  remarks?: string;
  created_at: string;
  updated_at: string;
}

export interface MaintenanceRecord {
  id: string;
  device_id: string;
  device_name?: string;
  device_type?: string;
  type: "inspection" | "repair" | "maintenance" | "replacement";
  title: string;
  description?: string;
  operator?: string;
  parts_used?: string;
  cost?: number;
  start_time?: string;
  end_time?: string;
  result?: string;
  remarks?: string;
  created_at: string;
}

interface LedgerState {
  ledgers: DeviceLedger[];
  currentLedger: DeviceLedger | null;
  maintenanceRecords: MaintenanceRecord[];
  currentRecord: MaintenanceRecord | null;
  loading: boolean;
  error: string | null;
  fetchLedgers: () => Promise<void>;
  fetchLedger: (deviceId: string) => Promise<void>;
  updateLedger: (deviceId: string, data: Partial<DeviceLedger>) => Promise<boolean>;
  fetchMaintenanceRecords: (deviceId?: string) => Promise<void>;
  fetchMaintenanceRecord: (recordId: string) => Promise<void>;
  createMaintenanceRecord: (record: Partial<MaintenanceRecord>) => Promise<boolean>;
  updateMaintenanceRecord: (recordId: string, data: Partial<MaintenanceRecord>) => Promise<boolean>;
  deleteMaintenanceRecord: (recordId: string) => Promise<boolean>;
}

export const useLedgerStore = create<LedgerState>((set, get) => ({
  ledgers: [],
  currentLedger: null,
  maintenanceRecords: [],
  currentRecord: null,
  loading: false,
  error: null,

  fetchLedgers: async () => {
    set({ loading: true, error: null });
    try {
      const res = await fetch("/api/ledger/ledgers");
      if (!res.ok) throw new Error("获取设备台账失败");
      const result = await res.json();
      set({ ledgers: result.data || [], loading: false });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  fetchLedger: async (deviceId: string) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/ledger/ledgers/${deviceId}`);
      if (!res.ok) throw new Error("获取设备台账失败");
      const result = await res.json();
      set({ currentLedger: result.data, loading: false });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  updateLedger: async (deviceId: string, data) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/ledger/ledgers/${deviceId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("更新设备台账失败");
      await get().fetchLedgers();
      set({ loading: false });
      return true;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
      return false;
    }
  },

  fetchMaintenanceRecords: async (deviceId?: string) => {
    set({ loading: true, error: null });
    try {
      const url = deviceId ? `/api/ledger/maintenance?deviceId=${deviceId}` : "/api/ledger/maintenance";
      const res = await fetch(url);
      if (!res.ok) throw new Error("获取检修记录失败");
      const result = await res.json();
      set({ maintenanceRecords: result.data || [], loading: false });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  fetchMaintenanceRecord: async (recordId: string) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/ledger/maintenance/${recordId}`);
      if (!res.ok) throw new Error("获取检修记录失败");
      const result = await res.json();
      set({ currentRecord: result.data, loading: false });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  createMaintenanceRecord: async (record) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch("/api/ledger/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record),
      });
      if (!res.ok) throw new Error("创建检修记录失败");
      await get().fetchMaintenanceRecords();
      set({ loading: false });
      return true;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
      return false;
    }
  },

  updateMaintenanceRecord: async (recordId: string, data) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/ledger/maintenance/${recordId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("更新检修记录失败");
      await get().fetchMaintenanceRecords();
      set({ loading: false });
      return true;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
      return false;
    }
  },

  deleteMaintenanceRecord: async (recordId: string) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/ledger/maintenance/${recordId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("删除检修记录失败");
      await get().fetchMaintenanceRecords();
      set({ loading: false });
      return true;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
      return false;
    }
  },
}));
