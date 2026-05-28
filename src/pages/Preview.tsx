import { useState, useEffect, useRef, useCallback } from "react";
import { useDeviceStore } from "@/stores/deviceStore";
import { usePreviewStore } from "@/stores/previewStore";
import { ChevronDown, RefreshCw, Camera, ZoomIn, ZoomOut, Download, Trash2, Monitor, Wifi, WifiOff } from "lucide-react";

const RESOLUTION_OPTIONS = [
  { label: "400x240", width: 400 },
  { label: "800x480", width: 800 },
  { label: "原始", width: 0 },
];

export default function Preview() {
  const { devices, fetchDevices } = useDeviceStore();
  const {
    screenImage, captures, autoRefresh, refreshInterval, zoom,
    fetchScreen, captureScreen, fetchCaptures, deleteCapture,
    setAutoRefresh, setRefreshInterval, setZoom,
    notification,
    streaming, fps, quality, streamWidth, frameCount,
    streamConnected, startStream, stopStream, reconnectStream,
    setQuality, setStreamWidth,
  } = usePreviewStore();

  const [selectedDevice, setSelectedDevice] = useState("");
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const pendingZoomRef = useRef(zoom);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  useEffect(() => {
    if (selectedDevice) {
      fetchScreen(selectedDevice);
      fetchCaptures();
    }
  }, [selectedDevice, fetchScreen, fetchCaptures]);

  useEffect(() => {
    if (autoRefresh && selectedDevice) {
      startStream(selectedDevice);
    } else {
      stopStream();
    }
  }, [autoRefresh, selectedDevice, startStream, stopStream]);

  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (!streaming && autoRefresh && selectedDevice) {
      intervalRef.current = setInterval(() => fetchScreen(selectedDevice, quality, streamWidth || 800), refreshInterval * 1000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [streaming, autoRefresh, refreshInterval, selectedDevice, fetchScreen, quality, streamWidth]);

  useEffect(() => {
    return () => {
      stopStream();
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [stopStream]);

  const handleZoomChange = useCallback((newZoom: number) => {
    pendingZoomRef.current = newZoom;
    setZoom(newZoom);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (imgRef.current) {
        imgRef.current.style.transform = `scale(${newZoom / 100})`;
      }
    });
  }, [setZoom]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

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
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" />
        </div>
      </div>

      <div className="card overflow-hidden relative">
        {streaming && (
          <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
            <span className="text-xs font-mono font-bold text-green-400 bg-black/60 px-2 py-0.5 rounded">
              {fps} FPS
            </span>
            <span className="text-xs bg-[#f97316] text-white px-2 py-0.5 rounded">
              实时流
            </span>
          </div>
        )}
        {streaming && !streamConnected && (
          <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
            <span className="text-xs text-red-400 bg-black/60 px-2 py-0.5 rounded flex items-center gap-1">
              <WifiOff size={10} /> 已断开
            </span>
            <button
              className="text-xs text-[#f97316] bg-black/60 px-2 py-0.5 rounded hover:bg-black/80"
              onClick={reconnectStream}
            >
              重连
            </button>
          </div>
        )}
        <div
          className="flex items-center justify-center bg-[#0a0f1a]"
          style={{ minHeight: 400 }}
        >
          {screenImage ? (
            <img
              ref={imgRef}
              src={screenImage}
              alt="设备屏幕"
              className="max-w-full max-h-[500px] object-contain"
              style={{
                transform: `scale(${zoom / 100})`,
                transformOrigin: "center center",
                willChange: "transform",
              }}
            />
          ) : (
            <div className="flex flex-col items-center gap-3 text-[#64748b]">
              <Monitor size={48} />
              <span className="text-sm">{selectedDevice ? "正在获取屏幕画面..." : "请选择设备"}</span>
            </div>
          )}
        </div>
      </div>

      <div className="card p-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-xs text-[#94a3b8]">自动刷新</label>
            <button
              className={`relative w-10 h-5 rounded-full transition-colors ${autoRefresh ? "bg-[#f97316]" : "bg-[#2d3a4f]"}`}
              onClick={() => setAutoRefresh(!autoRefresh)}
            >
              <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${autoRefresh ? "left-5.5" : "left-0.5"}`} />
            </button>
          </div>

          {streaming ? (
            <>
              <div className="flex items-center gap-2">
                <label className="text-xs text-[#94a3b8]">画质</label>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(parseInt(e.target.value))}
                  className="w-20 accent-[#f97316]"
                />
                <span className="text-xs text-[#94a3b8] w-6">{quality}</span>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs text-[#94a3b8]">分辨率</label>
                <select
                  className="select-field text-xs pr-6 min-w-[90px]"
                  value={streamWidth}
                  onChange={(e) => setStreamWidth(parseInt(e.target.value))}
                >
                  {RESOLUTION_OPTIONS.map((opt) => (
                    <option key={opt.label} value={opt.width}>{opt.label}</option>
                  ))}
                </select>
                <ChevronDown size={12} className="absolute right-1 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" />
              </div>

              <div className="flex items-center gap-1 text-xs text-[#64748b]">
                <Wifi size={12} className={streamConnected ? "text-green-400" : "text-red-400"} />
                <span>帧: {frameCount}</span>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <label className="text-xs text-[#94a3b8]">间隔</label>
              <input
                type="range"
                min={1}
                max={30}
                value={refreshInterval}
                onChange={(e) => setRefreshInterval(parseInt(e.target.value))}
                className="w-24 accent-[#f97316]"
              />
              <span className="text-xs data-value text-[#94a3b8] w-8">{refreshInterval}s</span>
            </div>
          )}

          <button className="btn-secondary text-xs flex items-center gap-1" onClick={() => selectedDevice && fetchScreen(selectedDevice)}>
            <RefreshCw size={12} /> 手动刷新
          </button>

          <button className="btn-primary text-xs flex items-center gap-1" onClick={() => selectedDevice && captureScreen(selectedDevice)}>
            <Camera size={12} /> 截屏
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <ZoomOut size={14} className="text-[#64748b]" />
            <input
              type="range"
              min={50}
              max={200}
              value={zoom}
              onChange={(e) => handleZoomChange(parseInt(e.target.value))}
              className="w-20 accent-[#f97316]"
            />
            <ZoomIn size={14} className="text-[#64748b]" />
            <span className="text-xs data-value text-[#94a3b8] w-10">{zoom}%</span>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-[#e2e8f0] mb-3">截屏记录</h3>
        <div className="grid grid-cols-4 gap-3">
          {captures.map((cap) => (
            <div key={cap.id} className="card overflow-hidden group relative">
              <div className="aspect-video bg-[#0a0f1a] flex items-center justify-center">
                {cap.filePath ? (
                  <img src={cap.filePath} alt="截屏" className="w-full h-full object-cover" />
                ) : (
                  <Monitor size={24} className="text-[#64748b]" />
                )}
              </div>
              <div className="p-2 flex items-center justify-between">
                <span className="text-xs text-[#64748b]">{cap.timestamp}</span>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <a href={cap.filePath} download className="p-1 text-[#94a3b8] hover:bg-[#243044] rounded">
                    <Download size={12} />
                  </a>
                  <button className="p-1 text-[#ef4444] hover:bg-[#243044] rounded" onClick={() => deleteCapture(cap.id)}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {captures.length === 0 && (
            <div className="col-span-4 card flex items-center justify-center p-8 text-[#64748b] text-sm">
              暂无截屏记录
            </div>
          )}
        </div>
      </div>

      {notification && (
        <div className={`fixed bottom-4 right-4 rounded-lg px-4 py-2 text-sm text-white shadow-lg z-50 ${
          notification.type === "success" ? "bg-[#22c55e]" : notification.type === "error" ? "bg-[#ef4444]" : "bg-[#243044]"
        }`}>{notification.message}</div>
      )}
    </div>
  );
}
