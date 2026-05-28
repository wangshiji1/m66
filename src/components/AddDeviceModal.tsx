import { useState } from "react";

interface AddDeviceModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: Record<string, unknown>) => void;
}

export default function AddDeviceModal({ open, onClose, onSubmit }: AddDeviceModalProps) {
  const [connType, setConnType] = useState<"ethernet" | "serial">("ethernet");
  const [form, setForm] = useState({
    name: "",
    type: "HMI",
    ip: "",
    port: "502",
    serialPort: "COM1",
    baudRate: "9600",
    dataBits: "8",
    parity: "none",
    stopBits: "1",
  });

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data: Record<string, unknown> = {
      name: form.name,
      type: form.type,
      connectionType: connType,
    };
    if (connType === "ethernet") {
      data.ip = form.ip;
      data.port = parseInt(form.port);
    } else {
      data.serialPort = form.serialPort;
      data.baudRate = parseInt(form.baudRate);
      data.dataBits = parseInt(form.dataBits);
      data.parity = form.parity;
      data.stopBits = parseInt(form.stopBits);
    }
    onSubmit(data);
    onClose();
  };

  const inputCls = "input-field w-full text-sm";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="card w-[480px] p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-5 text-lg font-semibold text-[#e2e8f0]">添加设备</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex gap-3 mb-2">
            <button
              type="button"
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                connType === "ethernet"
                  ? "bg-[#f97316] text-white"
                  : "bg-[#243044] text-[#94a3b8] hover:text-[#e2e8f0]"
              }`}
              onClick={() => setConnType("ethernet")}
            >
              以太网
            </button>
            <button
              type="button"
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                connType === "serial"
                  ? "bg-[#f97316] text-white"
                  : "bg-[#243044] text-[#94a3b8] hover:text-[#e2e8f0]"
              }`}
              onClick={() => setConnType("serial")}
            >
              串口
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-[#94a3b8]">设备名称</label>
              <input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#94a3b8]">设备类型</label>
              <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="HMI">HMI</option>
                <option value="PLC">PLC</option>
                <option value="IPC">IPC</option>
              </select>
            </div>
          </div>

          {connType === "ethernet" ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-[#94a3b8]">IP 地址</label>
                <input className={inputCls} placeholder="192.168.1.100" value={form.ip} onChange={(e) => setForm({ ...form, ip: e.target.value })} required />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#94a3b8]">端口</label>
                <input className={inputCls} type="number" value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} required />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-[#94a3b8]">串口</label>
                <input className={inputCls} value={form.serialPort} onChange={(e) => setForm({ ...form, serialPort: e.target.value })} required />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#94a3b8]">波特率</label>
                <select className={inputCls} value={form.baudRate} onChange={(e) => setForm({ ...form, baudRate: e.target.value })}>
                  {["9600", "19200", "38400", "57600", "115200"].map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#94a3b8]">数据位</label>
                <select className={inputCls} value={form.dataBits} onChange={(e) => setForm({ ...form, dataBits: e.target.value })}>
                  {["5", "6", "7", "8"].map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#94a3b8]">校验位</label>
                <select className={inputCls} value={form.parity} onChange={(e) => setForm({ ...form, parity: e.target.value })}>
                  <option value="none">无</option>
                  <option value="even">偶校验</option>
                  <option value="odd">奇校验</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#94a3b8]">停止位</label>
                <select className={inputCls} value={form.stopBits} onChange={(e) => setForm({ ...form, stopBits: e.target.value })}>
                  <option value="1">1</option>
                  <option value="2">2</option>
                </select>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-secondary text-sm" onClick={onClose}>取消</button>
            <button type="submit" className="btn-primary text-sm">添加</button>
          </div>
        </form>
      </div>
    </div>
  );
}
