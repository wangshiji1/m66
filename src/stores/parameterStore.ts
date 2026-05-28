import { create } from "zustand";

export interface Parameter {
  id: string;
  name: string;
  value: string | number;
  unit?: string;
  min?: string | number;
  max?: string | number;
  group?: string;
  deviceId?: string;
  editable?: boolean;
}

export interface ParameterTemplate {
  id: string;
  name: string;
  description?: string;
  deviceType?: string;
  parameters: Parameter[];
  createdAt?: string;
  updatedAt?: string;
}

interface ParameterState {
  parameters: Parameter[];
  templates: ParameterTemplate[];
  editingParameter: string | null;
  batchMode: boolean;
  batchValues: Record<string, string | number>;
  loading: boolean;
  error: string | null;
  notification: { type: "success" | "error" | "info"; message: string } | null;
  fetchParameters: (deviceId: string) => Promise<void>;
  writeParameters: (deviceId: string, params: Record<string, string | number>) => Promise<void>;
  fetchTemplates: () => Promise<void>;
  createTemplate: (template: Partial<ParameterTemplate>) => Promise<void>;
  applyTemplate: (deviceId: string, templateId: string) => Promise<void>;
  deleteTemplate: (templateId: string) => Promise<void>;
  setEditingParameter: (id: string | null) => void;
  setBatchMode: (enabled: boolean) => void;
  setBatchValue: (paramId: string, value: string | number) => void;
  clearNotification: () => void;
}

export const useParameterStore = create<ParameterState>((set, get) => ({
  parameters: [],
  templates: [],
  editingParameter: null,
  batchMode: false,
  batchValues: {},
  loading: false,
  error: null,
  notification: null,

  fetchParameters: async (deviceId) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/parameters/${deviceId}`);
      if (!res.ok) throw new Error("获取参数失败");
      const result = await res.json();
      set({ parameters: result.data || result, loading: false });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  writeParameters: async (deviceId, params) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/parameters/${deviceId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      if (!res.ok) throw new Error("写入参数失败");
      set((s) => ({
        parameters: s.parameters.map((p) =>
          params[p.id] !== undefined ? { ...p, value: params[p.id] } : p
        ),
        loading: false,
        batchMode: false,
        batchValues: {},
        editingParameter: null,
      }));
      set({ notification: { type: "success", message: "参数写入成功" } });
      setTimeout(() => set({ notification: null }), 3000);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
      set({ notification: { type: "error", message: msg } });
      setTimeout(() => set({ notification: null }), 3000);
    }
  },

  fetchTemplates: async () => {
    set({ loading: true, error: null });
    try {
      const res = await fetch("/api/parameters/templates/list");
      if (!res.ok) throw new Error("获取模板失败");
      const result = await res.json();
      set({ templates: result.data || result, loading: false });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
    }
  },

  createTemplate: async (template) => {
    try {
      const res = await fetch("/api/parameters/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(template),
      });
      if (!res.ok) throw new Error("创建模板失败");
      const result = await res.json();
      const newTemplate = result.data || result;
      set((s) => ({ templates: [...s.templates, newTemplate] }));
      set({ notification: { type: "success", message: "模板创建成功" } });
      setTimeout(() => set({ notification: null }), 3000);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ notification: { type: "error", message: msg } });
      setTimeout(() => set({ notification: null }), 3000);
    }
  },

  applyTemplate: async (deviceId, templateId) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`/api/parameters/templates/${templateId}/apply/${deviceId}`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("应用模板失败");
      await get().fetchParameters(deviceId);
      set({ loading: false });
      set({ notification: { type: "success", message: "模板应用成功" } });
      setTimeout(() => set({ notification: null }), 3000);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ error: msg, loading: false });
      set({ notification: { type: "error", message: msg } });
      setTimeout(() => set({ notification: null }), 3000);
    }
  },

  deleteTemplate: async (templateId) => {
    try {
      const res = await fetch(`/api/parameters/templates/${templateId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("删除模板失败");
      set((s) => ({ templates: s.templates.filter((t) => t.id !== templateId) }));
      set({ notification: { type: "info", message: "模板已删除" } });
      setTimeout(() => set({ notification: null }), 3000);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "未知错误";
      set({ notification: { type: "error", message: msg } });
      setTimeout(() => set({ notification: null }), 3000);
    }
  },

  setEditingParameter: (id) => set({ editingParameter: id }),
  setBatchMode: (enabled) => set({ batchMode: enabled, batchValues: {} }),
  setBatchValue: (paramId, value) =>
    set((s) => ({ batchValues: { ...s.batchValues, [paramId]: value } })),
  clearNotification: () => set({ notification: null }),
}));
