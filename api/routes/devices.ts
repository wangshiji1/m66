import { Router, type Request, type Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { getDb } from '../database.js'

const router = Router()
const groupRouter = Router()

router.get('/', (_req: Request, res: Response): void => {
  try {
    const db = getDb()
    const devices = db.prepare(`
      SELECT d.*, dg.name as group_name
      FROM devices d
      LEFT JOIN device_groups dg ON d.group_id = dg.id
      ORDER BY d.created_at DESC
    `).all()
    res.json({ success: true, data: devices })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取设备列表失败' })
  }
})

router.post('/scan', (_req: Request, res: Response): void => {
  try {
    const discovered = [
      { name: 'HMI-新发现-01', type: 'HMI-7000', connection_type: 'ethernet', ip_address: '192.168.1.150', port: 502 },
      { name: 'TP-新发现-01', type: 'TP-500', connection_type: 'serial', serial_port: 'COM4', baud_rate: 9600 },
      { name: 'HMI-新发现-02', type: 'HMI-9000', connection_type: 'ethernet', ip_address: '192.168.1.151', port: 502 },
    ]
    res.json({ success: true, data: discovered, message: '扫描完成，发现 3 台设备' })
  } catch (error) {
    res.status(500).json({ success: false, error: '设备扫描失败' })
  }
})

router.post('/', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const id = uuidv4()
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const {
      name, type, connection_type, ip_address, port,
      serial_port, baud_rate, data_bits, parity, stop_bits,
      group_id, firmware_version,
    } = req.body

    if (!name || !type || !connection_type) {
      res.status(400).json({ success: false, error: '缺少必填字段: name, type, connection_type' })
      return
    }

    db.prepare(`
      INSERT INTO devices (id, name, type, connection_type, ip_address, port, serial_port, baud_rate, data_bits, parity, stop_bits, status, group_id, firmware_version, last_seen, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'offline', ?, ?, ?, ?, ?)
    `).run(id, name, type, connection_type, ip_address || null, port || null, serial_port || null, baud_rate || null, data_bits || 8, parity || 'none', stop_bits || 1, group_id || null, firmware_version || null, null, now, now)

    res.json({ success: true, data: { id, ...req.body, status: 'offline', created_at: now, updated_at: now } })
  } catch (error) {
    res.status(500).json({ success: false, error: '添加设备失败' })
  }
})

router.put('/:id', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { id } = req.params
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(id)
    if (!device) {
      res.status(404).json({ success: false, error: '设备不存在' })
      return
    }

    const fields: string[] = []
    const values: unknown[] = []

    const allowedFields = ['name', 'type', 'connection_type', 'ip_address', 'port', 'serial_port', 'baud_rate', 'data_bits', 'parity', 'stop_bits', 'status', 'group_id', 'firmware_version']
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        fields.push(`${field} = ?`)
        values.push(req.body[field])
      }
    }

    if (fields.length === 0) {
      res.status(400).json({ success: false, error: '没有需要更新的字段' })
      return
    }

    fields.push('updated_at = ?')
    values.push(now)
    values.push(id)

    db.prepare(`UPDATE devices SET ${fields.join(', ')} WHERE id = ?`).run(...values)
    const updated = db.prepare('SELECT * FROM devices WHERE id = ?').get(id)
    res.json({ success: true, data: updated })
  } catch (error) {
    res.status(500).json({ success: false, error: '更新设备失败' })
  }
})

router.delete('/:id', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { id } = req.params
    const result = db.prepare('DELETE FROM devices WHERE id = ?').run(id)
    if (result.changes === 0) {
      res.status(404).json({ success: false, error: '设备不存在' })
      return
    }
    res.json({ success: true, message: '设备已删除' })
  } catch (error) {
    res.status(500).json({ success: false, error: '删除设备失败' })
  }
})

router.post('/:id/connect', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { id } = req.params
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(id) as Record<string, unknown> | undefined
    if (!device) {
      res.status(404).json({ success: false, error: '设备不存在' })
      return
    }
    db.prepare('UPDATE devices SET status = ?, last_seen = ?, updated_at = ? WHERE id = ?').run('online', now, now, id)

    db.prepare('INSERT INTO operation_logs (id, device_id, operation_type, operator, result, detail, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), id, '连接建立', req.body?.operator || '系统', '成功', `建立${device.connection_type === 'ethernet' ? '以太网' : '串口'}连接`, now)

    res.json({ success: true, data: { ...device, status: 'online', last_seen: now, updated_at: now } })
  } catch (error) {
    res.status(500).json({ success: false, error: '连接设备失败' })
  }
})

router.post('/:id/disconnect', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { id } = req.params
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(id) as Record<string, unknown> | undefined
    if (!device) {
      res.status(404).json({ success: false, error: '设备不存在' })
      return
    }
    db.prepare('UPDATE devices SET status = ?, updated_at = ? WHERE id = ?').run('offline', now, id)

    db.prepare('INSERT INTO operation_logs (id, device_id, operation_type, operator, result, detail, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), id, '连接断开', req.body?.operator || '系统', '成功', '主动断开连接', now)

    res.json({ success: true, data: { ...device, status: 'offline', updated_at: now } })
  } catch (error) {
    res.status(500).json({ success: false, error: '断开设备失败' })
  }
})

router.get('/:id/status', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { id } = req.params
    const device = db.prepare('SELECT id, name, status, last_seen, connection_type, ip_address, serial_port, firmware_version FROM devices WHERE id = ?').get(id)
    if (!device) {
      res.status(404).json({ success: false, error: '设备不存在' })
      return
    }
    res.json({ success: true, data: device })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取设备状态失败' })
  }
})

router.post('/batch', (req: Request, res: Response): void => {
  try {
    const { device_ids, operation, params } = req.body
    if (!device_ids || !Array.isArray(device_ids) || device_ids.length === 0) {
      res.status(400).json({ success: false, error: '请选择至少一台设备' })
      return
    }

    const results = device_ids.map((id: string) => ({
      device_id: id,
      status: 'success',
      message: `${operation}操作已执行`,
    }))

    res.json({ success: true, data: results, message: `批量${operation}操作完成，共 ${device_ids.length} 台设备` })
  } catch (error) {
    res.status(500).json({ success: false, error: '批量操作失败' })
  }
})

groupRouter.get('/', (_req: Request, res: Response): void => {
  try {
    const db = getDb()
    const groups = db.prepare(`
      SELECT dg.*, COUNT(d.id) as device_count
      FROM device_groups dg
      LEFT JOIN devices d ON dg.id = d.group_id
      GROUP BY dg.id
      ORDER BY dg.created_at DESC
    `).all()
    res.json({ success: true, data: groups })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取设备组列表失败' })
  }
})

groupRouter.post('/', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const id = uuidv4()
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const { name, description } = req.body
    if (!name) {
      res.status(400).json({ success: false, error: '缺少必填字段: name' })
      return
    }
    db.prepare('INSERT INTO device_groups (id, name, description, created_at) VALUES (?, ?, ?, ?)').run(id, name, description || null, now)
    res.json({ success: true, data: { id, name, description, created_at: now, device_count: 0 } })
  } catch (error) {
    res.status(500).json({ success: false, error: '创建设备组失败' })
  }
})

groupRouter.put('/:id', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { id } = req.params
    const group = db.prepare('SELECT * FROM device_groups WHERE id = ?').get(id)
    if (!group) {
      res.status(404).json({ success: false, error: '设备组不存在' })
      return
    }
    const { name, description } = req.body
    if (name) {
      db.prepare('UPDATE device_groups SET name = ? WHERE id = ?').run(name, id)
    }
    if (description !== undefined) {
      db.prepare('UPDATE device_groups SET description = ? WHERE id = ?').run(description, id)
    }
    const updated = db.prepare('SELECT * FROM device_groups WHERE id = ?').get(id)
    res.json({ success: true, data: updated })
  } catch (error) {
    res.status(500).json({ success: false, error: '更新设备组失败' })
  }
})

groupRouter.delete('/:id', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { id } = req.params
    const deviceCount = (db.prepare('SELECT COUNT(*) as count FROM devices WHERE group_id = ?').get(id) as { count: number }).count
    if (deviceCount > 0) {
      res.status(400).json({ success: false, error: `该组下还有 ${deviceCount} 台设备，请先移除或转移设备` })
      return
    }
    const result = db.prepare('DELETE FROM device_groups WHERE id = ?').run(id)
    if (result.changes === 0) {
      res.status(404).json({ success: false, error: '设备组不存在' })
      return
    }
    res.json({ success: true, message: '设备组已删除' })
  } catch (error) {
    res.status(500).json({ success: false, error: '删除设备组失败' })
  }
})

export { groupRouter }
export default router
