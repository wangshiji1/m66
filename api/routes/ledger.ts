import { Router, Request, Response } from 'express'
import { getDb } from '../database.js'
import { v4 as uuidv4 } from 'uuid'

const router = Router()

router.get('/ledgers', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const ledgers = db.prepare(`
      SELECT dl.*, d.name as device_name, d.type as device_type, d.status as device_status, d.firmware_version, d.ip_address, d.connection_type
      FROM device_ledgers dl
      LEFT JOIN devices d ON dl.device_id = d.id
      ORDER BY dl.created_at DESC
    `).all()

    res.json({ success: true, data: ledgers })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取设备台账失败' })
  }
})

router.get('/ledgers/:deviceId', (req: Request, res: Response) => {
  try {
    const { deviceId } = req.params
    const db = getDb()

    const ledger = db.prepare(`
      SELECT dl.*, d.name as device_name, d.type as device_type, d.status as device_status, d.firmware_version, d.ip_address, d.connection_type
      FROM device_ledgers dl
      LEFT JOIN devices d ON dl.device_id = d.id
      WHERE dl.device_id = ?
    `).get(deviceId)

    if (!ledger) {
      return res.status(404).json({ success: false, error: '设备台账不存在' })
    }

    res.json({ success: true, data: ledger })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取设备台账失败' })
  }
})

router.put('/ledgers/:deviceId', (req: Request, res: Response) => {
  try {
    const { deviceId } = req.params
    const { model, manufacturer, purchase_date, warranty_date, location, responsible_person, last_maintenance_date, next_maintenance_date, remarks } = req.body
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const db = getDb()

    const existing = db.prepare('SELECT id FROM device_ledgers WHERE device_id = ?').get(deviceId)

    if (existing) {
      db.prepare(`
        UPDATE device_ledgers SET model = ?, manufacturer = ?, purchase_date = ?, warranty_date = ?, location = ?, responsible_person = ?, last_maintenance_date = ?, next_maintenance_date = ?, remarks = ?, updated_at = ? WHERE device_id = ?
      `).run(model, manufacturer, purchase_date, warranty_date, location, responsible_person, last_maintenance_date, next_maintenance_date, remarks, now, deviceId)
    } else {
      db.prepare(`
        INSERT INTO device_ledgers (id, device_id, model, manufacturer, purchase_date, warranty_date, location, responsible_person, last_maintenance_date, next_maintenance_date, remarks, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), deviceId, model, manufacturer, purchase_date, warranty_date, location, responsible_person, last_maintenance_date, next_maintenance_date, remarks, now, now)
    }

    res.json({ success: true, message: '设备台账已更新' })
  } catch (error) {
    res.status(500).json({ success: false, error: '更新设备台账失败' })
  }
})

router.get('/maintenance', (req: Request, res: Response) => {
  try {
    const { deviceId } = req.query
    const db = getDb()

    let query = `
      SELECT mr.*, d.name as device_name, d.type as device_type
      FROM maintenance_records mr
      LEFT JOIN devices d ON mr.device_id = d.id
    `
    let params: string[] = []

    if (deviceId) {
      query += ' WHERE mr.device_id = ?'
      params.push(deviceId as string)
    }

    query += ' ORDER BY mr.start_time DESC'

    const records = db.prepare(query).all(...params)
    res.json({ success: true, data: records })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取检修记录失败' })
  }
})

router.get('/maintenance/:recordId', (req: Request, res: Response) => {
  try {
    const { recordId } = req.params
    const db = getDb()

    const record = db.prepare(`
      SELECT mr.*, d.name as device_name, d.type as device_type
      FROM maintenance_records mr
      LEFT JOIN devices d ON mr.device_id = d.id
      WHERE mr.id = ?
    `).get(recordId)

    if (!record) {
      return res.status(404).json({ success: false, error: '检修记录不存在' })
    }

    res.json({ success: true, data: record })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取检修记录失败' })
  }
})

router.post('/maintenance', (req: Request, res: Response) => {
  try {
    const { device_id, type, title, description, operator, parts_used, cost, start_time, end_time, result, remarks } = req.body

    if (!device_id || !type || !title) {
      return res.status(400).json({ success: false, error: '缺少必填字段' })
    }

    const recordId = uuidv4()
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const db = getDb()

    db.prepare(`
      INSERT INTO maintenance_records (id, device_id, type, title, description, operator, parts_used, cost, start_time, end_time, result, remarks, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(recordId, device_id, type, title, description || '', operator || '', parts_used || '', cost || 0, start_time || now, end_time || null, result || '完成', remarks || '', now)

    if (type === 'maintenance' || type === 'repair') {
      db.prepare('UPDATE device_ledgers SET last_maintenance_date = ?, updated_at = ? WHERE device_id = ?').run(start_time || now, now, device_id)
    }

    res.json({ success: true, data: { id: recordId } })
  } catch (error) {
    res.status(500).json({ success: false, error: '创建检修记录失败' })
  }
})

router.put('/maintenance/:recordId', (req: Request, res: Response) => {
  try {
    const { recordId } = req.params
    const { type, title, description, operator, parts_used, cost, start_time, end_time, result, remarks } = req.body

    const db = getDb()
    db.prepare(`
      UPDATE maintenance_records SET type = ?, title = ?, description = ?, operator = ?, parts_used = ?, cost = ?, start_time = ?, end_time = ?, result = ?, remarks = ? WHERE id = ?
    `).run(type, title, description, operator, parts_used, cost, start_time, end_time, result, remarks, recordId)

    res.json({ success: true, message: '检修记录已更新' })
  } catch (error) {
    res.status(500).json({ success: false, error: '更新检修记录失败' })
  }
})

router.delete('/maintenance/:recordId', (req: Request, res: Response) => {
  try {
    const { recordId } = req.params
    const db = getDb()
    db.prepare('DELETE FROM maintenance_records WHERE id = ?').run(recordId)
    res.json({ success: true, message: '检修记录已删除' })
  } catch (error) {
    res.status(500).json({ success: false, error: '删除检修记录失败' })
  }
})

export default router
