import { create } from "zustand";

export interface UpgradeTask {
  id: string;
  name: string;
  firmware_id: string;
  firmware_name?: string;
  firmware_version?: string;
  device_ids: string[];
  schedule_type: "immediate" | "once" | "recurring";
  schedule_time?: string;
  cron_expression?: string;
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  progress: number;
  total_devices: number;
  completed_devices: number;
  failed_devices: number;
  created_by?: string;
  started_at?: string;
  completed_at?: string;
  created_at: string;
  updated_at: string;
  executions?: TaskExecution[];
}

export interface TaskExecution {
  id: string;
  task_id: string;
  device_id: string;
  device_name?: string;
  device_type?: string;
  status: "pending" | "running" | "success" | "failed" | "skipped";
  old_version?: string;
  new_version?: string;
  error_message?: string;
  started_at?: string;
  completed_at?: string;
  created_at: string;
}

interface UpgradeTaskState {
  tasks: UpgradeTask[];
  currentTask: UpgradeTask | null;
  loading: boolean;
  error: string | null;
  fetchTasks: () => Promise<void>;
  fetchTaskDetail: (taskId: string) => Promise<void>;
  createTask: (task: Partial<UpgradeTask>) => Promise<boolean>;
  startTask: (taskId: string) => Promise<boolean>;
  cancelTask: (taskId: string) => Promise<boolean>;
  deleteTask: (taskId: string) => Promise<boolean>;
}

export const useUpgradeTaskStore = create<UpgradeTaskState>((set, get) => ({
  tasks: [],
  currentTask: null,
  loading: false,
  error: null,

  fetchTasks: async () => {
    set({ loading: true, error: null });
    try {
      const res = await fetch("/api/upgrade-tasks");
      if (!res.ok) throw new Error("获取任务列表失败");
      const result = await res.json();
      set({ tasks: result.data || [], loading: false });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  fetchTaskDetail: async (taskId: string) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/upgrade-tasks/${taskId}`);
      if (!res.ok) throw new Error("获取任务详情失败");
      const result = await res.json();
      set({ currentTask: result.data, loading: false });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  createTask: async (task) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch("/api/upgrade-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(task),
      });
      if (!res.ok) throw new Error("创建任务失败");
      await get().fetchTasks();
      set({ loading: false });
      return true;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
      return false;
    }
  },

  startTask: async (taskId: string) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/upgrade-tasks/${taskId}/start`, {
        method: "PUT",
      });
      if (!res.ok) throw new Error("启动任务失败");
      await get().fetchTasks();
      set({ loading: false });
      return true;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
      return false;
    }
  },

  cancelTask: async (taskId: string) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/upgrade-tasks/${taskId}/cancel`, {
        method: "PUT",
      });
      if (!res.ok) throw new Error("取消任务失败");
      await get().fetchTasks();
      set({ loading: false });
      return true;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
      return false;
    }
  },

  deleteTask: async (taskId: string) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/upgrade-tasks/${taskId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("删除任务失败");
      await get().fetchTasks();
      set({ loading: false });
      return true;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
      return false;
    }
  },
}));
