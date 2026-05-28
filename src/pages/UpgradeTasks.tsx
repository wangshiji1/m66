import { useState, useEffect } from "react";
import { useDeviceStore } from "@/stores/deviceStore";
import { useUpgradeTaskStore } from "@/stores/upgradeTaskStore";
import { useProgramStore } from "@/stores/programStore";
import {
  Plus,
  Play,
  XCircle,
  Trash2,
  Eye,
  Clock,
  CheckCircle,
  AlertCircle,
  Loader,
  Calendar,
  RefreshCw,
} from "lucide-react";

const statusColors: Record<string, string> = {
  pending: "bg-[#64748b]",
  running: "bg-[#3b82f6]",
  completed: "bg-[#22c55e]",
  failed: "bg-[#ef4444]",
  cancelled: "bg-[#f97316]",
};

const statusLabels: Record<string, string> = {
  pending: "等待中",
  running: "执行中",
  completed: "已完成",
  failed: "失败",
  cancelled: "已取消",
};

const scheduleTypeLabels: Record<string, string> = {
  immediate: "立即执行",
  once: "定时一次",
  recurring: "周期执行",
};

export default function UpgradeTasks() {
  const { devices, fetchDevices } = useDeviceStore();
  const { firmwareFiles, fetchFirmwareFiles } = useProgramStore();
  const {
    tasks,
    currentTask,
    loading,
    fetchTasks,
    fetchTaskDetail,
    createTask,
    startTask,
    cancelTask,
    deleteTask,
  } = useUpgradeTaskStore();

  const [showModal, setShowModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    firmware_id: "",
    device_ids: [] as string[],
    schedule_type: "immediate" as "immediate" | "once" | "recurring",
    schedule_time: "",
    created_by: "",
  });

  useEffect(() => {
    fetchDevices();
    fetchFirmwareFiles();
    fetchTasks();
  }, [fetchDevices, fetchFirmwareFiles, fetchTasks]);

  const handleSubmit = async () => {
    if (!formData.name || !formData.firmware_id || formData.device_ids.length === 0) {
      alert("请填写任务名称、选择固件和设备");
      return;
    }
    const success = await createTask(formData);
    if (success) {
      setShowModal(false);
      setFormData({
        name: "",
        firmware_id: "",
        device_ids: [],
        schedule_type: "immediate",
        schedule_time: "",
        created_by: "",
      });
    }
  };

  const toggleDevice = (deviceId: string) => {
    setFormData((prev) => ({
      ...prev,
      device_ids: prev.device_ids.includes(deviceId)
        ? prev.device_ids.filter((id) => id !== deviceId)
        : [...prev.device_ids, deviceId],
    }));
  };

  const onlineDevices = devices.filter((d) => d.status === "online");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            className="btn-secondary text-sm flex items-center gap-1"
            onClick={() => fetchTasks()}
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> 刷新
          </button>
        </div>
        <button className="btn-primary text-sm flex items-center gap-1" onClick={() => setShowModal(true)}>
          <Plus size={16} /> 新建升级任务
        </button>
      </div>

      <div className="card overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#2d3a4f] text-[#94a3b8]">
              <th className="p-3 text-left">任务名称</th>
              <th className="p-3 text-left">固件版本</th>
              <th className="p-3 text-left">设备数量</th>
              <th className="p-3 text-left">执行方式</th>
              <th className="p-3 text-left">进度</th>
              <th className="p-3 text-left">状态</th>
              <th className="p-3 text-left">创建时间</th>
              <th className="p-3 text-left">操作</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
              <tr key={task.id} className="table-row">
                <td className="p-3 text-[#e2e8f0]">{task.name}</td>
                <td className="p-3 text-[#94a3b8]">{task.firmware_version}</td>
                <td className="p-3 text-[#94a3b8]">
                  <span className="text-[#f97316] font-medium">{task.completed_devices}</span>
                  <span className="text-[#64748b]"> / </span>
                  <span>{task.total_devices}</span>
                </td>
                <td className="p-3 text-[#94a3b8]">{scheduleTypeLabels[task.schedule_type]}</td>
                <td className="p-3">
                  <div className="w-32 h-2 bg-[#243044] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#22c55e] transition-all"
                      style={{ width: `${task.progress}%` }}
                    />
                  </div>
                </td>
                <td className="p-3">
                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs ${statusColors[task.status]} text-white`}>
                    {statusLabels[task.status]}
                  </span>
                </td>
                <td className="p-3 text-[#64748b] text-xs">{task.created_at?.slice(0, 19).replace("T", " ")}</td>
                <td className="p-3">
                  <div className="flex items-center gap-1">
                    <button
                      className="p-1.5 text-[#94a3b8] hover:bg-[#243044] rounded"
                      onClick={() => {
                        fetchTaskDetail(task.id);
                        setShowDetailModal(true);
                      }}
                      title="查看详情"
                    >
                      <Eye size={14} />
                    </button>
                    {task.status === "pending" && (
                      <>
                        <button
                          className="p-1.5 text-[#22c55e] hover:bg-[#243044] rounded"
                          onClick={() => startTask(task.id)}
                          title="启动任务"
                        >
                          <Play size={14} />
                        </button>
                        <button
                          className="p-1.5 text-[#f97316] hover:bg-[#243044] rounded"
                          onClick={() => cancelTask(task.id)}
                          title="取消任务"
                        >
                          <XCircle size={14} />
                        </button>
                      </>
                    )}
                    {task.status !== "running" && (
                      <button
                        className="p-1.5 text-[#ef4444] hover:bg-[#243044] rounded"
                        onClick={() => deleteTask(task.id)}
                        title="删除任务"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {tasks.length === 0 && (
              <tr>
                <td colSpan={8} className="p-8 text-center text-[#64748b]">
                  暂无升级任务
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="card w-full max-w-xl max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-[#e2e8f0]">新建升级任务</h3>
              <button
                className="p-1 text-[#64748b] hover:text-[#e2e8f0]"
                onClick={() => setShowModal(false)}
              >
                <XCircle size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[#94a3b8] mb-1">任务名称</label>
                <input
                  className="input-field text-sm w-full"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="例如：产线A设备批量升级"
                />
              </div>

              <div>
                <label className="block text-sm text-[#94a3b8] mb-1">选择固件</label>
                <select
                  className="select-field text-sm w-full"
                  value={formData.firmware_id}
                  onChange={(e) => setFormData({ ...formData, firmware_id: e.target.value })}
                >
                  <option value="">请选择固件版本</option>
                  {firmwareFiles.map((fw) => (
                    <option key={fw.id} value={fw.id}>
                      {fw.name} ({fw.version})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-[#94a3b8] mb-1">执行方式</label>
                <div className="flex gap-3">
                  {(["immediate", "once"] as const).map((type) => (
                    <button
                      key={type}
                      className={`px-3 py-1.5 rounded text-sm transition-colors ${
                        formData.schedule_type === type
                          ? "bg-[#f97316] text-white"
                          : "bg-[#243044] text-[#94a3b8] hover:text-[#e2e8f0]"
                      }`}
                      onClick={() => setFormData({ ...formData, schedule_type: type })}
                    >
                      {scheduleTypeLabels[type]}
                    </button>
                  ))}
                </div>
              </div>

              {formData.schedule_type === "once" && (
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-1">执行时间</label>
                  <input
                    type="datetime-local"
                    className="input-field text-sm w-full"
                    value={formData.schedule_time}
                    onChange={(e) => setFormData({ ...formData, schedule_time: e.target.value })}
                  />
                </div>
              )}

              <div>
                <label className="block text-sm text-[#94a3b8] mb-2">
                  选择设备（已选 {formData.device_ids.length} 台）
                </label>
                <div className="max-h-48 overflow-auto border border-[#2d3a4f] rounded-md">
                  {onlineDevices.length === 0 ? (
                    <div className="p-4 text-center text-[#64748b] text-sm">暂无在线设备</div>
                  ) : (
                    onlineDevices.map((device) => (
                      <label
                        key={device.id}
                        className="flex items-center gap-3 p-2 hover:bg-[#243044] cursor-pointer border-b border-[#2d3a4f] last:border-0"
                      >
                        <input
                          type="checkbox"
                          checked={formData.device_ids.includes(device.id)}
                          onChange={() => toggleDevice(device.id)}
                          className="w-4 h-4 accent-[#f97316]"
                        />
                        <span className="text-sm text-[#e2e8f0]">{device.name}</span>
                        <span className="text-xs text-[#64748b] ml-auto">{device.type}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm text-[#94a3b8] mb-1">操作人</label>
                <input
                  className="input-field text-sm w-full"
                  value={formData.created_by}
                  onChange={(e) => setFormData({ ...formData, created_by: e.target.value })}
                  placeholder="例如：张工"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button className="btn-secondary text-sm" onClick={() => setShowModal(false)}>
                  取消
                </button>
                <button className="btn-primary text-sm" onClick={handleSubmit} disabled={loading}>
                  {loading && <Loader size={14} className="animate-spin mr-1 inline" />}
                  创建任务
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDetailModal && currentTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="card w-full max-w-2xl max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-[#e2e8f0]">任务详情</h3>
              <button
                className="p-1 text-[#64748b] hover:text-[#e2e8f0]"
                onClick={() => setShowDetailModal(false)}
              >
                <XCircle size={20} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <span className="text-xs text-[#64748b]">任务名称</span>
                <p className="text-sm text-[#e2e8f0]">{currentTask.name}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748b]">固件版本</span>
                <p className="text-sm text-[#e2e8f0]">{currentTask.firmware_version}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748b]">执行方式</span>
                <p className="text-sm text-[#e2e8f0]">{scheduleTypeLabels[currentTask.schedule_type]}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748b]">状态</span>
                <p>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${statusColors[currentTask.status]} text-white`}>
                    {statusLabels[currentTask.status]}
                  </span>
                </p>
              </div>
              <div>
                <span className="text-xs text-[#64748b]">进度</span>
                <p className="text-sm text-[#e2e8f0]">{currentTask.progress}%</p>
              </div>
              <div>
                <span className="text-xs text-[#64748b]">设备统计</span>
                <p className="text-sm text-[#e2e8f0]">
                  成功 {currentTask.completed_devices} / 失败 {currentTask.failed_devices} / 总计 {currentTask.total_devices}
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-medium text-[#94a3b8] mb-2">设备执行详情</h4>
              <div className="max-h-64 overflow-auto border border-[#2d3a4f] rounded-md">
                <table className="w-full text-sm">
                  <thead className="bg-[#243044] sticky top-0">
                    <tr className="text-[#94a3b8]">
                      <th className="p-2 text-left">设备名称</th>
                      <th className="p-2 text-left">状态</th>
                      <th className="p-2 text-left">原版本</th>
                      <th className="p-2 text-left">新版本</th>
                      <th className="p-2 text-left">完成时间</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentTask.executions?.map((exec) => (
                      <tr key={exec.id} className="border-t border-[#2d3a4f]">
                        <td className="p-2 text-[#e2e8f0]">{exec.device_name}</td>
                        <td className="p-2">
                          {exec.status === "success" && <CheckCircle size={14} className="text-[#22c55e]" />}
                          {exec.status === "failed" && <AlertCircle size={14} className="text-[#ef4444]" />}
                          {exec.status === "running" && <Loader size={14} className="text-[#3b82f6] animate-spin" />}
                          {exec.status === "pending" && <Clock size={14} className="text-[#64748b]" />}
                        </td>
                        <td className="p-2 text-[#94a3b8]">{exec.old_version || "-"}</td>
                        <td className="p-2 text-[#94a3b8]">{exec.new_version || "-"}</td>
                        <td className="p-2 text-[#64748b] text-xs">
                          {exec.completed_at?.slice(0, 19).replace("T", " ") || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
