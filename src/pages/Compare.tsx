import { useState, useEffect } from "react";
import { useDeviceStore } from "@/stores/deviceStore";
import { useCompareStore } from "@/stores/compareStore";
import {
  Search,
  GitCompare,
  RefreshCw,
  XCircle,
  AlertTriangle,
  CheckCircle,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

export default function Compare() {
  const { devices, fetchDevices } = useDeviceStore();
  const {
    selectedDevices,
    comparisonResult,
    loading,
    toggleDevice,
    doComparison,
    clearComparison,
  } = useCompareStore();

  const [search, setSearch] = useState("");
  const [filterDiff, setFilterDiff] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  useEffect(() => {
    if (comparisonResult) {
      const groups = comparisonResult.comparison.map((g) => g.group);
      setExpandedGroups(new Set(groups));
    }
  }, [comparisonResult]);

  const onlineDevices = devices.filter((d) => d.status === "online");
  const filteredDevices = onlineDevices.filter(
    (d) => !search || d.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleCompare = () => {
    if (selectedDevices.length < 2) {
      alert("请至少选择2台设备进行对比");
      return;
    }
    doComparison(selectedDevices);
  };

  const toggleGroup = (group: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(group)) {
        next.delete(group);
      } else {
        next.add(group);
      }
      return next;
    });
  };

  return (
    <div className="space-y-4">
      {!comparisonResult ? (
        <div className="card">
          <h3 className="text-lg font-medium text-[#e2e8f0] mb-4 flex items-center gap-2">
            <GitCompare size={20} /> 选择设备进行参数对比
          </h3>
          <p className="text-sm text-[#64748b] mb-4">请至少选择2台同类型设备进行参数配置对比</p>

          <div className="mb-4">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748b]" />
              <input
                className="input-field w-full pl-9 text-sm"
                placeholder="搜索设备"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="max-h-96 overflow-auto border border-[#2d3a4f] rounded-md">
            {filteredDevices.length === 0 ? (
              <div className="p-8 text-center text-[#64748b] text-sm">暂无在线设备</div>
            ) : (
              filteredDevices.map((device) => (
                <label
                  key={device.id}
                  className="flex items-center gap-3 p-3 hover:bg-[#243044] cursor-pointer border-b border-[#2d3a4f] last:border-0"
                >
                  <input
                    type="checkbox"
                    checked={selectedDevices.includes(device.id)}
                    onChange={() => toggleDevice(device.id)}
                    className="w-4 h-4 accent-[#f97316]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          device.status === "online" ? "bg-[#22c55e]" : "bg-[#64748b]"
                        }`}
                      />
                      <span className="text-sm text-[#e2e8f0]">{device.name}</span>
                    </div>
                    <div className="text-xs text-[#64748b] mt-1 ml-4">
                      {device.type} · {device.ip_address || device.serial_port}
                    </div>
                  </div>
                  <span className="text-xs text-[#64748b] bg-[#243044] px-2 py-0.5 rounded">
                    {device.firmware_version}
                  </span>
                </label>
              ))
            )}
          </div>

          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-[#64748b]">
              已选择 <span className="text-[#f97316] font-medium">{selectedDevices.length}</span> 台设备
            </span>
            <button
              className="btn-primary text-sm flex items-center gap-1"
              onClick={handleCompare}
              disabled={selectedDevices.length < 2 || loading}
            >
              {loading && <RefreshCw size={14} className="animate-spin" />}
              <GitCompare size={16} /> 开始对比
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-medium text-[#e2e8f0] flex items-center gap-2">
                <GitCompare size={20} /> 参数对比结果
              </h3>
              <div className="flex items-center gap-2 text-sm">
                <span className="px-2 py-0.5 bg-[#243044] text-[#94a3b8] rounded">
                  总计: {comparisonResult.summary.totalParams}
                </span>
                <span className="px-2 py-0.5 bg-[#ef4444]/20 text-[#ef4444] rounded">
                  差异: {comparisonResult.summary.differentParams}
                </span>
                <span className="px-2 py-0.5 bg-[#22c55e]/20 text-[#22c55e] rounded">
                  一致: {comparisonResult.summary.sameParams}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-sm text-[#94a3b8]">
                <input
                  type="checkbox"
                  checked={filterDiff}
                  onChange={(e) => setFilterDiff(e.target.checked)}
                  className="w-4 h-4 accent-[#f97316]"
                />
                仅显示差异
              </label>
              <button className="btn-secondary text-sm flex items-center gap-1" onClick={clearComparison}>
                <XCircle size={14} /> 重新选择
              </button>
            </div>
          </div>

          <div className="card overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#243044] sticky top-0 z-10">
                <tr className="text-[#94a3b8]">
                  <th className="p-3 text-left min-w-[180px]">参数名称</th>
                  {comparisonResult.devices.map((device) => (
                    <th key={device.id} className="p-3 text-left min-w-[180px] border-l border-[#2d3a4f]">
                      <div className="font-medium text-[#e2e8f0]">{device.name}</div>
                      <div className="text-xs text-[#64748b]">{device.type}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisonResult.comparison.map((group) => {
                  const params = filterDiff
                    ? group.params.filter((p) => p.hasDifference)
                    : group.params;

                  if (params.length === 0) return null;

                  const isExpanded = expandedGroups.has(group.group);

                  return (
                    <>
                      <tr key={group.group} className="bg-[#1a2332] border-b border-[#2d3a4f]">
                        <td
                          colSpan={comparisonResult.devices.length + 1}
                          className="p-2 cursor-pointer hover:bg-[#243044]"
                          onClick={() => toggleGroup(group.group)}
                        >
                          <div className="flex items-center gap-2">
                            {isExpanded ? (
                              <ChevronDown size={16} className="text-[#64748b]" />
                            ) : (
                              <ChevronRight size={16} className="text-[#64748b]" />
                            )}
                            <span className="font-medium text-[#e2e8f0]">{group.group}</span>
                            <span className="text-xs text-[#64748b]">
                              ({params.filter((p) => p.hasDifference).length} 项差异)
                            </span>
                          </div>
                        </td>
                      </tr>

                      {isExpanded &&
                        params.map((param) => (
                          <tr
                            key={param.name}
                            className={`table-row ${
                              param.hasDifference ? "bg-[#ef4444]/5" : ""
                            }`}
                          >
                            <td className="p-3">
                              <div className="flex items-center gap-2">
                                <span className="text-[#e2e8f0]">{param.name}</span>
                                {param.hasDifference && (
                                  <AlertTriangle size={14} className="text-[#ef4444]" />
                                )}
                              </div>
                            </td>
                            {comparisonResult.devices.map((device) => {
                              const value = param.values[device.id];
                              return (
                                <td key={device.id} className="p-3 border-l border-[#2d3a4f]">
                                  {value ? (
                                    <div>
                                      <span
                                        className={`${
                                          param.hasDifference
                                            ? "text-[#f97316]"
                                            : "text-[#e2e8f0]"
                                        }`}
                                      >
                                        {String(value.value).length > 50
                                          ? String(value.value).slice(0, 50) + "..."
                                          : String(value.value)}
                                      </span>
                                      {value.unit && (
                                        <span className="text-[#64748b] ml-1">
                                          {value.unit}
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-[#64748b]">-</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
