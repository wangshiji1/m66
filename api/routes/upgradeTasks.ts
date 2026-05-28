import { Router, Request, Response } from 'express'
import { getDb } from '../database.js'
import { v4 as uuidv4 } from 'uuid'

const router = Router()

router.get('/', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const tasks = db.prepare(`
      SELECT ut.*, ff.name as firmware_name, ff.version as firmware_version
      FROM upgrade_tasks ut
      LEFT JOIN firmware_files ff ON ut.firmware_id = ff.id
      ORDER BY ut.created_at DESC
    `).all()

    const result = tasks.map((task: any) => ({
      ...task,
      device_ids: JSON.parse(task.device_ids || '[]')
    }))

    res.json({ success: true, data: result })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取升级任务失败' })
  }
})

router.get('/:taskId', (req: Request, res: Response) => {
  try {
    const { taskId } = req.params
    const db = getDb()

    const task = db.prepare(`
      SELECT ut.*, ff.name as firmware_name, ff.version as firmware_version
      FROM upgrade_tasks ut
      LEFT JOIN firmware_files ff ON ut.firmware_id = ff.id
      WHERE ut.id = ?
    `).get(taskId)

    if (!task) {
      return res.status(404).json({ success: false, error: '任务不存在' })
    }

    const executions = db.prepare(`
      SELECT ute.*, d.name as device_name, d.type as device_type
      FROM upgrade_task_executions ute
      LEFT JOIN devices d ON ute.device_id = d.id
      WHERE ute.task_id = ?
      ORDER BY ute.created_at DESC
    `).all(taskId)

    res.json({
      success: true,
      data: {
        ...task,
        device_ids: JSON.parse(task.device_ids || '[]'),
        executions
      }
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取任务详情失败' })
  }
})

router.post('/', (req: Request, res: Response) => {
  try {
    const { name, firmware_id, device_ids, schedule_type, schedule_time, cron_expression, created_by } = req.body

    if (!name || !firmware_id || !device_ids || !Array.isArray(device_ids) || device_ids.length === 0) {
      return res.status(400).json({ success: false, error: '缺少必填字段或设备列表为空' })
    }

    const taskId = uuidv4()
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const db = getDb()

    db.prepare(`
      INSERT INTO upgrade_tasks (id, name, firmware_id, device_ids, schedule_type, schedule_time, cron_expression, status, progress, total_devices, completed_devices, failed_devices, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      taskId,
      name,
      firmware_id,
      JSON.stringify(device_ids),
      schedule_type || 'immediate',
      schedule_time || null,
      cron_expression || null,
      'pending',
      0,
      device_ids.length,
      0,
      0,
      created_by || '系统',
      now,
      now
    )

    const insertExecution = db.prepare(`
      INSERT INTO upgrade_task_executions (id, task_id, device_id, status, created_at)
      VALUES (?, ?, ?, ?, ?)
    `)

    device_ids.forEach((deviceId: string) => {
      insertExecution.run(uuidv4(), taskId, deviceId, 'pending', now)
    })

    res.json({ success: true, data: { id: taskId } })
  } catch (error) {
    res.status(500).json({ success: false, error: '创建升级任务失败' })
  }
})

router.put('/:taskId/start', (req: Request, res: Response) => {
  try {
    const { taskId } = req.params
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const db = getDb()

    db.prepare(`
      UPDATE upgrade_tasks SET status = 'running', started_at = ?, updated_at = ? WHERE id = ? AND status = 'pending'
    `).run(now, now, taskId)

    res.json({ success: true, message: '任务已启动' })
  } catch (error) {
    res.status(500).json({ success: false, error: '启动任务失败' })
  }
})

router.put('/:taskId/cancel', (req: Request, res: Response) => {
  try {
    const { taskId } = req.params
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const db = getDb()

    db.prepare(`
      UPDATE upgrade_tasks SET status = 'cancelled', updated_at = ? WHERE id = ? AND status IN ('pending', 'running')
    `).run(now, taskId)

    res.json({ success: true, message: '任务已取消' })
  } catch (error) {
    res.status(500).json({ success: false, error: '取消任务失败' })
  }
})

router.delete('/:taskId', (req: Request, res: Response) => {
  try {
    const { taskId } = req.params
    const db = getDb()

    db.prepare('DELETE FROM upgrade_tasks WHERE id = ?').run(taskId)
    res.json({ success: true, message: '任务已删除' })
  } catch (error) {
    res.status(500).json({ success: false, error: '删除任务失败' })
  }
})

export default router
