import { create } from "zustand";

export interface Device {
  id: string;
  name: string;
  type: string;
  connectionType: "ethernet" | "serial";
  ip_address?: string;
  port?: number;
  serial_port?: string;
  baud_rate?: number;
  data_bits?: number;
  parity?: string;
  stop_bits?: number;
  status: "online" | "offline" | "warning" | "error";
  group_id?: string;
  group_name?: string;
  firmware_version?: string;
  last_seen?: string;
  created_at?: string;
  updated_at?: string;
}

export interface DeviceGroup {
  id: string;
  name: string;
  description?: string;
  created_at?: string;
  device_count?: number;
}

interface DeviceState {
  devices: Device[];
  deviceGroups: DeviceGroup[];
  selectedDevices: string[];
  scanResults: Device[];
  scanning: boolean;
  loading: boolean;
  error: string | null;
  notification: { type: "success" | "error" | "info"; message: string } | null;
  fetchDevices: () => Promise<void>;
  scanDevices: () => Promise<void>;
  addDevice: (device: Partial<Device>) => Promise<void>;
  updateDevice: (id: string, data: Partial<Device>) => Promise<void>;
  deleteDevice: (id: string) => Promise<void>;
  connectDevice: (id: string) => Promise<void>;
  disconnectDevice: (id: string) => Promise<void>;
  toggleDeviceSelection: (id: string) => void;
  selectAllDevices: () => void;
  clearSelection: () => void;
  batchOperation: (deviceIds: string[], operation: string) => Promise<void>;
  fetchGroups: () => Promise<void>;
  createGroup: (group: Partial<DeviceGroup>) => Promise<void>;
  updateGroup: (id: string, data: Partial<DeviceGroup>) => Promise<void>;
  deleteGroup: (id: string) => Promise<void>;
  clearNotification: () => void;
}

const notify = (
  set: (partial: Partial<DeviceState>) => void,
  type: "success" | "error" | "info",
  message: string
) => {
  set({ notification: { type, message } });
  setTimeout(() => {
    set({ notification: null });
  }, 3000);
};

export const useDeviceStore = create<DeviceState>((set, get) => ({
  devices: [],
  deviceGroups: [],
  selectedDevices: [],
  scanResults: [],
  scanning: false,
  loading: false,
  error: null,
  notification: null,

  fetchDevices: async () => {
    set({ loading: true, error: null });
    try {
      const res = await fetch("/api/devices");
      if (!res.ok) throw new Error("获取设备列表失败");
      const result = await res.json();
      set({ devices: result.data || result, loading: false });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  scanDevices: async () => {
    set({ scanning: true, scanResults: [], error: null });
    try {
      const res = await fetch("/api/devices/scan", { method: "POST" });
      if (!res.ok) throw new Error("扫描设备失败");
      const result = await res.json();
      const scanResults = result.data || result;
      set({ scanResults, scanning: false });
      notify(set, "success", `扫描完成，发现 ${scanResults.length} 台设备`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ scanning: false, error: msg });
      notify(set, "error", msg);
    }
  },

  addDevice: async (device) => {
    try {
      const res = await fetch("/api/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(device),
      });
      if (!res.ok) throw new Error("添加设备失败");
      const result = await res.json();
      const newDevice = result.data || result;
      set((s) => ({ devices: [...s.devices, newDevice] }));
      notify(set, "success", `设备 ${device.name} 添加成功`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      notify(set, "error", msg);
    }
  },

  updateDevice: async (id, data) => {
    try {
      const res = await fetch(`/api/devices/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("更新设备失败");
      const result = await res.json();
      const updated = result.data || result;
      set((s) => ({
        devices: s.devices.map((d) => (d.id === id ? { ...d, ...updated } : d)),
      }));
      notify(set, "success", "设备更新成功");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      notify(set, "error", msg);
    }
  },

  deleteDevice: async (id) => {
    try {
      const res = await fetch(`/api/devices/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("删除设备失败");
      set((s) => ({
        devices: s.devices.filter((d) => d.id !== id),
        selectedDevices: s.selectedDevices.filter((sid) => sid !== id),
      }));
      notify(set, "info", "设备已删除");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      notify(set, "error", msg);
    }
  },

  connectDevice: async (id) => {
    try {
      const res = await fetch(`/api/devices/${id}/connect`, { method: "POST" });
      if (!res.ok) throw new Error("连接设备失败");
      set((s) => ({
        devices: s.devices.map((d) =>
          d.id === id ? { ...d, status: "online" as const } : d
        ),
      }));
      notify(set, "success", "设备连接成功");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      notify(set, "error", msg);
    }
  },

  disconnectDevice: async (id) => {
    try {
      const res = await fetch(`/api/devices/${id}/disconnect`, { method: "POST" });
      if (!res.ok) throw new Error("断开设备失败");
      set((s) => ({
        devices: s.devices.map((d) =>
          d.id === id ? { ...d, status: "offline" as const } : d
        ),
      }));
      notify(set, "info", "设备已断开");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      notify(set, "error", msg);
    }
  },

  toggleDeviceSelection: (id) => {
    set((s) => ({
      selectedDevices: s.selectedDevices.includes(id)
        ? s.selectedDevices.filter((sid) => sid !== id)
        : [...s.selectedDevices, id],
    }));
  },

  selectAllDevices: () => {
    set((s) => ({ selectedDevices: s.devices.map((d) => d.id) }));
  },

  clearSelection: () => {
    set({ selectedDevices: [] });
  },

  batchOperation: async (deviceIds, operation) => {
    try {
      const res = await fetch("/api/devices/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceIds, operation }),
      });
      if (!res.ok) throw new Error("批量操作失败");
      await get().fetchDevices();
      set({ selectedDevices: [] });
      notify(set, "success", `批量${operation}操作完成`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      notify(set, "error", msg);
    }
  },

  fetchGroups: async () => {
    try {
      const res = await fetch("/api/device-groups");
      if (!res.ok) throw new Error("获取分组失败");
      const result = await res.json();
      set({ deviceGroups: result.data || result });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg });
    }
  },

  createGroup: async (group) => {
    try {
      const res = await fetch("/api/device-groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(group),
      });
      if (!res.ok) throw new Error("创建分组失败");
      const result = await res.json();
      const newGroup = result.data || result;
      set((s) => ({ deviceGroups: [...s.deviceGroups, newGroup] }));
      notify(set, "success", "分组创建成功");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      notify(set, "error", msg);
    }
  },

  updateGroup: async (id, data) => {
    try {
      const res = await fetch(`/api/device-groups/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("更新分组失败");
      const result = await res.json();
      const updated = result.data || result;
      set((s) => ({
        deviceGroups: s.deviceGroups.map((g) => (g.id === id ? { ...g, ...updated } : g)),
      }));
      notify(set, "success", "分组更新成功");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      notify(set, "error", msg);
    }
  },

  deleteGroup: async (id) => {
    try {
      const res = await fetch(`/api/device-groups/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("删除分组失败");
      set((s) => ({ deviceGroups: s.deviceGroups.filter((g) => g.id !== id) }));
      notify(set, "info", "分组已删除");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      notify(set, "error", msg);
    }
  },

  clearNotification: () => set({ notification: null }),
}));
