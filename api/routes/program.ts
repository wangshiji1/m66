import { Router, type Request, type Response } from 'express'
import multer from 'multer'
import { v4 as uuidv4 } from 'uuid'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'
import crypto from 'crypto'
import { getDb } from '../database.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const UPLOAD_DIR = path.resolve(__dirname, '..', '..', 'data', 'uploads')
const CHUNK_DIR = path.resolve(__dirname, '..', '..', 'data', 'chunks')
const BACKUP_DIR = path.resolve(__dirname, '..', '..', 'data', 'backups')

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true })
if (!fs.existsSync(CHUNK_DIR)) fs.mkdirSync(CHUNK_DIR, { recursive: true })
if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true })

const storage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
})

const router = Router()

const activeUpgrades = new Map()

function computeFileChecksum(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex')
}

function getUpgradeKey(deviceId: string, version: string): string {
  return `${deviceId}_${version}_${Date.now()}`
}

router.post('/upload/init', (req: Request, res: Response): void => {
  try {
    const { fileName, fileSize, fileChecksum, totalChunks, deviceId, version } = req.body
    if (!fileName || !fileSize || !fileChecksum || !totalChunks || !deviceId) {
      res.status(400).json({ success: false, error: '缺少必填字段' })
      return
    }
    const fileId = uuidv4()
    const sessionDir = path.join(CHUNK_DIR, fileId)
    if (!fs.existsSync(sessionDir)) fs.mkdirSync(sessionDir, { recursive: true })
    const db = getDb()
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    db.prepare('INSERT INTO upload_sessions (id, file_id, file_name, file_size, expected_checksum, total_chunks, device_id, version, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), fileId, fileName, fileSize, fileChecksum, totalChunks, deviceId, version || '1.0.0', now)
    res.json({ success: true, data: { fileId, sessionDir, message: '上传会话已创建' } })
  } catch (error) {
    res.status(500).json({ success: false, error: '初始化上传失败' })
  }
})

router.post('/upload/chunk', storage.single('chunk'), (req: Request, res: Response): void => {
  try {
    const { fileId, chunkIndex, totalChunks, checksum } = req.body
    if (!fileId || chunkIndex === undefined || !req.file) {
      res.status(400).json({ success: false, error: '缺少必填字段' })
      return
    }
    const chunkDir = path.join(CHUNK_DIR, fileId)
    const chunkPath = path.join(chunkDir, `chunk_${chunkIndex}`)
    fs.writeFileSync(chunkPath, req.file.buffer)
    const actualChecksum = computeFileChecksum(req.file.buffer)
    if (checksum && actualChecksum !== checksum) {
      fs.unlinkSync(chunkPath)
      res.status(400).json({ success: false, error: '分块校验失败，请重试' })
      return
    }
    const db = getDb()
    db.prepare('UPDATE upload_sessions SET received_chunks = received_chunks + 1 WHERE file_id = ?')
      .run(fileId)
    res.json({ success: true, data: { chunkIndex: parseInt(chunkIndex), checksum: actualChecksum } })
  } catch (error) {
    res.status(500).json({ success: false, error: '分块上传失败' })
  }
})

router.post('/upload/complete', (req: Request, res: Response): void => {
  try {
    const { fileId } = req.body
    if (!fileId) {
      res.status(400).json({ success: false, error: '缺少 fileId' })
      return
    }
    const db = getDb()
    const session = db.prepare('SELECT * FROM upload_sessions WHERE file_id = ?').get(fileId) as Record<string, unknown> | undefined
    if (!session) {
      res.status(404).json({ success: false, error: '上传会话不存在' })
      return
    }
    const chunkDir = path.join(CHUNK_DIR, fileId)
    const totalChunks = session.total_chunks as number
    const buffers: Buffer[] = []
    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = path.join(chunkDir, `chunk_${i}`)
      if (!fs.existsSync(chunkPath)) {
        res.status(400).json({ success: false, error: `缺少分块 ${i}` })
        return
      }
      buffers.push(fs.readFileSync(chunkPath))
    }
    const fullBuffer = Buffer.concat(buffers)
    const actualChecksum = computeFileChecksum(fullBuffer)
    const expectedChecksum = session.expected_checksum as string
    if (actualChecksum !== expectedChecksum) {
      res.status(400).json({ success: false, error: '文件校验失败，整体不匹配' })
      return
    }
    const ext = path.extname(session.file_name as string)
    const finalPath = path.join(UPLOAD_DIR, `${fileId}${ext}`)
    fs.writeFileSync(finalPath, fullBuffer)
    const id = uuidv4()
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    db.prepare('INSERT INTO firmware_files (id, name, version, file_path, file_size, checksum, device_type, uploaded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, session.file_name, session.version || '1.0.0', finalPath, session.file_size, actualChecksum, null, now)
    fs.rmSync(chunkDir, { recursive: true, force: true })
    db.prepare('DELETE FROM upload_sessions WHERE file_id = ?').run(fileId)
    res.json({ success: true, data: { id, checksum: actualChecksum, size: session.file_size } })
  } catch (error) {
    res.status(500).json({ success: false, error: '文件合并失败' })
  }
})

router.post('/upload/chunk-status', (req: Request, res: Response): void => {
  try {
    const { fileId } = req.body
    if (!fileId) {
      res.status(400).json({ success: false, error: '缺少 fileId' })
      return
    }
    const db = getDb()
    const session = db.prepare('SELECT * FROM upload_sessions WHERE file_id = ?').get(fileId) as Record<string, unknown> | undefined
    if (!session) {
      res.status(404).json({ success: false, error: '上传会话不存在' })
      return
    }
    const chunkDir = path.join(CHUNK_DIR, fileId)
    const existingChunks: number[] = []
    if (fs.existsSync(chunkDir)) {
      const files = fs.readdirSync(chunkDir)
      files.forEach(f => {
        const match = f.match(/chunk_(\d+)/)
        if (match) existingChunks.push(parseInt(match[1]))
      })
    }
    res.json({ success: true, data: { existingChunks, totalChunks: session.total_chunks } })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取分块状态失败' })
  }
})

router.post('/upgrade', (req: Request, res: Response): void => {
  try {
    const { device_id, firmware_id } = req.body
    if (!device_id || !firmware_id) {
      res.status(400).json({ success: false, error: '缺少必填字段: device_id, firmware_id' })
      return
    }
    const db = getDb()
    const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(device_id) as Record<string, unknown> | undefined
    const firmware = db.prepare('SELECT * FROM firmware_files WHERE id = ?').get(firmware_id) as Record<string, unknown> | undefined
    if (!device || !firmware) {
      res.status(404).json({ success: false, error: '设备或固件不存在' })
      return
    }
    const oldVersion = device.firmware_version as string
    const newVersion = firmware.version as string
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const upgradeId = getUpgradeKey(device_id, newVersion)
    const phases = [
      { phase: 'preparing', name: '准备升级' },
      { phase: 'downloading', name: '下载固件' },
      { phase: 'verifying', name: '校验固件' },
      { phase: 'writing', name: '写入固件' },
      { phase: 'verifying-write', name: '校验写入' },
      { phase: 'switching', name: '切换版本' },
      { phase: 'done', name: '升级完成' }
    ]
    const upgrade = {
      id: upgradeId,
      deviceId: device_id,
      firmwareId: firmware_id,
      oldVersion,
      newVersion,
      currentPhase: 0,
      status: 'in-progress',
      startedAt: now,
      error: null as string | null,
    }
    activeUpgrades.set(upgradeId, upgrade)
    db.prepare('INSERT INTO upgrade_backups (id, device_id, old_version, firmware_id, backup_path, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), device_id, oldVersion, firmware_id, path.join(BACKUP_DIR, `${device_id}_${oldVersion}.bak`), now)
    res.json({ success: true, data: { upgradeId, phase: phases[0].phase, phaseName: phases[0].name, progress: 0 } })
    setTimeout(async () => {
      for (let i = 0; i < phases.length; i++) {
        try {
          upgrade.currentPhase = i
          if (i === 2 && Math.random() < 0.05) {
            throw new Error('固件校验失败: 数据损坏')
          }
          if (i === 3 && Math.random() < 0.03) {
            throw new Error('写入失败: 闪存错误')
          }
          await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 700))
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : '未知错误'
          upgrade.status = 'failed'
          upgrade.error = msg
          activeUpgrades.set(upgradeId, upgrade)
          db.prepare('UPDATE devices SET status = ? WHERE id = ?').run('error', device_id)
          db.prepare('INSERT INTO operation_logs (id, device_id, operation_type, operator, result, detail, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)')
            .run(uuidv4(), device_id, '固件升级', '系统', '失败', `升级至 ${newVersion} 失败: ${msg}, 正在回滚`, now)
          const backup = db.prepare('SELECT * FROM upgrade_backups WHERE device_id = ? ORDER BY created_at DESC LIMIT 1').get(device_id) as Record<string, unknown> | undefined
          if (backup) {
            db.prepare('UPDATE devices SET firmware_version = ?, updated_at = ?, status = ? WHERE id = ?')
              .run(oldVersion, now, 'warning', device_id)
            db.prepare('INSERT INTO operation_logs (id, device_id, operation_type, operator, result, detail, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)')
              .run(uuidv4(), device_id, '固件回滚', '系统', '成功', `自动回滚至 ${oldVersion}`, now)
          }
          return
        }
      }
      upgrade.status = 'success'
      upgrade.currentPhase = phases.length - 1
      activeUpgrades.set(upgradeId, upgrade)
      const successNow = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
      db.prepare('UPDATE devices SET firmware_version = ?, updated_at = ?, status = ? WHERE id = ?')
        .run(newVersion, successNow, 'online', device_id)
      db.prepare('INSERT INTO operation_logs (id, device_id, operation_type, operator, result, detail, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(uuidv4(), device_id, '固件升级', '系统', '成功', `升级至 ${newVersion}`, successNow)
      db.prepare('UPDATE upgrade_backups SET used = 1 WHERE device_id = ?').run(device_id)
    }, 50)
  } catch (error) {
    res.status(500).json({ success: false, error: '启动升级失败' })
  }
})

router.get('/upgrade/status/:upgradeId', (req: Request, res: Response): void => {
  try {
    const { upgradeId } = req.params
    const upgrade = activeUpgrades.get(upgradeId)
    if (!upgrade) {
      res.status(404).json({ success: false, error: '升级会话不存在' })
      return
    }
    const phases = [
      { phase: 'preparing', name: '准备升级' },
      { phase: 'downloading', name: '下载固件' },
      { phase: 'verifying', name: '校验固件' },
      { phase: 'writing', name: '写入固件' },
      { phase: 'verifying-write', name: '校验写入' },
      { phase: 'switching', name: '切换版本' },
      { phase: 'done', name: '升级完成' }
    ]
    const progress = upgrade.status === 'success' ? 100 : Math.round((upgrade.currentPhase / (phases.length - 1)) * 100)
    res.json({
      success: true,
      data: {
        status: upgrade.status,
        phase: phases[upgrade.currentPhase].phase,
        phaseName: phases[upgrade.currentPhase].name,
        progress,
        error: upgrade.error,
        phases: phases.map((p, i) => ({ ...p, completed: i <= upgrade.currentPhase, active: i === upgrade.currentPhase }))
      }
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取升级状态失败' })
  }
})

router.post('/upgrade/abort', (req: Request, res: Response): void => {
  try {
    const { upgradeId } = req.body
    const upgrade = activeUpgrades.get(upgradeId)
    if (!upgrade) {
      res.status(404).json({ success: false, error: '升级会话不存在' })
      return
    }
    upgrade.status = 'aborted'
    activeUpgrades.set(upgradeId, upgrade)
    const db = getDb()
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    db.prepare('INSERT INTO operation_logs (id, device_id, operation_type, operator, result, detail, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), upgrade.deviceId, '固件升级', '系统', '已中止', '用户中止升级', now)
    res.json({ success: true, message: '升级已中止' })
  } catch (error) {
    res.status(500).json({ success: false, error: '中止升级失败' })
  }
})

router.get('/versions/:deviceId', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { deviceId } = req.params
    const device = db.prepare('SELECT id, name, type, firmware_version FROM devices WHERE id = ?').get(deviceId)
    if (!device) {
      res.status(404).json({ success: false, error: '设备不存在' })
      return
    }
    const firmwareList = db.prepare('SELECT * FROM firmware_files WHERE device_type = ? ORDER BY uploaded_at DESC').all((device as Record<string, unknown>).type)
    res.json({
      success: true,
      data: {
        current_version: (device as Record<string, unknown>).firmware_version,
        device_type: (device as Record<string, unknown>).type,
        available_versions: firmwareList,
      }
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取版本信息失败' })
  }
})

router.post('/rollback', (req: Request, res: Response): void => {
  try {
    const { device_id, target_version } = req.body
    if (!device_id || !target_version) {
      res.status(400).json({ success: false, error: '缺少必填字段: device_id, target_version' })
      return
    }
    const db = getDb()
    const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(device_id) as Record<string, unknown> | undefined
    if (!device) {
      res.status(404).json({ success: false, error: '设备不存在' })
      return
    }
    const oldVersion = device.firmware_version as string
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    db.prepare('UPDATE devices SET firmware_version = ?, updated_at = ? WHERE id = ?')
      .run(target_version, now, device_id)
    db.prepare('INSERT INTO operation_logs (id, device_id, operation_type, operator, result, detail, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), device_id, '固件回滚', '系统', '成功', `从 ${oldVersion} 回滚至 ${target_version}`, now)
    res.json({
      success: true,
      data: {
        device_id,
        old_version: oldVersion,
        new_version: target_version,
        progress: 100,
        message: '固件回滚成功'
      }
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '固件回滚失败' })
  }
})

router.get('/firmware-list', (_req: Request, res: Response): void => {
  try {
    const db = getDb()
    const list = db.prepare('SELECT * FROM firmware_files ORDER BY uploaded_at DESC').all()
    res.json({ success: true, data: list })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取固件列表失败' })
  }
})

export default router
