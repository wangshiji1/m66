import { useState, useEffect, useCallback } from "react";
import { useDeviceStore } from "@/stores/deviceStore";
import { useProgramStore } from "@/stores/programStore";
import { Upload, ChevronDown, FileUp, ArrowUpDown, HardDrive, CheckCircle, Clock, XCircle, RotateCcw, X, WifiOff } from "lucide-react";

const UPGRADE_PHASES = [
  { phase: "preparing", name: "准备升级", icon: Clock },
  { phase: "downloading", name: "下载固件", icon: FileUp },
  { phase: "verifying", name: "校验固件", icon: CheckCircle },
  { phase: "writing", name: "写入固件", icon: HardDrive },
  { phase: "verifying-write", name: "校验写入", icon: CheckCircle },
  { phase: "switching", name: "切换版本", icon: ArrowUpDown },
  { phase: "done", name: "升级完成", icon: CheckCircle },
];

export default function Program() {
  const { devices, fetchDevices } = useDeviceStore();
  const {
    uploadProgress, uploadSpeed, uploadRemaining, uploadChecksum, uploading,
    currentVersion, targetVersion, firmwareList, upgradeLog, upgrading,
    chunkProgress, uploadRetries, upgradePhase, upgradeProgress, fileChecksum, totalChunks,
    uploadProgram, upgradeFirmware, rollbackFirmware, fetchVersions, fetchFirmwareList, abortUpgrade, resetUpload,
    notification,
  } = useProgramStore();

  const [selectedDevice, setSelectedDevice] = useState("");
  const [tab, setTab] = useState<"upload" | "upgrade" | "firmware">("upload");
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    fetchDevices();
    fetchFirmwareList();
  }, [fetchDevices, fetchFirmwareList]);

  useEffect(() => {
    if (selectedDevice) {
      fetchVersions(selectedDevice);
    }
  }, [selectedDevice, fetchVersions]);

  const handleFileUpload = useCallback(
    (file: File) => {
      if (selectedDevice) uploadProgram(selectedDevice, file);
    },
    [selectedDevice, uploadProgram]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFileUpload(file);
    },
    [handleFileUpload]
  );

  const failedChunks = Object.entries(chunkProgress).filter(([, v]) => v.failed).map(([i]) => parseInt(i));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <label className="text-sm text-[#94a3b8]">选择设备</label>
        <div className="relative">
          <select
            className="select-field text-sm pr-8 min-w-[200px]"
            value={selectedDevice}
            onChange={(e) => setSelectedDevice(e.target.value)}
          >
            <option value="">请选择设备</option>
            {devices.filter((d) => d.status === "online").map((d) => (
              <option key={d.id} value={d.id}>{d.name} ({d.ip_address || d.serial_port})</option>
            ))}
          </select>
          <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" />
        </div>
      </div>

      <div className="flex gap-1 border-b border-[#2d3a4f]">
        {([
          { key: "upload" as const, label: "程序上传", icon: FileUp },
          { key: "upgrade" as const, label: "版本升级", icon: ArrowUpDown },
          { key: "firmware" as const, label: "固件管理", icon: HardDrive },
        ]).map((t) => (
          <button
            key={t.key}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === t.key ? "tab-active" : "tab-inactive"
            }`}
            onClick={() => setTab(t.key)}
          >
            <t.icon size={16} />
            {t.label}
          </button>
        ))}
      </div>

      {!selectedDevice ? (
        <div className="card flex items-center justify-center p-12 text-[#64748b]">
          请先选择设备
        </div>
      ) : tab === "upload" ? (
        <div className="space-y-4">
          <div
            className={`card flex flex-col items-center justify-center p-10 border-dashed transition-colors cursor-pointer ${
              dragOver ? "border-[#f97316] bg-[#f97316]/5" : "border-[#2d3a4f]"
            }`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => {
              const input = document.createElement("input");
              input.type = "file";
              input.accept = ".bin,.hex,.fw";
              input.onchange = (e) => {
                const file = (e.target as HTMLInputElement).files?.[0];
                if (file) handleFileUpload(file);
              };
              input.click();
            }}
          >
            <Upload size={40} className="text-[#64748b] mb-3" />
            <p className="text-sm text-[#94a3b8]">拖拽文件到此处或点击上传</p>
            <p className="text-xs text-[#64748b] mt-1">支持 .bin .hex .fw 格式，分块传输断点续传</p>
          </div>

          {uploading && (
            <div className="card p-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-[#94a3b8]">上传进度</span>
                <span className="data-value text-[#f97316]">{uploadProgress}%</span>
              </div>
              <div className="overflow-hidden rounded-full bg-[#243044] h-2">
                <div className="h-full rounded-full bg-[#f97316] transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
              </div>
              <div className="flex justify-between text-xs text-[#64748b]">
                <span>速度: {uploadSpeed}</span>
                <span>剩余: {uploadRemaining}</span>
                {uploadRetries > 0 && <span className="text-[#f59e0b]">重试: {uploadRetries} 次</span>}
              </div>

              {totalChunks > 0 && (
                <div className="pt-2 border-t border-[#2d3a4f]">
                  <p className="text-xs text-[#94a3b8] mb-2">分块传输状态 (共 {totalChunks} 块)</p>
                  <div className="flex flex-wrap gap-1 max-h-24 overflow-auto">
                    {Array.from({ length: totalChunks }).map((_, i) => {
                      const status = chunkProgress[i] || { uploaded: false, failed: false };
                      return (
                        <div
                          key={i}
                          title={`分块 ${i + 1}: ${status.uploaded ? "已上传" : status.failed ? "上传失败" : "待上传"}`}
                          className={`w-3 h-3 rounded-sm ${
                            status.uploaded ? "bg-[#22c55e]" : status.failed ? "bg-[#ef4444]" : "bg-[#243044]"
                          }`}
                        />
                      );
                    })}
                  </div>
                  <div className="flex gap-3 mt-2 text-xs">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-[#22c55e]" />已上传</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-[#243044]" />待上传</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-[#ef4444]" />失败</span>
                  </div>
                </div>
              )}

              {failedChunks.length > 0 && (
                <div className="pt-2 border-t border-[#2d3a4f]">
                  <p className="text-xs text-[#ef4444] mb-2">以下分块上传失败，请重试</p>
                  <div className="flex gap-2">
                    <button className="btn-secondary text-xs flex items-center gap-1" onClick={() => resetUpload()}>
                      <RotateCcw size={12} /> 重新上传
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {fileChecksum && (
            <div className="card p-4">
              <p className="text-xs text-[#94a3b8] mb-1">本地文件校验和 (SHA-256)</p>
              <p className="text-xs data-value font-mono break-all">{fileChecksum}</p>
            </div>
          )}

          {uploadChecksum && (
            <div className="card p-4 flex items-center gap-3">
              <CheckCircle size={18} className="text-[#22c55e]" />
              <div>
                <p className="text-sm text-[#e2e8f0]">上传完成</p>
                <p className="text-xs data-value text-[#64748b]">服务器校验和: {uploadChecksum}</p>
                {fileChecksum === uploadChecksum && (
                  <p className="text-xs text-[#22c55e] mt-1">校验一致 ✓</p>
                )}
              </div>
            </div>
          )}
        </div>
      ) : tab === "upgrade" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="card p-4">
              <p className="text-xs text-[#64748b] mb-2">当前版本</p>
              <p className="text-xl data-value font-bold">{currentVersion || "未知"}</p>
            </div>
            <div className="card p-4">
              <p className="text-xs text-[#64748b] mb-2">目标版本</p>
              <p className="text-xl data-value font-bold text-[#f97316]">{targetVersion || "未知"}</p>
            </div>
          </div>

          {upgrading && (
            <div className="card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#94a3b8]">升级进度</span>
                <span className="data-value text-[#f97316]">{upgradeProgress}%</span>
              </div>
              <div className="overflow-hidden rounded-full bg-[#243044] h-2">
                <div className="h-full rounded-full bg-[#f97316] transition-all duration-300" style={{ width: `${upgradeProgress}%` }} />
              </div>

              <div className="pt-3 border-t border-[#2d3a4f]">
                <p className="text-xs text-[#94a3b8] mb-3">升级阶段</p>
                <div className="flex items-center gap-1">
                  {UPGRADE_PHASES.map((p, i) => {
                    const currentIdx = UPGRADE_PHASES.findIndex(ph => ph.phase === upgradePhase);
                    const completed = i < currentIdx || (i === currentIdx && upgradePhase === "done");
                    const active = i === currentIdx;
                    return (
                      <div key={p.phase} className="flex items-center flex-1">
                        <div
                          title={p.name}
                          className={`relative flex items-center justify-center w-10 h-10 rounded-full flex-shrink-0 ${
                            completed ? "bg-[#22c55e]/20 text-[#22c55e]" :
                            active ? "bg-[#f97316]/20 text-[#f97316]" :
                            "bg-[#243044] text-[#64748b]"
                          }`}
                        >
                          {completed ? <CheckCircle size={18} /> : active ? <Clock size={18} className="animate-spin" /> : <p.icon size={18} />}
                          {active && (
                            <div className="absolute -top-1 -right-1 w-3 h-3 bg-[#f97316] rounded-full animate-pulse" />
                          )}
                        </div>
                        {i < UPGRADE_PHASES.length - 1 && (
                          <div className={`flex-1 h-0.5 mx-0.5 ${completed ? "bg-[#22c55e]" : "bg-[#243044]"}`} />
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="text-center text-sm text-[#f97316] mt-3">
                  {UPGRADE_PHASES.find(p => p.phase === upgradePhase)?.name || "准备中..."}
                </p>
              </div>

              <div className="pt-3 border-t border-[#2d3a4f] flex justify-end">
                <button
                  className="btn-secondary text-xs flex items-center gap-1 text-[#ef4444]"
                  onClick={() => abortUpgrade()}
                >
                  <X size={12} /> 中止升级
                </button>
              </div>
            </div>
          )}

          {upgradePhase === "failed" && (
            <div className="card p-4 flex items-center gap-3 bg-[#ef4444]/10 border border-[#ef4444]/30">
              <WifiOff size={24} className="text-[#ef4444]" />
              <div>
                <p className="text-sm text-[#e2e8f0]">升级失败，已自动回滚至 {currentVersion}</p>
                <p className="text-xs text-[#64748b] mt-1">设备状态: 告警模式，请检查网络后重试</p>
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button
              className="btn-primary text-sm flex items-center gap-2"
              onClick={() => targetVersion && upgradeFirmware(selectedDevice, targetVersion)}
              disabled={upgrading || !targetVersion}
            >
              {upgrading ? <Clock size={14} className="animate-spin" /> : <ArrowUpDown size={14} />}
              {upgrading ? "升级中..." : "开始升级"}
            </button>
            <button
              className="btn-secondary text-sm flex items-center gap-2"
              onClick={() => rollbackFirmware(selectedDevice)}
              disabled={upgrading}
            >
              <RotateCcw size={14} />
              手动回滚
            </button>
          </div>

          {upgradeLog.length > 0 && (
            <div className="terminal-log max-h-64">
              {upgradeLog.map((log, i) => (
                <div key={i} className={`text-xs ${
                  log.includes("失败") || log.includes("错误") ? "text-[#ef4444]" :
                  log.includes("回滚") ? "text-[#f59e0b]" :
                  log.includes("完成") || log.includes("成功") ? "text-[#22c55e]" :
                  "text-[#e2e8f0]"
                }`}>{log}</div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="card overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2d3a4f] text-[#94a3b8]">
                <th className="p-3 text-left">版本</th>
                <th className="p-3 text-left">发布日期</th>
                <th className="p-3 text-left">大小</th>
                <th className="p-3 text-left">校验和</th>
                <th className="p-3 text-left">状态</th>
                <th className="p-3 text-left w-24">操作</th>
              </tr>
            </thead>
            <tbody>
              {firmwareList.map((fw) => (
                <tr key={fw.id} className="table-row">
                  <td className="p-3 data-value">{fw.version}</td>
                  <td className="p-3 text-[#94a3b8]">{fw.releaseDate}</td>
                  <td className="p-3 text-[#94a3b8]">{(fw.size / 1024).toFixed(1)} KB</td>
                  <td className="p-3 text-[#64748b] font-mono text-xs">
                    {(fw as unknown as { checksum?: string }).checksum ? (
                      <span title={(fw as unknown as { checksum: string }).checksum}>
                        {(fw as unknown as { checksum: string }).checksum.slice(0, 16)}...
                      </span>
                    ) : "-"}
                  </td>
                  <td className="p-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      fw.status === "installed" ? "bg-[#22c55e]/20 text-[#22c55e]" :
                      fw.status === "available" ? "bg-[#f97316]/20 text-[#f97316]" :
                      "bg-[#64748b]/20 text-[#64748b]"
                    }`}>
                      {fw.status === "installed" ? "已安装" : fw.status === "available" ? "可用" : "已废弃"}
                    </span>
                  </td>
                  <td className="p-3">
                    {fw.status === "installed" && (
                      <button className="btn-secondary text-xs px-2 py-1" onClick={() => rollbackFirmware(selectedDevice)}>
                        回滚
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {firmwareList.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#64748b]">暂无固件记录</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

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
