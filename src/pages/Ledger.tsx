import { useState, useEffect } from "react";
import { useDeviceStore } from "@/stores/deviceStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import {
  Search,
  Plus,
  Edit3,
  Save,
  X,
  Trash2,
  FileText,
  Wrench,
  Calendar as CalendarIcon,
  User,
  MapPin,
  Package,
  DollarSign,
} from "lucide-react";

const maintenanceTypeLabels: Record<string, string> = {
  inspection: "巡检",
  repair: "维修",
  maintenance: "维护",
  replacement: "更换",
};

const maintenanceTypeColors: Record<string, string> = {
  inspection: "bg-[#3b82f6]",
  repair: "bg-[#ef4444]",
  maintenance: "bg-[#22c55e]",
  replacement: "bg-[#f97316]",
};

export default function Ledger() {
  const { devices, fetchDevices } = useDeviceStore();
  const {
    ledgers,
    currentLedger,
    maintenanceRecords,
    loading,
    fetchLedgers,
    fetchLedger,
    updateLedger,
    fetchMaintenanceRecords,
    createMaintenanceRecord,
    deleteMaintenanceRecord,
  } = useLedgerStore();

  const [selectedDevice, setSelectedDevice] = useState("");
  const [search, setSearch] = useState("");
  const [editingLedger, setEditingLedger] = useState(false);
  const [ledgerForm, setLedgerForm] = useState({
    model: "",
    manufacturer: "",
    purchase_date: "",
    warranty_date: "",
    location: "",
    responsible_person: "",
    last_maintenance_date: "",
    next_maintenance_date: "",
    remarks: "",
  });
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [maintenanceForm, setMaintenanceForm] = useState({
    type: "inspection" as "inspection" | "repair" | "maintenance" | "replacement",
    title: "",
    description: "",
    operator: "",
    parts_used: "",
    cost: 0,
    start_time: "",
    end_time: "",
    result: "完成",
    remarks: "",
  });

  useEffect(() => {
    fetchDevices();
    fetchLedgers();
  }, [fetchDevices, fetchLedgers]);

  useEffect(() => {
    if (selectedDevice) {
      fetchLedger(selectedDevice);
      fetchMaintenanceRecords(selectedDevice);
    }
  }, [selectedDevice, fetchLedger, fetchMaintenanceRecords]);

  useEffect(() => {
    if (currentLedger) {
      setLedgerForm({
        model: currentLedger.model || "",
        manufacturer: currentLedger.manufacturer || "",
        purchase_date: currentLedger.purchase_date?.slice(0, 10) || "",
        warranty_date: currentLedger.warranty_date?.slice(0, 10) || "",
        location: currentLedger.location || "",
        responsible_person: currentLedger.responsible_person || "",
        last_maintenance_date: currentLedger.last_maintenance_date?.slice(0, 10) || "",
        next_maintenance_date: currentLedger.next_maintenance_date?.slice(0, 10) || "",
        remarks: currentLedger.remarks || "",
      });
    }
  }, [currentLedger]);

  const handleSaveLedger = async () => {
    if (!selectedDevice) return;
    const success = await updateLedger(selectedDevice, ledgerForm);
    if (success) {
      setEditingLedger(false);
    }
  };

  const handleCreateMaintenance = async () => {
    if (!selectedDevice || !maintenanceForm.title) {
      alert("请填写检修记录标题");
      return;
    }
    const success = await createMaintenanceRecord({
      ...maintenanceForm,
      device_id: selectedDevice,
    });
    if (success) {
      setShowMaintenanceModal(false);
      setMaintenanceForm({
        type: "inspection",
        title: "",
        description: "",
        operator: "",
        parts_used: "",
        cost: 0,
        start_time: "",
        end_time: "",
        result: "完成",
        remarks: "",
      });
    }
  };

  const filteredDevices = devices.filter(
    (d) => !search || d.name.toLowerCase().includes(search.toLowerCase())
  );

  const selectedLedger = ledgers.find((l) => l.device_id === selectedDevice);
  const deviceRecords = maintenanceRecords.filter((r) => r.device_id === selectedDevice);

  return (
    <div className="grid grid-cols-12 gap-4 h-full">
      <div className="col-span-3 card p-0">
        <div className="p-3 border-b border-[#2d3a4f]">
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
        <div className="max-h-[calc(100vh-200px)] overflow-auto">
          {filteredDevices.map((device) => (
            <button
              key={device.id}
              className={`w-full text-left p-3 border-b border-[#2d3a4f] hover:bg-[#243044] transition-colors ${
                selectedDevice === device.id ? "bg-[#243044] border-l-2 border-[#f97316]" : ""
              }`}
              onClick={() => setSelectedDevice(device.id)}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    device.status === "online" ? "bg-[#22c55e]" : "bg-[#64748b]"
                  }`}
                />
                <span className="text-sm text-[#e2e8f0] truncate">{device.name}</span>
              </div>
              <div className="text-xs text-[#64748b] mt-1 ml-4">{device.type}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="col-span-9 space-y-4">
        {!selectedDevice ? (
          <div className="card flex items-center justify-center h-64 text-[#64748b]">
            请从左侧选择设备查看台账
          </div>
        ) : (
          <>
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-[#e2e8f0] flex items-center gap-2">
                  <FileText size={18} /> 设备台账
                </h3>
                <button
                  className="btn-secondary text-sm flex items-center gap-1"
                  onClick={() => setEditingLedger(!editingLedger)}
                >
                  {editingLedger ? (
                    <>
                      <X size={14} /> 取消
                    </>
                  ) : (
                    <>
                      <Edit3 size={14} /> 编辑
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#64748b] mb-1">设备名称</label>
                  <p className="text-sm text-[#e2e8f0]">{selectedLedger?.device_name}</p>
                </div>
                <div>
                  <label className="block text-xs text-[#64748b] mb-1">设备类型</label>
                  <p className="text-sm text-[#e2e8f0]">{selectedLedger?.device_type}</p>
                </div>
                <div>
                  <label className="block text-xs text-[#64748b] mb-1">固件版本</label>
                  <p className="text-sm text-[#e2e8f0]">{selectedLedger?.firmware_version}</p>
                </div>
                <div>
                  <label className="block text-xs text-[#64748b] mb-1">连接方式</label>
                  <p className="text-sm text-[#e2e8f0]">{selectedLedger?.connection_type}</p>
                </div>

                <div className="col-span-2 border-t border-[#2d3a4f] pt-4 grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[#64748b] mb-1">
                      <span className="inline-flex items-center gap-1"><Package size={12} /> 型号规格</span>
                    </label>
                    {editingLedger ? (
                      <input
                        className="input-field text-sm w-full"
                        value={ledgerForm.model}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, model: e.target.value })}
                      />
                    ) : (
                      <p className="text-sm text-[#e2e8f0]">{ledgerForm.model || "-"}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-[#64748b] mb-1">生产厂商</label>
                    {editingLedger ? (
                      <input
                        className="input-field text-sm w-full"
                        value={ledgerForm.manufacturer}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, manufacturer: e.target.value })}
                      />
                    ) : (
                      <p className="text-sm text-[#e2e8f0]">{ledgerForm.manufacturer || "-"}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-[#64748b] mb-1">
                      <span className="inline-flex items-center gap-1"><CalendarIcon size={12} /> 购置日期</span>
                    </label>
                    {editingLedger ? (
                      <input
                        type="date"
                        className="input-field text-sm w-full"
                        value={ledgerForm.purchase_date}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, purchase_date: e.target.value })}
                      />
                    ) : (
                      <p className="text-sm text-[#e2e8f0]">{ledgerForm.purchase_date || "-"}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-[#64748b] mb-1">保修截止</label>
                    {editingLedger ? (
                      <input
                        type="date"
                        className="input-field text-sm w-full"
                        value={ledgerForm.warranty_date}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, warranty_date: e.target.value })}
                      />
                    ) : (
                      <p className="text-sm text-[#e2e8f0]">{ledgerForm.warranty_date || "-"}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-[#64748b] mb-1">
                      <span className="inline-flex items-center gap-1"><MapPin size={12} /> 安装位置</span>
                    </label>
                    {editingLedger ? (
                      <input
                        className="input-field text-sm w-full"
                        value={ledgerForm.location}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, location: e.target.value })}
                      />
                    ) : (
                      <p className="text-sm text-[#e2e8f0]">{ledgerForm.location || "-"}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-[#64748b] mb-1">
                      <span className="inline-flex items-center gap-1"><User size={12} /> 责任人</span>
                    </label>
                    {editingLedger ? (
                      <input
                        className="input-field text-sm w-full"
                        value={ledgerForm.responsible_person}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, responsible_person: e.target.value })}
                      />
                    ) : (
                      <p className="text-sm text-[#e2e8f0]">{ledgerForm.responsible_person || "-"}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-[#64748b] mb-1">上次维护</label>
                    {editingLedger ? (
                      <input
                        type="date"
                        className="input-field text-sm w-full"
                        value={ledgerForm.last_maintenance_date}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, last_maintenance_date: e.target.value })}
                      />
                    ) : (
                      <p className="text-sm text-[#e2e8f0]">{ledgerForm.last_maintenance_date || "-"}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-[#64748b] mb-1">下次维护</label>
                    {editingLedger ? (
                      <input
                        type="date"
                        className="input-field text-sm w-full"
                        value={ledgerForm.next_maintenance_date}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, next_maintenance_date: e.target.value })}
                      />
                    ) : (
                      <p className="text-sm text-[#e2e8f0]">{ledgerForm.next_maintenance_date || "-"}</p>
                    )}
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs text-[#64748b] mb-1">备注</label>
                    {editingLedger ? (
                      <textarea
                        className="input-field text-sm w-full"
                        rows={2}
                        value={ledgerForm.remarks}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, remarks: e.target.value })}
                      />
                    ) : (
                      <p className="text-sm text-[#e2e8f0]">{ledgerForm.remarks || "-"}</p>
                    )}
                  </div>
                </div>
              </div>

              {editingLedger && (
                <div className="flex justify-end mt-4">
                  <button className="btn-primary text-sm flex items-center gap-1" onClick={handleSaveLedger}>
                    <Save size={14} /> 保存修改
                  </button>
                </div>
              )}
            </div>

            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-[#e2e8f0] flex items-center gap-2">
                  <Wrench size={18} /> 检修记录 ({deviceRecords.length})
                </h3>
                <button
                  className="btn-primary text-sm flex items-center gap-1"
                  onClick={() => setShowMaintenanceModal(true)}
                >
                  <Plus size={14} /> 添加记录
                </button>
              </div>

              <div className="space-y-3 max-h-80 overflow-auto">
                {deviceRecords.length === 0 ? (
                  <div className="text-center py-8 text-[#64748b] text-sm">暂无检修记录</div>
                ) : (
                  deviceRecords.map((record) => (
                    <div key={record.id} className="p-3 bg-[#1a2332] rounded-lg border border-[#2d3a4f]">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-xs text-white ${maintenanceTypeColors[record.type]}`}
                          >
                            {maintenanceTypeLabels[record.type]}
                          </span>
                          <span className="text-sm font-medium text-[#e2e8f0]">{record.title}</span>
                        </div>
                        <button
                          className="p-1 text-[#64748b] hover:text-[#ef4444] hover:bg-[#243044] rounded"
                          onClick={() => deleteMaintenanceRecord(record.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      {record.description && (
                        <p className="text-sm text-[#94a3b8] mt-2">{record.description}</p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-[#64748b]">
                        <span className="flex items-center gap-1">
                          <User size={12} /> {record.operator || "未填写"}
                        </span>
                        <span className="flex items-center gap-1">
                          <CalendarIcon size={12} /> {record.start_time?.slice(0, 10)}
                        </span>
                        {record.cost && record.cost > 0 && (
                          <span className="flex items-center gap-1">
                            <DollarSign size={12} /> ¥{record.cost}
                          </span>
                        )}
                        <span className="ml-auto">{record.result}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {showMaintenanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="card w-full max-w-lg max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-[#e2e8f0]">添加检修记录</h3>
              <button
                className="p-1 text-[#64748b] hover:text-[#e2e8f0]"
                onClick={() => setShowMaintenanceModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#64748b] mb-1">类型</label>
                  <select
                    className="select-field text-sm w-full"
                    value={maintenanceForm.type}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, type: e.target.value as any })}
                  >
                    {Object.entries(maintenanceTypeLabels).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#64748b] mb-1">结果</label>
                  <select
                    className="select-field text-sm w-full"
                    value={maintenanceForm.result}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, result: e.target.value })}
                  >
                    <option value="完成">完成</option>
                    <option value="进行中">进行中</option>
                    <option value="待跟进">待跟进</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#64748b] mb-1">标题 *</label>
                <input
                  className="input-field text-sm w-full"
                  value={maintenanceForm.title}
                  onChange={(e) => setMaintenanceForm({ ...maintenanceForm, title: e.target.value })}
                  placeholder="例如：定期巡检"
                />
              </div>

              <div>
                <label className="block text-xs text-[#64748b] mb-1">描述</label>
                <textarea
                  className="input-field text-sm w-full"
                  rows={3}
                  value={maintenanceForm.description}
                  onChange={(e) => setMaintenanceForm({ ...maintenanceForm, description: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#64748b] mb-1">操作人员</label>
                  <input
                    className="input-field text-sm w-full"
                    value={maintenanceForm.operator}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, operator: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#64748b] mb-1">费用（元）</label>
                  <input
                    type="number"
                    className="input-field text-sm w-full"
                    value={maintenanceForm.cost}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, cost: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#64748b] mb-1">开始时间</label>
                  <input
                    type="datetime-local"
                    className="input-field text-sm w-full"
                    value={maintenanceForm.start_time}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, start_time: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#64748b] mb-1">结束时间</label>
                  <input
                    type="datetime-local"
                    className="input-field text-sm w-full"
                    value={maintenanceForm.end_time}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, end_time: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#64748b] mb-1">更换部件</label>
                <input
                  className="input-field text-sm w-full"
                  value={maintenanceForm.parts_used}
                  onChange={(e) => setMaintenanceForm({ ...maintenanceForm, parts_used: e.target.value })}
                  placeholder="例如：通信模块、触摸屏"
                />
              </div>

              <div>
                <label className="block text-xs text-[#64748b] mb-1">备注</label>
                <textarea
                  className="input-field text-sm w-full"
                  rows={2}
                  value={maintenanceForm.remarks}
                  onChange={(e) => setMaintenanceForm({ ...maintenanceForm, remarks: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button className="btn-secondary text-sm" onClick={() => setShowMaintenanceModal(false)}>
                  取消
                </button>
                <button className="btn-primary text-sm" onClick={handleCreateMaintenance}>
                  保存
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
