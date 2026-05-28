import { Router, type Request, type Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { getDb } from '../database.js'

const router = Router()
const faultRouter = Router()

const mockLogMessages = [
  { message: '设备启动完成，系统初始化正常', level: 'info' },
  { message: '通信连接建立，协议: Modbus TCP', level: 'info' },
  { message: '数据采集任务启动，周期: 100ms', level: 'info' },
  { message: '收到PLC响应，数据帧校验通过', level: 'debug' },
  { message: '温度传感器读数: 42.3°C，正常范围', level: 'debug' },
  { message: '压力传感器读数: 1.25MPa，正常范围', level: 'debug' },
  { message: '通信超时，尝试重连 (1/3)', level: 'warn' },
  { message: '通信超时，尝试重连 (2/3)', level: 'warn' },
  { message: '内存使用率达到 85%，建议清理缓存', level: 'warn' },
  { message: '画面切换延迟偏高: 350ms', level: 'warn' },
  { message: '通信帧校验失败，数据可能损坏', level: 'error' },
  { message: '看门狗触发，系统自动复位', level: 'error' },
  { message: '数据存储空间不足，剩余 5%', level: 'error' },
  { message: '触摸校准数据异常，偏移量超出阈值', level: 'error' },
  { message: '背光模块电流异常: 2.1A (正常: 1.5A)', level: 'error' },
  { message: 'PLC寄存器读取失败，地址: 0x0100', level: 'error' },
  { message: '配方数据加载完成，共32组', level: 'info' },
  { message: '历史数据归档任务执行完成', level: 'info' },
  { message: '报警阈值上限修改: 80 → 100', level: 'info' },
  { message: '心跳包发送成功，RTT: 15ms', level: 'debug' },
  { message: 'Modbus寄存器批量写入成功', level: 'debug' },
  { message: '画面渲染帧率: 60fps', level: 'debug' },
  { message: '串口接收缓冲区: 0/4096 bytes', level: 'debug' },
  { message: '固件校验: SHA256 匹配', level: 'info' },
  { message: '用户登录: 张工', level: 'info' },
  { message: '参数变更: 通信波特率 9600 → 19200', level: 'info' },
  { message: '报警记录导出完成，共156条', level: 'info' },
  { message: '网络延迟偏高: 150ms', level: 'warn' },
  { message: 'CPU温度偏高: 72°C', level: 'warn' },
  { message: 'Flash写入次数接近上限: 98000/100000', level: 'warn' },
  { message: '电源电压波动: 23.8V (正常: 24.0V±0.5V)', level: 'warn' },
  { message: '严重故障: 内存溢出，系统进入保护模式', level: 'error' },
  { message: '严重故障: 电源模块过流保护触发', level: 'error' },
  { message: '固件升级中断，回滚至上一版本', level: 'error' },
  { message: '通信总线错误，所有从站无响应', level: 'error' },
  { message: '定时任务执行: 数据备份', level: 'debug' },
  { message: '系统时间同步完成，偏差: +2ms', level: 'debug' },
  { message: '串口缓冲区溢出，丢弃 12 字节', level: 'warn' },
  { message: '设备重启，原因: 看门狗超时', level: 'warn' },
  { message: 'USB设备枚举完成', level: 'info' },
  { message: '报警延时计时器复位', level: 'debug' },
  { message: '多语言资源加载完成: zh-CN', level: 'info' },
  { message: '画面编译缓存更新', level: 'debug' },
  { message: '报警蜂鸣器测试完成', level: 'debug' },
  { message: '采样缓冲区切换完成', level: 'debug' },
  { message: '配方组切换: 配方01 → 配方05', level: 'info' },
  { message: '报警确认: 温度过高报警已确认', level: 'info' },
  { message: '历史趋势数据计算完成', level: 'debug' },
  { message: '数据导出任务: CSV格式，共1024条', level: 'info' },
  { message: '系统自检完成，所有模块正常', level: 'info' },
  { message: '串口数据帧: FE 01 03 00 01 00 0A 25 C5', level: 'debug' },
  { message: '画面资源预加载完成', level: 'debug' },
  { message: '用户操作: 远程复位故障', level: 'info' },
]

router.get('/:deviceId', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { deviceId } = req.params
    const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(deviceId)
    if (!device) {
      res.status(404).json({ success: false, error: '设备不存在' })
      return
    }

    const count = parseInt(req.query.count as string) || 50
    const level = req.query.level as string

    let filteredLogs = [...mockLogMessages]
    if (level && ['info', 'warn', 'error', 'debug'].includes(level)) {
      filteredLogs = filteredLogs.filter(l => l.level === level)
    }

    const logs = []
    for (let i = 0; i < Math.min(count, 50); i++) {
      const logEntry = filteredLogs[i % filteredLogs.length]
      const hoursAgo = Math.floor(Math.random() * 72 * 3600)
      const timestamp = new Date(Date.now() - hoursAgo * 1000).toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
      logs.push({
        id: uuidv4(),
        device_id: deviceId,
        level: logEntry.level,
        message: logEntry.message,
        timestamp,
      })
    }

    logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp))

    res.json({ success: true, data: logs, total: logs.length })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取日志失败' })
  }
})

faultRouter.get('/:deviceId', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { deviceId } = req.params
    const faults = db.prepare(`
      SELECT fr.*, d.name as device_name
      FROM fault_records fr
      LEFT JOIN devices d ON fr.device_id = d.id
      WHERE fr.device_id = ?
      ORDER BY fr.timestamp DESC
    `).all(deviceId)
    res.json({ success: true, data: faults })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取故障记录失败' })
  }
})

faultRouter.get('/export', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const format = req.query.format as string || 'json'
    const faults = db.prepare(`
      SELECT fr.*, d.name as device_name, d.type as device_type
      FROM fault_records fr
      LEFT JOIN devices d ON fr.device_id = d.id
      ORDER BY fr.timestamp DESC
    `).all()

    if (format === 'csv') {
      const headers = 'id,device_name,device_type,fault_code,description,level,timestamp,resolved'
      const rows = faults.map((f: Record<string, unknown>) =>
        `${f.id},${f.device_name},${f.device_type},${f.fault_code},"${f.description}",${f.level},${f.timestamp},${f.resolved}`
      )
      const csv = [headers, ...rows].join('\n')
      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader('Content-Disposition', 'attachment; filename=fault_records.csv')
      res.send('\uFEFF' + csv)
    } else {
      res.json({ success: true, data: faults, total: faults.length })
    }
  } catch (error) {
    res.status(500).json({ success: false, error: '导出故障记录失败' })
  }
})

faultRouter.get('/statistics', (_req: Request, res: Response): void => {
  try {
    const db = getDb()

    const byLevel = db.prepare(`
      SELECT level, COUNT(*) as count
      FROM fault_records
      GROUP BY level
    `).all()

    const byDevice = db.prepare(`
      SELECT d.name as device_name, d.type as device_type, COUNT(*) as fault_count,
             SUM(CASE WHEN fr.resolved = 0 THEN 1 ELSE 0 END) as unresolved_count
      FROM fault_records fr
      LEFT JOIN devices d ON fr.device_id = d.id
      GROUP BY fr.device_id
      ORDER BY fault_count DESC
    `).all()

    const trend = db.prepare(`
      SELECT
        DATE(timestamp) as date,
        COUNT(*) as total,
        SUM(CASE WHEN level = 'minor' THEN 1 ELSE 0 END) as minor,
        SUM(CASE WHEN level = 'major' THEN 1 ELSE 0 END) as major,
        SUM(CASE WHEN level = 'critical' THEN 1 ELSE 0 END) as critical
      FROM fault_records
      GROUP BY DATE(timestamp)
      ORDER BY date DESC
      LIMIT 30
    `).all()

    const totalFaults = (db.prepare('SELECT COUNT(*) as count FROM fault_records').get() as { count: number }).count
    const unresolvedFaults = (db.prepare('SELECT COUNT(*) as count FROM fault_records WHERE resolved = 0').get() as { count: number }).count
    const criticalUnresolved = (db.prepare("SELECT COUNT(*) as count FROM fault_records WHERE resolved = 0 AND level = 'critical'").get() as { count: number }).count

    res.json({
      success: true,
      data: {
        summary: {
          total: totalFaults,
          unresolved: unresolvedFaults,
          critical_unresolved: criticalUnresolved,
        },
        by_level: byLevel,
        by_device: byDevice,
        trend,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取故障统计失败' })
  }
})

export { faultRouter }
export default router
