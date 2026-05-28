import { useEffect, useRef, useState } from "react";
import { useDeviceStore } from "@/stores/deviceStore";
import { useLogStore } from "@/stores/logStore";
import { ChevronDown, FileText, AlertTriangle, BarChart3, Download, ArrowDown } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from "recharts";

const levelColors: Record<string, string> = {
  info: "#22c55e",
  warn: "#eab308",
  error: "#ef4444",
  debug: "#64748b",
};

const PIE_COLORS = ["#22c55e", "#eab308", "#ef4444", "#64748b"];

export default function Logs() {
  const { devices, fetchDevices } = useDeviceStore();
  const {
    logEntries, faultRecords, statistics, logLevel, timeRange, autoScroll,
    fetchLogs, fetchFaults, exportFaults, fetchStatistics,
    setLogLevel, setTimeRange, setAutoScroll,
    notification,
  } = useLogStore();

  const [selectedDevice, setSelectedDevice] = useState("");
  const [tab, setTab] = useState<"logs" | "faults" | "stats">("logs");
  const logContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => { fetchDevices(); }, [fetchDevices]);

  useEffect(() => {
    if (!selectedDevice) return;
    if (tab === "logs") fetchLogs(selectedDevice);
    else if (tab === "faults") fetchFaults(selectedDevice);
    else fetchStatistics(selectedDevice);
  }, [selectedDevice, tab, fetchLogs, fetchFaults, fetchStatistics]);

  useEffect(() => {
    if (autoScroll && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logEntries, autoScroll]);

  const toggleLevel = (level: "info" | "warn" | "error" | "debug") => {
    const next = logLevel.includes(level) ? logLevel.filter((l) => l !== level) : [...logLevel, level];
    setLogLevel(next as typeof logLevel);
    if (selectedDevice) fetchLogs(selectedDevice);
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
        {([
          { key: "logs" as const, label: "运行日志", icon: FileText },
          { key: "faults" as const, label: "故障记录", icon: AlertTriangle },
          { key: "stats" as const, label: "告警统计", icon: BarChart3 },
        ]).map((t) => (
          <button key={t.key} className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${tab === t.key ? "tab-active" : "tab-inactive"}`} onClick={() => setTab(t.key)}>
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      {!selectedDevice ? (
        <div className="card flex items-center justify-center p-12 text-[#64748b]">请先选择设备</div>
      ) : tab === "logs" ? (
        <LogsView
          logEntries={logEntries}
          logLevel={logLevel}
          timeRange={timeRange}
          autoScroll={autoScroll}
          containerRef={logContainerRef}
          onToggleLevel={toggleLevel}
          onTimeRangeChange={(r) => { setTimeRange(r); fetchLogs(selectedDevice); }}
          onAutoScrollChange={setAutoScroll}
          onRefresh={() => fetchLogs(selectedDevice)}
        />
      ) : tab === "faults" ? (
        <FaultsView faultRecords={faultRecords} onExport={(fmt) => exportFaults(selectedDevice, fmt)} />
      ) : (
        <StatsView statistics={statistics} />
      )}

      {notification && (
        <div className={`fixed bottom-4 right-4 rounded-lg px-4 py-2 text-sm text-white shadow-lg z-50 ${
          notification.type === "success" ? "bg-[#22c55e]" : notification.type === "error" ? "bg-[#ef4444]" : "bg-[#243044]"
        }`}>{notification.message}</div>
      )}
    </div>
  );
}

function LogsView({ logEntries, logLevel, timeRange, autoScroll, containerRef, onToggleLevel, onTimeRangeChange, onAutoScrollChange, onRefresh }: {
  logEntries: { id: string; level: string; message: string; timestamp: string; source?: string }[];
  logLevel: string[];
  timeRange: string;
  autoScroll: boolean;
  containerRef: React.RefObject<HTMLDivElement>;
  onToggleLevel: (level: "info" | "warn" | "error" | "debug") => void;
  onTimeRangeChange: (range: "1h" | "6h" | "24h" | "7d" | "30d") => void;
  onAutoScrollChange: (v: boolean) => void;
  onRefresh: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        {(["info", "warn", "error", "debug"] as const).map((lv) => (
          <label key={lv} className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={logLevel.includes(lv)} onChange={() => onToggleLevel(lv)} className="accent-[#f97316]" />
            <span className="text-xs" style={{ color: levelColors[lv] }}>{lv.toUpperCase()}</span>
          </label>
        ))}
        <div className="h-4 w-px bg-[#2d3a4f] mx-2" />
        {(["1h", "6h", "24h", "7d", "30d"] as const).map((r) => (
          <button key={r} className={`text-xs px-2 py-1 rounded ${timeRange === r ? "bg-[#f97316] text-white" : "text-[#94a3b8] hover:bg-[#243044]"}`} onClick={() => onTimeRangeChange(r)}>
            {r}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={autoScroll} onChange={(e) => onAutoScrollChange(e.target.checked)} className="accent-[#f97316]" />
            <ArrowDown size={12} className="text-[#94a3b8]" />
            <span className="text-xs text-[#94a3b8]">自动滚动</span>
          </label>
          <button className="btn-secondary text-xs px-2 py-1" onClick={onRefresh}>刷新</button>
        </div>
      </div>

      <div ref={containerRef} className="terminal-log h-[500px] overflow-y-auto">
        {logEntries.map((entry) => (
          <div key={entry.id} className="flex gap-3 leading-relaxed">
            <span className="text-[#64748b] shrink-0">{entry.timestamp}</span>
            <span className="shrink-0 w-12 font-bold" style={{ color: levelColors[entry.level] || "#94a3b8" }}>
              [{entry.level.toUpperCase()}]
            </span>
            {entry.source && <span className="text-[#f97316] shrink-0">{entry.source}</span>}
            <span className="text-[#e2e8f0]">{entry.message}</span>
          </div>
        ))}
        {logEntries.length === 0 && (
          <div className="text-[#64748b] text-center py-8">暂无日志记录</div>
        )}
      </div>
    </div>
  );
}

function FaultsView({ faultRecords, onExport }: { faultRecords: { id: string; deviceId: string; faultCode: string; description: string; level: string; timestamp: string; resolved: boolean }[]; onExport: (fmt: "csv" | "excel") => void }) {
  const levelBadge: Record<string, string> = {
    minor: "bg-[#22c55e]/20 text-[#22c55e]",
    major: "bg-[#eab308]/20 text-[#eab308]",
    critical: "bg-[#ef4444]/20 text-[#ef4444]",
  };
  const levelLabel: Record<string, string> = { minor: "轻微", major: "严重", critical: "危急" };

  return (
    <div className="space-y-3">
      <div className="flex justify-end gap-2">
        <button className="btn-secondary text-xs" onClick={() => onExport("csv")}>导出 CSV</button>
        <button className="btn-secondary text-xs" onClick={() => onExport("excel")}>导出 Excel</button>
      </div>
      <div className="card overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#2d3a4f] text-[#94a3b8]">
              <th className="p-3 text-left">时间</th>
              <th className="p-3 text-left">设备</th>
              <th className="p-3 text-left">故障码</th>
              <th className="p-3 text-left">描述</th>
              <th className="p-3 text-left">等级</th>
              <th className="p-3 text-left">状态</th>
            </tr>
          </thead>
          <tbody>
            {faultRecords.map((f) => (
              <tr key={f.id} className="table-row">
                <td className="p-3 text-[#64748b] text-xs">{f.timestamp}</td>
                <td className="p-3 text-[#e2e8f0]">{f.deviceId}</td>
                <td className="p-3 text-[#f97316] font-mono">{f.faultCode}</td>
                <td className="p-3 text-[#94a3b8] max-w-xs truncate">{f.description}</td>
                <td className="p-3"><span className={`text-xs px-2 py-0.5 rounded-full ${levelBadge[f.level] || ""}`}>{levelLabel[f.level] || f.level}</span></td>
                <td className="p-3">{f.resolved ? <span className="text-xs text-[#22c55e]">已解决</span> : <span className="text-xs text-[#ef4444]">未解决</span>}</td>
              </tr>
            ))}
            {faultRecords.length === 0 && (
              <tr><td colSpan={6} className="p-8 text-center text-[#64748b]">暂无故障记录</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatsView({ statistics }: { statistics: { byDevice: { device: string; count: number }[]; byLevel: { level: string; count: number }[]; trend: { date: string; count: number }[] } }) {
  const chartTooltipStyle = {
    contentStyle: { backgroundColor: "#1a2332", border: "1px solid #2d3a4f", borderRadius: "8px", color: "#e2e8f0" },
    labelStyle: { color: "#94a3b8" },
  };

  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="card p-4">
        <h3 className="text-sm font-semibold text-[#e2e8f0] mb-4">故障设备分布</h3>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={statistics.byDevice}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2d3a4f" />
            <XAxis dataKey="device" tick={{ fill: "#94a3b8", fontSize: 12 }} />
            <YAxis tick={{ fill: "#94a3b8", fontSize: 12 }} />
            <Tooltip {...chartTooltipStyle} />
            <Bar dataKey="count" fill="#f97316" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="card p-4">
        <h3 className="text-sm font-semibold text-[#e2e8f0] mb-4">故障等级分布</h3>
        <ResponsiveContainer width="100%" height={250}>
          <PieChart>
            <Pie data={statistics.byLevel} dataKey="count" nameKey="level" cx="50%" cy="50%" outerRadius={80} label={({ level, count }) => `${level}: ${count}`}>
              {statistics.byLevel.map((_, i) => (
                <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip {...chartTooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="card p-4 col-span-2">
        <h3 className="text-sm font-semibold text-[#e2e8f0] mb-4">故障趋势</h3>
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={statistics.trend}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2d3a4f" />
            <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 12 }} />
            <YAxis tick={{ fill: "#94a3b8", fontSize: 12 }} />
            <Tooltip {...chartTooltipStyle} />
            <Line type="monotone" dataKey="count" stroke="#f97316" strokeWidth={2} dot={{ fill: "#f97316", r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
