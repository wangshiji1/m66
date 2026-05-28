import { useState, useEffect } from "react";
import { useDeviceStore } from "@/stores/deviceStore";
import { useParameterStore } from "@/stores/parameterStore";
import { ChevronDown, ChevronUp, Search, Save, Download, Upload, FileText, Trash2, Edit3, Check, X } from "lucide-react";

export default function Parameters() {
  const { devices, fetchDevices } = useDeviceStore();
  const {
    parameters, templates, editingParameter, batchMode, batchValues,
    fetchParameters, writeParameters, fetchTemplates,
    applyTemplate, deleteTemplate,
    setEditingParameter, setBatchMode, setBatchValue,
    notification,
  } = useParameterStore();

  const [selectedDevice, setSelectedDevice] = useState("");
  const [tab, setTab] = useState<"params" | "templates">("params");
  const [search, setSearch] = useState("");
  const [filterGroup, setFilterGroup] = useState("");
  const [expandedParams, setExpandedParams] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchDevices();
    fetchTemplates();
  }, [fetchDevices, fetchTemplates]);

  useEffect(() => {
    if (selectedDevice) fetchParameters(selectedDevice);
  }, [selectedDevice, fetchParameters]);

  const groups = [...new Set(parameters.map((p) => p.group).filter(Boolean))];
  const filtered = parameters.filter((p) => {
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase());
    const matchGroup = !filterGroup || p.group === filterGroup;
    return matchSearch && matchGroup;
  });

  const handleWrite = () => {
    if (!selectedDevice) return;
    const values = batchMode ? batchValues : Object.fromEntries(
      parameters.filter((p) => editingParameter === p.id).map((p) => [p.id, p.value])
    );
    if (Object.keys(values).length > 0) writeParameters(selectedDevice, values);
  };

  const isLongText = (value: string | number): boolean => {
    if (typeof value !== "string") return false;
    return value.length > 30 || value.includes("\n");
  };

  const toggleExpand = (id: string) => {
    setExpandedParams((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const renderValue = (p: { id: string; value: string | number; min?: string | number; max?: string | number }) => {
    const isEditing = editingParameter === p.id || batchMode;
    const currentValue = batchMode ? (batchValues[p.id] ?? p.value) : p.value;
    const isLong = isLongText(p.value);

    if (isEditing) {
      if (isLong || (Number(p.min) === 0 && Number(p.max) === 0 && typeof p.value === "string" && p.value.length > 20)) {
        return (
          <textarea
            className="input-field text-sm w-full min-w-[300px] max-w-[500px] resize-y"
            rows={4}
            value={String(currentValue)}
            onChange={(e) => batchMode ? setBatchValue(p.id, e.target.value) : setBatchValue(p.id, e.target.value)}
            style={{ minHeight: "100px", maxHeight: "240px" }}
          />
        );
      }
      return (
        <input
          className="input-field text-sm w-32"
          value={String(currentValue)}
          onChange={(e) => batchMode ? setBatchValue(p.id, e.target.value) : setBatchValue(p.id, e.target.value)}
        />
      );
    }

    if (isLong) {
      const expanded = expandedParams.has(p.id);
      const valueStr = String(p.value);
      const displayText = expanded ? valueStr : valueStr.slice(0, 30) + "...";

      return (
        <div className="flex flex-col gap-1 max-w-[500px]">
          <div className="flex items-start gap-2">
            <span
              className={`data-value whitespace-pre-wrap break-all ${expanded ? "block" : "inline"}`}
              style={{ wordBreak: "break-all" }}
            >
              {displayText}
            </span>
            <button
              className="p-0.5 text-[#64748b] hover:bg-[#243044] rounded flex-shrink-0"
              onClick={() => toggleExpand(p.id)}
              title={expanded ? "收起" : "展开查看"}
            >
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>
          {expanded && (
            <div className="mt-1 max-h-48 overflow-auto bg-[#0a0f1a] p-2 rounded border border-[#2d3a4f]">
              <pre className="text-xs text-[#94a3b8] whitespace-pre-wrap break-all font-sans">{valueStr}</pre>
            </div>
          )}
        </div>
      );
    }

    return <span className="data-value">{String(p.value)}</span>;
  };

  const renderRange = (p: { min?: string | number; max?: string | number; value: string | number }) => {
    if (Number(p.min) === 0 && Number(p.max) === 0 && typeof p.value === "string") {
      return "-";
    }
    return p.min !== undefined && p.max !== undefined ? `${p.min} ~ ${p.max}` : "-";
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <label className="text-sm text-[#94a3b8]">选择设备</label>
        <div className="relative">
          <select className="select-field text-sm pr-8 min-w-[200px]" value={selectedDevice} onChange={(e) => setSelectedDevice(e.target.value)}>
            <option value="">请选择设备</option>
            {devices.filter((d) => d.status === "online").map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" />
        </div>
      </div>

      <div className="flex gap-1 border-b border-[#2d3a4f]">
        <button className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${tab === "params" ? "tab-active" : "tab-inactive"}`} onClick={() => setTab("params")}>
          <FileText size={16} /> 参数配置
        </button>
        <button className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${tab === "templates" ? "tab-active" : "tab-inactive"}`} onClick={() => setTab("templates")}>
          <Save size={16} /> 参数模板
        </button>
      </div>

      {!selectedDevice ? (
        <div className="card flex items-center justify-center p-12 text-[#64748b]">请先选择设备</div>
      ) : tab === "params" ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748b]" />
              <input className="input-field w-full pl-9 text-sm" placeholder="搜索参数" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="select-field text-sm min-w-[120px]" value={filterGroup} onChange={(e) => setFilterGroup(e.target.value)}>
              <option value="">全部分组</option>
              {groups.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <div className="ml-auto flex items-center gap-2">
              <button className={`text-xs px-3 py-1.5 rounded-md transition-colors ${batchMode ? "bg-[#f97316] text-white" : "bg-[#243044] text-[#94a3b8]"}`} onClick={() => setBatchMode(!batchMode)}>
                批量编辑
              </button>
              <button className="btn-secondary text-xs flex items-center gap-1" onClick={() => fetchParameters(selectedDevice)}>
                <Download size={12} /> 读取参数
              </button>
              <button className="btn-primary text-xs flex items-center gap-1" onClick={handleWrite}>
                <Upload size={12} /> 写入参数
              </button>
            </div>
          </div>

          <div className="card overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#2d3a4f] text-[#94a3b8]">
                  <th className="p-3 text-left w-48">名称</th>
                  <th className="p-3 text-left min-w-[300px]">当前值</th>
                  <th className="p-3 text-left w-20">单位</th>
                  <th className="p-3 text-left w-36">范围</th>
                  <th className="p-3 text-left w-28">分组</th>
                  <th className="p-3 text-left w-16">编辑</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id} className="table-row align-top">
                    <td className="p-3 text-[#e2e8f0]" title={p.name}>{p.name}</td>
                    <td className="p-3">{renderValue(p)}</td>
                    <td className="p-3 text-[#64748b]">{p.unit || "-"}</td>
                    <td className="p-3 text-[#64748b] text-xs">{renderRange(p)}</td>
                    <td className="p-3 text-[#94a3b8]">{p.group || "-"}</td>
                    <td className="p-3">
                      {!batchMode && (
                        editingParameter === p.id ? (
                          <div className="flex gap-1">
                            <button className="p-1 text-[#22c55e] hover:bg-[#243044] rounded" onClick={() => { setEditingParameter(null); handleWrite(); }}>
                              <Check size={14} />
                            </button>
                            <button className="p-1 text-[#ef4444] hover:bg-[#243044] rounded" onClick={() => setEditingParameter(null)}>
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <button className="p-1 text-[#94a3b8] hover:bg-[#243044] rounded" onClick={() => setEditingParameter(p.id)}>
                            <Edit3 size={14} />
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={6} className="p-8 text-center text-[#64748b]">暂无参数数据</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {templates.map((tpl) => (
            <div key={tpl.id} className="card p-4">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="text-sm font-medium text-[#e2e8f0]">{tpl.name}</h3>
                  <p className="text-xs text-[#64748b] mt-1">{tpl.description || "无描述"}</p>
                </div>
                <span className="text-xs text-[#64748b] bg-[#243044] px-2 py-0.5 rounded">{tpl.parameters?.length || 0} 参数</span>
              </div>
              <div className="flex gap-2 mt-3">
                <button className="btn-primary text-xs px-3 py-1" onClick={() => applyTemplate(selectedDevice, tpl.id)}>应用</button>
                <button className="btn-secondary text-xs px-3 py-1 flex items-center gap-1"><Save size={12} /> 保存</button>
                <button className="p-1 text-[#ef4444] hover:bg-[#243044] rounded" onClick={() => deleteTemplate(tpl.id)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
          {templates.length === 0 && (
            <div className="col-span-2 card flex items-center justify-center p-12 text-[#64748b]">暂无参数模板</div>
          )}
        </div>
      )}

      {notification && (
        <div className={`fixed bottom-4 right-4 rounded-lg px-4 py-2 text-sm text-white shadow-lg z-50 ${
          notification.type === "success" ? "bg-[#22c55e]" : notification.type === "error" ? "bg-[#ef4444]" : "bg-[#243044]"
        }`}>{notification.message}</div>
      )}
    </div>
  );
}
