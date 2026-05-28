import { useEffect, useState } from "react";
import { useDeviceStore } from "@/stores/deviceStore";
import { Monitor, Wifi, WifiOff, AlertTriangle, Clock, Cable } from "lucide-react";

const statusCards = [
  { key: "online", label: "在线", icon: Wifi, color: "#22c55e", bg: "bg-[#22c55e]/10" },
  { key: "offline", label: "离线", icon: WifiOff, color: "#64748b", bg: "bg-[#64748b]/10" },
  { key: "warning", label: "告警", icon: AlertTriangle, color: "#eab308", bg: "bg-[#eab308]/10" },
] as const;

const mockOperations = [
  { id: "1", type: "连接", device: "HMI-001", timestamp: "2025-05-28 14:32:10", icon: Cable },
  { id: "2", type: "程序上传", device: "HMI-003", timestamp: "2025-05-28 14:28:05", icon: Monitor },
  { id: "3", type: "参数写入", device: "HMI-002", timestamp: "2025-05-28 14:15:30", icon: Monitor },
  { id: "4", type: "固件升级", device: "HMI-005", timestamp: "2025-05-28 13:50:22", icon: Monitor },
  { id: "5", type: "断开", device: "HMI-004", timestamp: "2025-05-28 13:40:18", icon: Cable },
];

function TopologySVG({ devices }: { devices: { id: string; name: string; status: string; x: number; y: number }[] }) {
  const centerX = 300;
  const centerY = 150;

  return (
    <svg viewBox="0 0 600 300" className="w-full h-full">
      <circle cx={centerX} cy={centerY} r={30} fill="#1a2332" stroke="#f97316" strokeWidth={2} />
      <text x={centerX} y={centerY - 2} textAnchor="middle" fill="#f97316" fontSize={11} fontWeight="bold">
        运维
      </text>
      <text x={centerX} y={centerY + 12} textAnchor="middle" fill="#f97316" fontSize={11} fontWeight="bold">
        主机
      </text>
      {devices.map((d) => {
        const statusColor =
          d.status === "online" ? "#22c55e" : d.status === "warning" ? "#eab308" : d.status === "error" ? "#ef4444" : "#64748b";
        return (
          <g key={d.id}>
            <line x1={centerX} y1={centerY} x2={d.x} y2={d.y} stroke="#2d3a4f" strokeWidth={1} strokeDasharray="4,4" />
            <circle cx={d.x} cy={d.y} r={18} fill="#1a2332" stroke={statusColor} strokeWidth={2} />
            <text x={d.x} y={d.y + 4} textAnchor="middle" fill={statusColor} fontSize={9}>
              {d.name.slice(-3)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function Dashboard() {
  const { devices, fetchDevices } = useDeviceStore();
  const [topologyDevices, setTopologyDevices] = useState<
    { id: string; name: string; status: string; x: number; y: number }[]
  >([]);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  useEffect(() => {
    const positioned = devices.map((d, i) => {
      const angle = (2 * Math.PI * i) / Math.max(devices.length, 1) - Math.PI / 2;
      const radius = 110;
      return {
        id: d.id,
        name: d.name,
        status: d.status,
        x: 300 + radius * Math.cos(angle),
        y: 150 + radius * Math.sin(angle),
      };
    });
    setTopologyDevices(positioned);
  }, [devices]);

  const counts = {
    online: devices.filter((d) => d.status === "online").length,
    offline: devices.filter((d) => d.status === "offline").length,
    warning: devices.filter((d) => d.status === "warning" || d.status === "error").length,
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        {statusCards.map((card) => (
          <div key={card.key} className="card p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-[#94a3b8]">{card.label}</p>
                <p className="mt-1 text-3xl font-bold data-value" style={{ color: card.color }}>
                  {counts[card.key]}
                </p>
              </div>
              <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${card.bg}`}>
                <card.icon size={24} style={{ color: card.color }} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="card p-5">
        <h2 className="mb-4 text-sm font-semibold text-[#e2e8f0]">网络拓扑</h2>
        <div className="h-[300px]">
          {topologyDevices.length > 0 ? (
            <TopologySVG devices={topologyDevices} />
          ) : (
            <div className="flex h-full items-center justify-center text-[#64748b]">
              暂无设备连接
            </div>
          )}
        </div>
      </div>

      <div className="card p-5">
        <h2 className="mb-4 text-sm font-semibold text-[#e2e8f0]">最近操作</h2>
        <div className="space-y-3">
          {mockOperations.map((op) => (
            <div key={op.id} className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#243044]">
                <op.icon size={14} className="text-[#f97316]" />
              </div>
              <div className="flex-1">
                <span className="text-sm text-[#e2e8f0]">{op.type}</span>
                <span className="mx-2 text-[#64748b]">·</span>
                <span className="text-sm text-[#94a3b8]">{op.device}</span>
              </div>
              <div className="flex items-center gap-1 text-xs text-[#64748b]">
                <Clock size={12} />
                {op.timestamp}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
