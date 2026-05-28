import { Router, type Request, type Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { getDb } from '../database.js'

const router = Router()

const deviceCounters = new Map<string, number>()

function getCounter(deviceId: string): number {
  return deviceCounters.get(deviceId) || 0
}

function bumpCounter(deviceId: string): void {
  deviceCounters.set(deviceId, getCounter(deviceId) + 1)
}

function generateSvg(device: Record<string, unknown>, width: number, quality: number): string {
  const height = Math.round(width * 0.6)
  const deviceName = device.name as string
  const deviceType = device.type as string
  const status = device.status as string
  const statusColor = status === 'online' ? '#22c55e' : status === 'warning' ? '#f59e0b' : '#ef4444'
  const statusText = status === 'online' ? '运行中' : status === 'warning' ? '告警' : '已停机'
  const compact = width <= 400

  const panels = compact
    ? `<rect x="10" y="10" width="${width - 20}" height="${height - 20}" fill="#0f172a" rx="4" stroke="#1e3a5f" stroke-width="1"/>
  <circle cx="30" cy="30" r="5" fill="${statusColor}"/>
  <text x="42" y="34" font-family="monospace" font-size="11" fill="#e2e8f0">${deviceName}</text>
  <text x="${width - 70}" y="34" font-family="monospace" font-size="9" fill="#94a3b8">${deviceType}</text>
  <text x="20" y="65" font-family="monospace" font-size="10" fill="#60a5fa">温度</text>
  <text x="20" y="85" font-family="monospace" font-size="18" fill="#f0f9ff">${(Math.random() * 40 + 20).toFixed(1)}°C</text>
  <rect x="20" y="95" width="${width - 40}" height="4" fill="#1e293b" rx="2"/>
  <rect x="20" y="95" width="${Math.floor(Math.random() * (width - 80) + 30)}" height="4" fill="#3b82f6" rx="2"/>
  <text x="20" y="120" font-family="monospace" font-size="9" fill="#34d399">压力</text>
  <text x="20" y="138" font-family="monospace" font-size="14" fill="#f0fdf4">${(Math.random() * 2 + 0.5).toFixed(2)}MPa</text>
  <text x="${width / 2}" y="120" font-family="monospace" font-size="9" fill="#fbbf24">状态</text>
  <text x="${width / 2}" y="138" font-family="monospace" font-size="11" fill="${statusColor}">${statusText}</text>`
    : `<rect x="20" y="20" width="${width - 40}" height="${height - 40}" fill="url(#panel)" rx="6" stroke="#374151" stroke-width="1"/>
  <rect x="40" y="40" width="${width - 80}" height="50" fill="#0f172a" rx="4"/>
  <circle cx="65" cy="65" r="8" fill="${statusColor}"/>
  <text x="85" y="72" font-family="monospace" font-size="18" fill="#e2e8f0">${deviceName}</text>
  <text x="${width - 200}" y="72" font-family="monospace" font-size="14" fill="#94a3b8">${deviceType}</text>
  <rect x="40" y="110" width="${(width - 100) / 2}" height="150" fill="#0f172a" rx="4" stroke="#1e3a5f" stroke-width="1"/>
  <text x="60" y="135" font-family="monospace" font-size="13" fill="#60a5fa">温度监控</text>
  <text x="60" y="170" font-family="monospace" font-size="28" fill="#f0f9ff">${(Math.random() * 40 + 20).toFixed(1)}°C</text>
  <rect x="60" y="190" width="${(width - 100) / 2 - 40}" height="8" fill="#1e293b" rx="4"/>
  <rect x="60" y="190" width="${Math.floor(Math.random() * 200 + 80)}" height="8" fill="#3b82f6" rx="4"/>
  <text x="60" y="225" font-family="monospace" font-size="11" fill="#64748b">设定: 45.0°C | 上限: 80.0°C</text>
  <rect x="${(width - 100) / 2 + 60}" y="110" width="${(width - 100) / 2}" height="150" fill="#0f172a" rx="4" stroke="#1e3a5f" stroke-width="1"/>
  <text x="${(width - 100) / 2 + 80}" y="135" font-family="monospace" font-size="13" fill="#34d399">压力监控</text>
  <text x="${(width - 100) / 2 + 80}" y="170" font-family="monospace" font-size="28" fill="#f0fdf4">${(Math.random() * 2 + 0.5).toFixed(2)}MPa</text>
  <rect x="${(width - 100) / 2 + 80}" y="190" width="${(width - 100) / 2 - 40}" height="8" fill="#1e293b" rx="4"/>
  <rect x="${(width - 100) / 2 + 80}" y="190" width="${Math.floor(Math.random() * 200 + 50)}" height="8" fill="#22c55e" rx="4"/>
  <text x="${(width - 100) / 2 + 80}" y="225" font-family="monospace" font-size="11" fill="#64748b">设定: 1.50MPa | 上限: 3.00MPa</text>
  <rect x="40" y="280" width="${(width - 120) / 3}" height="80" fill="#0f172a" rx="4" stroke="#1e3a5f" stroke-width="1"/>
  <text x="60" y="305" font-family="monospace" font-size="13" fill="#fbbf24">运行状态</text>
  <text x="60" y="335" font-family="monospace" font-size="16" fill="${statusColor}">${statusText}</text>
  <rect x="${(width - 120) / 3 + 60}" y="280" width="${(width - 120) / 3}" height="80" fill="#0f172a" rx="4" stroke="#1e3a5f" stroke-width="1"/>
  <text x="${(width - 120) / 3 + 80}" y="305" font-family="monospace" font-size="13" fill="#a78bfa">运行时间</text>
  <text x="${(width - 120) / 3 + 80}" y="335" font-family="monospace" font-size="16" fill="#e0e7ff">${Math.floor(Math.random() * 999 + 100)}h ${Math.floor(Math.random() * 60)}m</text>
  <rect x="${((width - 120) / 3) * 2 + 80}" y="280" width="${(width - 120) / 3}" height="80" fill="#0f172a" rx="4" stroke="#1e3a5f" stroke-width="1"/>
  <text x="${((width - 120) / 3) * 2 + 100}" y="305" font-family="monospace" font-size="13" fill="#fb923c">产量统计</text>
  <text x="${((width - 120) / 3) * 2 + 100}" y="335" font-family="monospace" font-size="16" fill="#fff7ed">${Math.floor(Math.random() * 9000 + 1000)} 件</text>
  <rect x="40" y="380" width="${width - 80}" height="60" fill="#0f172a" rx="4" stroke="#1e3a5f" stroke-width="1"/>
  <text x="60" y="405" font-family="monospace" font-size="12" fill="#94a3b8">系统信息</text>
  <text x="60" y="425" font-family="monospace" font-size="11" fill="#64748b">IP: ${device.ip_address || device.serial_port || 'N/A'} | 固件: ${device.firmware_version || 'N/A'}</text>`

  const defs = compact ? '' : `<defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" style="stop-color:#1a1a2e;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#16213e;stop-opacity:1" />
    </linearGradient>
    <linearGradient id="panel" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" style="stop-color:#1f2937;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#111827;stop-opacity:1" />
    </linearGradient>
  </defs>`

  const bg = compact
    ? `<rect width="${width}" height="${height}" fill="#1a1a2e" rx="4"/>`
    : `<rect width="${width}" height="${height}" fill="url(#bg)" rx="8"/>`

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${defs}${bg}${panels}</svg>`
}

router.get('/:deviceId/stream', (req: Request, res: Response): void => {
  const { deviceId } = req.params
  const db = getDb()
  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(deviceId) as Record<string, unknown> | undefined
  if (!device) {
    res.status(404).json({ success: false, error: '设备不存在' })
    return
  }

  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.write('retry: 2000\n\n')

  const quality = parseInt(req.query.quality as string) || 60
  const streamWidth = parseInt(req.query.width as string) || 400
  const fps = Math.min(parseInt(req.query.fps as string) || 2, 5)
  const intervalMs = Math.round(1000 / fps)

  let lastEtag = ''
  const timer = setInterval(() => {
    try {
      const fresh = db.prepare('SELECT * FROM devices WHERE id = ?').get(deviceId) as Record<string, unknown> | undefined
      if (!fresh) { clearInterval(timer); res.end(); return }
      bumpCounter(deviceId)
      const etag = `"${deviceId}-${getCounter(deviceId)}"`
      if (etag === lastEtag) return
      lastEtag = etag
      const svg = generateSvg(fresh, streamWidth, quality)
      const payload = JSON.stringify({ svg, etag, ts: Date.now() })
      res.write(`data: ${payload}\n\n`)
    } catch {
      clearInterval(timer)
      res.end()
    }
  }, intervalMs)

  req.on('close', () => clearInterval(timer))
})

router.get('/:deviceId', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { deviceId } = req.params
    const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(deviceId) as Record<string, unknown> | undefined
    if (!device) {
      res.status(404).json({ success: false, error: '设备不存在' })
      return
    }

    const quality = parseInt(req.query.quality as string) || 95
    const width = parseInt(req.query.width as string) || 800
    const since = req.query.since as string | undefined

    bumpCounter(deviceId)
    const counter = getCounter(deviceId)
    const etag = `"${deviceId}-${counter}"`
    const lastModified = new Date().toUTCString()

    if (since) {
      const sinceCounter = parseInt(since)
      if (sinceCounter >= counter) {
        res.status(304).end()
        return
      }
    }

    const ifNoneMatch = req.headers['if-none-match']
    if (ifNoneMatch === etag) {
      res.status(304).end()
      return
    }

    const svg = generateSvg(device, width, quality)

    res.setHeader('Content-Type', 'image/svg+xml')
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
    res.setHeader('ETag', etag)
    res.setHeader('Last-Modified', lastModified)
    res.setHeader('X-Counter', String(counter))
    res.send(svg)
  } catch (error) {
    res.status(500).json({ success: false, error: '获取远程预览失败' })
  }
})

router.post('/:deviceId/capture', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { deviceId } = req.params
    const { operator } = req.body

    const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(deviceId)
    if (!device) {
      res.status(404).json({ success: false, error: '设备不存在' })
      return
    }

    const id = uuidv4()
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const fileName = `capture_${deviceId.slice(0, 8)}_${Date.now()}.svg`
    const filePath = `data/captures/${fileName}`

    db.prepare('INSERT INTO screen_captures (id, device_id, file_path, timestamp) VALUES (?, ?, ?, ?)')
      .run(id, deviceId, filePath, now)

    db.prepare('INSERT INTO operation_logs (id, device_id, operation_type, operator, result, detail, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), deviceId, '屏幕截图', operator || '系统', '成功', `截取屏幕画面: ${fileName}`, now)

    res.json({ success: true, data: { id, device_id: deviceId, file_path: filePath, timestamp: now } })
  } catch (error) {
    res.status(500).json({ success: false, error: '截图保存失败' })
  }
})

router.get('/captures/list', (_req: Request, res: Response): void => {
  try {
    const db = getDb()
    const captures = db.prepare(`
      SELECT sc.*, d.name as device_name
      FROM screen_captures sc
      LEFT JOIN devices d ON sc.device_id = d.id
      ORDER BY sc.timestamp DESC
    `).all()
    res.json({ success: true, data: captures })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取截图列表失败' })
  }
})

router.delete('/captures/:id', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { id } = req.params
    const result = db.prepare('DELETE FROM screen_captures WHERE id = ?').run(id)
    if (result.changes === 0) {
      res.status(404).json({ success: false, error: '截图记录不存在' })
      return
    }
    res.json({ success: true, message: '截图记录已删除' })
  } catch (error) {
    res.status(500).json({ success: false, error: '删除截图记录失败' })
  }
})

export default router
