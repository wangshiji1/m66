import { useState } from "react";
import { Outlet, useLocation, Link } from "react-router-dom";
import {
  LayoutDashboard,
  Monitor,
  Upload,
  Settings,
  Eye,
  FileText,
  ChevronLeft,
  ChevronRight,
  Wifi,
  WifiOff,
  RefreshCw,
  BookOpen,
  GitCompare,
} from "lucide-react";

const navItems = [
  { icon: LayoutDashboard, label: "设备总览", path: "/" },
  { icon: Monitor, label: "设备管理", path: "/devices" },
  { icon: Upload, label: "程序运维", path: "/program" },
  { icon: Settings, label: "参数配置", path: "/parameters" },
  { icon: Eye, label: "远程预览", path: "/preview" },
  { icon: FileText, label: "日志诊断", path: "/logs" },
  { icon: RefreshCw, label: "升级任务", path: "/upgrade-tasks" },
  { icon: BookOpen, label: "设备台账", path: "/ledger" },
  { icon: GitCompare, label: "参数对比", path: "/compare" },
];

const pageTitles: Record<string, string> = {
  "/": "设备总览",
  "/devices": "设备管理",
  "/program": "程序运维",
  "/parameters": "参数配置",
  "/preview": "远程预览",
  "/logs": "日志诊断",
  "/upgrade-tasks": "升级任务计划",
  "/ledger": "设备台账",
  "/compare": "参数对比",
};

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const [connected, setConnected] = useState(true);
  const location = useLocation();

  const currentTitle = pageTitles[location.pathname] || "HMI 运维工具";

  return (
    <div className="flex h-screen overflow-hidden bg-[#0f1724]">
      <aside
        className={`flex flex-col border-r border-[#2d3a4f] bg-[#1a2332] transition-all duration-300 ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[#2d3a4f] px-4">
          {!collapsed && (
            <span className="text-sm font-bold text-[#f97316] tracking-wide">
              HMI 运维工具
            </span>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#94a3b8] hover:bg-[#243044] hover:text-[#e2e8f0] transition-colors"
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        <nav className="flex-1 py-2">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-3 transition-colors duration-150 ${
                  isActive
                    ? "border-l-2 border-[#f97316] bg-[#243044]/60 text-[#f97316]"
                    : "border-l-2 border-transparent text-[#94a3b8] hover:bg-[#243044]/30 hover:text-[#e2e8f0]"
                } ${collapsed ? "justify-center px-0" : ""}`}
                title={collapsed ? item.label : undefined}
              >
                <item.icon size={20} />
                {!collapsed && <span className="text-sm font-medium">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#2d3a4f] p-4">
          <button
            onClick={() => setConnected(!connected)}
            className={`flex items-center gap-2 text-xs ${
              collapsed ? "justify-center" : ""
            }`}
          >
            {connected ? (
              <>
                <span className="status-dot-online" />
                {!collapsed && <span className="text-[#22c55e]">已连接</span>}
              </>
            ) : (
              <>
                <WifiOff size={14} className="text-[#ef4444]" />
                {!collapsed && <span className="text-[#ef4444]">未连接</span>}
              </>
            )}
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 items-center justify-between border-b border-[#2d3a4f] bg-[#1a2332] px-6">
          <h1 className="text-lg font-semibold text-[#e2e8f0]">{currentTitle}</h1>
          <div className="flex items-center gap-4">
            {connected ? (
              <div className="flex items-center gap-2">
                <Wifi size={16} className="text-[#22c55e]" />
                <span className="text-xs text-[#22c55e]">运维主机在线</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <WifiOff size={16} className="text-[#ef4444]" />
                <span className="text-xs text-[#ef4444]">连接断开</span>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
