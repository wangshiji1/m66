import { useEffect, useState } from "react";
import { useDeviceStore } from "@/stores/deviceStore";
import AddDeviceModal from "@/components/AddDeviceModal";
import {
  Search,
  Plus,
  RefreshCw,
  Plug,
  Unplug,
  Pencil,
  Trash2,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";

const statusDotClass: Record<string, string> = {
  online: "status-dot-online",
  offline: "status-dot-offline",
  warning: "status-dot-warning",
  error: "status-dot-error",
};

const statusLabel: Record<string, string> = {
  online: "在线",
  offline: "离线",
  warning: "告警",
  error: "故障",
};

export default function Devices() {
  const {
    devices, deviceGroups, selectedDevices, scanning,
    fetchDevices, scanDevices, addDevice, deleteDevice,
    connectDevice, disconnectDevice, toggleDeviceSelection,
    selectAllDevices, clearSelection, fetchGroups,
    notification,
  } = useDeviceStore();

  const [showAddModal, setShowAddModal] = useState(false);
  const [showGroups, setShowGroups] = useState(true);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    fetchDevices();
    fetchGroups();
  }, [fetchDevices, fetchGroups]);

  const filtered = devices.filter(
    (d) =>
      d.name.toLowerCase().includes(filter.toLowerCase()) ||
      (d.ip_address || "").includes(filter)
  );

  const allSelected = selectedDevices.length === filtered.length && filtered.length > 0;

  return (
    <div className="flex h-full gap-4">
      <div className="flex-1 flex flex-col min-w-0">
        <div className="mb-4 flex items-center gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748b]" />
            <input
              className="input-field w-full pl-9 text-sm"
              placeholder="搜索设备名称/IP"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
          <button className="btn-primary text-sm flex items-center gap-2" onClick={scanDevices} disabled={scanning}>
            <RefreshCw size={14} className={scanning ? "animate-spin" : ""} />
            {scanning ? "扫描中..." : "扫描设备"}
          </button>
          <button className="btn-secondary text-sm flex items-center gap-2" onClick={() => setShowAddModal(true)}>
            <Plus size={14} /> 添加设备
          </button>
          <button className="btn-secondary text-sm flex items-center gap-2" onClick={() => fetchDevices()}>
            <RefreshCw size={14} /> 刷新
          </button>
        </div>

        {scanning && (
          <div className="mb-4 overflow-hidden rounded-full bg-[#243044] h-2">
            <div className="h-full rounded-full bg-[#f97316] animate-pulse" style={{ width: "60%" }} />
          </div>
        )}

        {selectedDevices.length > 0 && (
          <div className="mb-3 flex items-center gap-3 text-sm text-[#94a3b8]">
            <span>已选 {selectedDevices.length} 台设备</span>
            <button className="text-[#f97316] hover:underline text-xs" onClick={selectAllDevices}>全选</button>
            <button className="text-[#64748b] hover:underline text-xs" onClick={clearSelection}>取消选择</button>
          </div>
        )}

        <div className="card flex-1 overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2d3a4f] text-[#94a3b8]">
                <th className="p-3 text-left w-10">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={() => allSelected ? clearSelection() : selectAllDevices()}
                    className="accent-[#f97316]"
                  />
                </th>
                <th className="p-3 text-left w-10">状态</th>
                <th className="p-3 text-left">名称</th>
                <th className="p-3 text-left">类型</th>
                <th className="p-3 text-left">连接方式</th>
                <th className="p-3 text-left">IP/串口</th>
                <th className="p-3 text-left">分组</th>
                <th className="p-3 text-left">固件版本</th>
                <th className="p-3 text-left">最后在线</th>
                <th className="p-3 text-left w-32">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id} className="table-row">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedDevices.includes(d.id)}
                      onChange={() => toggleDeviceSelection(d.id)}
                      className="accent-[#f97316]"
                    />
                  </td>
                  <td className="p-3">
                    <span className={statusDotClass[d.status]} title={statusLabel[d.status]} />
                  </td>
                  <td className="p-3 font-medium text-[#e2e8f0]">{d.name}</td>
                  <td className="p-3 text-[#94a3b8]">{d.type}</td>
                  <td className="p-3 text-[#94a3b8]">{d.connectionType === "ethernet" ? "以太网" : "串口"}</td>
                  <td className="p-3 data-value text-[#94a3b8]">{d.ip_address || d.serial_port || "-"}</td>
                  <td className="p-3 text-[#94a3b8]">{d.group_name || "-"}</td>
                  <td className="p-3 data-value text-[#94a3b8]">{d.firmware_version || "-"}</td>
                  <td className="p-3 text-[#64748b] text-xs">{d.last_seen || "-"}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-1">
                      {d.status === "online" ? (
                        <button className="p-1 text-[#22c55e] hover:bg-[#243044] rounded" onClick={() => disconnectDevice(d.id)} title="断开">
                          <Unplug size={14} />
                        </button>
                      ) : (
                        <button className="p-1 text-[#f97316] hover:bg-[#243044] rounded" onClick={() => connectDevice(d.id)} title="连接">
                          <Plug size={14} />
                        </button>
                      )}
                      <button className="p-1 text-[#94a3b8] hover:bg-[#243044] rounded" title="编辑">
                        <Pencil size={14} />
                      </button>
                      <button className="p-1 text-[#ef4444] hover:bg-[#243044] rounded" onClick={() => deleteDevice(d.id)} title="删除">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-[#64748b]">
                    {scanning ? "扫描中，请稍候..." : "暂无设备，点击扫描或添加"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showGroups && (
        <div className="w-56 card p-4 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#e2e8f0]">设备分组</h3>
            <button className="text-[#64748b] hover:text-[#e2e8f0]" onClick={() => setShowGroups(false)}>
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="space-y-1 flex-1 overflow-auto">
            <div className="flex items-center gap-2 rounded px-2 py-1.5 text-sm text-[#e2e8f0] hover:bg-[#243044] cursor-pointer">
              <span className="text-[#f97316]">●</span> 全部设备
              <span className="ml-auto text-xs text-[#64748b]">{devices.length}</span>
            </div>
            {deviceGroups.map((g) => (
              <div key={g.id} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm text-[#94a3b8] hover:bg-[#243044] cursor-pointer">
                <span className="text-[#94a3b8]">●</span> {g.name}
                <span className="ml-auto text-xs text-[#64748b]">{g.device_count || 0}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!showGroups && (
        <button className="card p-2 flex items-center text-[#64748b] hover:text-[#e2e8f0]" onClick={() => setShowGroups(true)}>
          <ChevronLeft size={16} />
        </button>
      )}

      <AddDeviceModal open={showAddModal} onClose={() => setShowAddModal(false)} onSubmit={(data) => addDevice(data)} />

      {notification && (
        <div className={`fixed bottom-4 right-4 rounded-lg px-4 py-2 text-sm text-white shadow-lg z-50 ${
          notification.type === "success" ? "bg-[#22c55e]" : notification.type === "error" ? "bg-[#ef4444]" : "bg-[#243044]"
        }`}>
          {notification.message}
        </div>
      )}
    </div>
  );
}
