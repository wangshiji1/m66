import { Router, type Request, type Response } from 'express'
import { getDb } from '../database.js'

const router = Router()

router.get('/', (_req: Request, res: Response): void => {
  try {
    const db = getDb()
    const settings = db.prepare('SELECT * FROM system_settings').all()
    const settingsMap: Record<string, string> = {}
    for (const s of settings as Array<{ key: string; value: string }>) {
      settingsMap[s.key] = s.value
    }
    res.json({ success: true, data: settingsMap })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取系统设置失败' })
  }
})

router.put('/', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const settings = req.body

    if (!settings || typeof settings !== 'object') {
      res.status(400).json({ success: false, error: '无效的设置数据' })
      return
    }

    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const upsert = db.prepare(`
      INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = ?
    `)

    const updateAll = db.transaction(() => {
      for (const [key, value] of Object.entries(settings)) {
        const strValue = String(value)
        upsert.run(key, strValue, now, strValue, now)
      }
    })

    updateAll()

    const updated = db.prepare('SELECT * FROM system_settings').all()
    const settingsMap: Record<string, string> = {}
    for (const s of updated as Array<{ key: string; value: string }>) {
      settingsMap[s.key] = s.value
    }

    res.json({ success: true, data: settingsMap, message: '设置更新成功' })
  } catch (error) {
    res.status(500).json({ success: false, error: '更新系统设置失败' })
  }
})

export default router
