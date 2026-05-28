import Database from 'better-sqlite3'
import { v4 as uuidv4 } from 'uuid'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const DB_DIR = path.resolve(__dirname, '..', 'data')
const DB_PATH = path.join(DB_DIR, 'hmi-tool.db')

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDb() first.')
  }
  return db
}

export function initDb(): Database.Database {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true })
  }

  db = new Database(DB_PATH)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  createTables(db)
  seedData(db)

  return db
}

function createTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS device_groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      connection_type TEXT NOT NULL CHECK (connection_type IN ('ethernet', 'serial')),
      ip_address TEXT,
      port INTEGER,
      serial_port TEXT,
      baud_rate INTEGER,
      data_bits INTEGER DEFAULT 8,
      parity TEXT DEFAULT 'none',
      stop_bits INTEGER DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'warning', 'error')),
      group_id TEXT,
      firmware_version TEXT,
      last_seen TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (group_id) REFERENCES device_groups(id)
    );

    CREATE TABLE IF NOT EXISTS parameter_templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      device_type TEXT,
      parameters TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fault_records (
      id TEXT PRIMARY KEY,
      device_id TEXT NOT NULL,
      fault_code TEXT NOT NULL,
      description TEXT,
      level TEXT NOT NULL CHECK (level IN ('minor', 'major', 'critical')),
      timestamp TEXT NOT NULL,
      resolved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (device_id) REFERENCES devices(id)
    );

    CREATE TABLE IF NOT EXISTS operation_logs (
      id TEXT PRIMARY KEY,
      device_id TEXT NOT NULL,
      operation_type TEXT NOT NULL,
      operator TEXT,
      result TEXT,
      detail TEXT,
      timestamp TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (device_id) REFERENCES devices(id)
    );

    CREATE TABLE IF NOT EXISTS screen_captures (
      id TEXT PRIMARY KEY,
      device_id TEXT NOT NULL,
      file_path TEXT NOT NULL,
      timestamp TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (device_id) REFERENCES devices(id)
    );

    CREATE TABLE IF NOT EXISTS firmware_files (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      version TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size INTEGER,
      checksum TEXT,
      device_type TEXT,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS upload_sessions (
      id TEXT PRIMARY KEY,
      file_id TEXT NOT NULL UNIQUE,
      file_name TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      expected_checksum TEXT NOT NULL,
      total_chunks INTEGER NOT NULL,
      received_chunks INTEGER NOT NULL DEFAULT 0,
      device_id TEXT,
      version TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS upgrade_backups (
      id TEXT PRIMARY KEY,
      device_id TEXT NOT NULL,
      old_version TEXT NOT NULL,
      firmware_id TEXT,
      backup_path TEXT,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS upgrade_tasks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      firmware_id TEXT NOT NULL,
      device_ids TEXT NOT NULL,
      schedule_type TEXT NOT NULL CHECK (schedule_type IN ('immediate', 'once', 'recurring')),
      schedule_time TEXT,
      cron_expression TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled')),
      progress INTEGER NOT NULL DEFAULT 0,
      total_devices INTEGER NOT NULL DEFAULT 0,
      completed_devices INTEGER NOT NULL DEFAULT 0,
      failed_devices INTEGER NOT NULL DEFAULT 0,
      created_by TEXT,
      started_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (firmware_id) REFERENCES firmware_files(id)
    );

    CREATE TABLE IF NOT EXISTS upgrade_task_executions (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      device_id TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'success', 'failed', 'skipped')),
      old_version TEXT,
      new_version TEXT,
      error_message TEXT,
      started_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (task_id) REFERENCES upgrade_tasks(id) ON DELETE CASCADE,
      FOREIGN KEY (device_id) REFERENCES devices(id)
    );

    CREATE TABLE IF NOT EXISTS device_ledgers (
      id TEXT PRIMARY KEY,
      device_id TEXT NOT NULL UNIQUE,
      model TEXT,
      manufacturer TEXT,
      purchase_date TEXT,
      warranty_date TEXT,
      location TEXT,
      responsible_person TEXT,
      last_maintenance_date TEXT,
      next_maintenance_date TEXT,
      remarks TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS maintenance_records (
      id TEXT PRIMARY KEY,
      device_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('inspection', 'repair', 'maintenance', 'replacement')),
      title TEXT NOT NULL,
      description TEXT,
      operator TEXT,
      parts_used TEXT,
      cost REAL,
      start_time TEXT,
      end_time TEXT,
      result TEXT,
      remarks TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
    );
  `)
}

function seedData(db: Database.Database): void {
  const groupCount = db.prepare('SELECT COUNT(*) as count FROM device_groups').get() as { count: number }
  if (groupCount.count > 0) return

  const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')

  const insertGroup = db.prepare('INSERT INTO device_groups (id, name, description, created_at) VALUES (?, ?, ?, ?)')
  const insertDevice = db.prepare(`INSERT INTO devices (id, name, type, connection_type, ip_address, port, serial_port, baud_rate, data_bits, parity, stop_bits, status, group_id, firmware_version, last_seen, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
  const insertTemplate = db.prepare('INSERT INTO parameter_templates (id, name, description, device_type, parameters, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
  const insertFault = db.prepare('INSERT INTO fault_records (id, device_id, fault_code, description, level, timestamp, resolved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
  const insertLog = db.prepare('INSERT INTO operation_logs (id, device_id, operation_type, operator, result, detail, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)')

  const seed = db.transaction(() => {
    const g1 = uuidv4()
    const g2 = uuidv4()
    const g3 = uuidv4()

    insertGroup.run(g1, '产线A', '生产线A区域设备组', now)
    insertGroup.run(g2, '产线B', '生产线B区域设备组', now)
    insertGroup.run(g3, '仓库区', '仓储区域设备组', now)

    const d1 = uuidv4()
    const d2 = uuidv4()
    const d3 = uuidv4()
    const d4 = uuidv4()
    const d5 = uuidv4()
    const d6 = uuidv4()
    const d7 = uuidv4()
    const d8 = uuidv4()

    insertDevice.run(d1, 'HMI-01 主控屏', 'HMI-7000', 'ethernet', '192.168.1.101', 502, null, null, null, null, null, 'online', g1, 'v3.2.1', now, now, now)
    insertDevice.run(d2, 'HMI-02 数据采集屏', 'HMI-9000', 'ethernet', '192.168.1.102', 502, null, null, null, null, null, 'online', g1, 'v3.2.1', now, now, now)
    insertDevice.run(d3, 'TP-01 触摸终端', 'TP-500', 'serial', null, null, 'COM3', 9600, 8, 'none', 1, 'warning', g1, 'v2.1.0', now, now, now)
    insertDevice.run(d4, 'HMI-03 监控屏', 'HMI-7000', 'ethernet', '192.168.2.101', 502, null, null, null, null, null, 'online', g2, 'v3.2.0', now, now, now)
    insertDevice.run(d5, 'HMI-04 操作面板', 'HMI-9000', 'serial', null, null, 'COM5', 19200, 8, 'even', 1, 'offline', g2, 'v3.1.5', '2025-05-25 14:30:00', now, now)
    insertDevice.run(d6, 'TP-02 便携终端', 'TP-500', 'ethernet', '192.168.2.103', 502, null, null, null, null, null, 'warning', g2, 'v2.1.0', now, now, now)
    insertDevice.run(d7, 'HMI-05 仓库管理屏', 'HMI-7000', 'ethernet', '192.168.3.101', 502, null, null, null, null, null, 'online', g3, 'v3.2.1', now, now, now)
    insertDevice.run(d8, 'HMI-06 入库终端', 'HMI-9000', 'serial', null, null, 'COM7', 9600, 8, 'none', 1, 'offline', g3, 'v3.0.2', '2025-05-20 09:15:00', now, now)

    const deviceIds = [d1, d2, d3, d4, d5, d6, d7, d8]

    const insertLedger = db.prepare('INSERT INTO device_ledgers (id, device_id, model, manufacturer, purchase_date, warranty_date, location, responsible_person, last_maintenance_date, next_maintenance_date, remarks, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    const insertMaintenance = db.prepare('INSERT INTO maintenance_records (id, device_id, type, title, description, operator, parts_used, cost, start_time, end_time, result, remarks, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    const insertFirmware = db.prepare('INSERT INTO firmware_files (id, name, version, file_path, file_size, checksum, device_type, uploaded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    const insertUpgradeTask = db.prepare('INSERT INTO upgrade_tasks (id, name, firmware_id, device_ids, schedule_type, schedule_time, cron_expression, status, progress, total_devices, completed_devices, failed_devices, created_by, started_at, completed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')

    const f1 = uuidv4()
    const f2 = uuidv4()
    const f3 = uuidv4()
    insertFirmware.run(f1, 'HMI-7000_v3.3.0.bin', 'v3.3.0', '/firmware/hmi7000_v3.3.0.bin', 15360000, 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0', 'HMI-7000', now)
    insertFirmware.run(f2, 'HMI-9000_v3.3.0.bin', 'v3.3.0', '/firmware/hmi9000_v3.3.0.bin', 18432000, 'b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1', 'HMI-9000', now)
    insertFirmware.run(f3, 'TP-500_v2.2.0.bin', 'v2.2.0', '/firmware/tp500_v2.2.0.bin', 8192000, 'c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2', 'TP-500', now)

    const ledgerData = [
      { model: 'HMI-7000-W10', manufacturer: '威纶通科技', purchase: '2024-03-15', warranty: '2026-03-15', location: '产线A-主控制台', person: '张工', lastMaint: '2025-03-01', nextMaint: '2025-06-01', remarks: '主控屏，连接PLC与SCADA系统' },
      { model: 'HMI-9000-W12', manufacturer: '威纶通科技', purchase: '2024-04-20', warranty: '2026-04-20', location: '产线A-数据采集站', person: '李工', lastMaint: '2025-03-10', nextMaint: '2025-06-10', remarks: '高性能数据采集终端' },
      { model: 'TP-500-P7', manufacturer: '西门子', purchase: '2023-11-08', warranty: '2025-11-08', location: '产线A-移动巡检', person: '王工', lastMaint: '2025-02-15', nextMaint: '2025-05-15', remarks: '便携式触摸终端，支持WiFi' },
      { model: 'HMI-7000-W10', manufacturer: '威纶通科技', purchase: '2024-05-12', warranty: '2026-05-12', location: '产线B-监控中心', person: '赵工', lastMaint: '2025-03-05', nextMaint: '2025-06-05', remarks: '生产线监控专用' },
      { model: 'HMI-9000-W12', manufacturer: '威纶通科技', purchase: '2024-01-30', warranty: '2026-01-30', location: '产线B-操作站', person: '张工', lastMaint: '2025-01-20', nextMaint: '2025-04-20', remarks: '串口通信，连接老式PLC' },
      { model: 'TP-500-P7', manufacturer: '西门子', purchase: '2024-02-14', warranty: '2026-02-14', location: '产线B-备用', person: '李工', lastMaint: '2025-02-28', nextMaint: '2025-05-28', remarks: '备用终端，定期轮换使用' },
      { model: 'HMI-7000-W10', manufacturer: '威纶通科技', purchase: '2023-09-25', warranty: '2025-09-25', location: '仓库区-管理站', person: '王工', lastMaint: '2025-03-12', nextMaint: '2025-06-12', remarks: '仓库WMS系统终端' },
      { model: 'HMI-9000-W12', manufacturer: '威纶通科技', purchase: '2023-07-10', warranty: '2025-07-10', location: '仓库区-入库口', person: '赵工', lastMaint: '2025-02-01', nextMaint: '2025-05-01', remarks: '入库扫码与确认终端' },
    ]

    deviceIds.forEach((id, i) => {
      const l = ledgerData[i]
      insertLedger.run(uuidv4(), id, l.model, l.manufacturer, l.purchase, l.warranty, l.location, l.person, l.lastMaint, l.nextMaint, l.remarks, now, now)
    })

    const maintenanceTypes: Array<'inspection' | 'repair' | 'maintenance' | 'replacement'> = ['inspection', 'maintenance', 'repair', 'inspection', 'maintenance', 'replacement', 'inspection', 'maintenance']
    const maintenanceTitles = ['定期巡检', '季度维护', '通信模块修复', '年度检查', '固件升级维护', '触摸屏更换', '例行巡检', '电池更换']
    const maintenanceDescs = ['设备运行状态检查、通信测试、报警功能验证', '清洁防尘、连接紧固、参数校准、性能优化', '串口通信不稳定，更换通信模块后恢复', '全面体检，包括电源、散热、存储、I/O接口', '系统固件升级，配置备份与恢复验证', '触摸不灵敏，更换全新触控面板', '常规巡检，运行正常', '纽扣电池电压低，更换后时钟正常']

    for (let i = 0; i < 12; i++) {
      const deviceId = deviceIds[i % deviceIds.length]
      const idx = i % maintenanceTypes.length
      const daysAgo = Math.floor(Math.random() * 180)
      const startDate = new Date(Date.now() - daysAgo * 86400000)
      const endDate = new Date(startDate.getTime() + (Math.floor(Math.random() * 4) + 1) * 3600000)
      insertMaintenance.run(
        uuidv4(),
        deviceId,
        maintenanceTypes[idx],
        maintenanceTitles[idx],
        maintenanceDescs[idx],
        ['张工', '李工', '王工', '赵工'][i % 4],
        i % 3 === 0 ? '无' : ['通信模块', '触摸屏', '电池', '连接线'][i % 4],
        i % 3 === 0 ? 0 : [200, 1500, 50, 100][i % 4],
        startDate.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ''),
        endDate.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ''),
        '完成',
        i % 4 === 0 ? '设备运行正常' : '',
        now
      )
    }

    const ut1 = uuidv4()
    const ut2 = uuidv4()
    insertUpgradeTask.run(
      ut1,
      '产线A设备批量升级',
      f1,
      JSON.stringify([d1, d2, d3]),
      'completed',
      null,
      null,
      'completed',
      100,
      3,
      3,
      0,
      '张工',
      new Date(Date.now() - 86400000).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ''),
      new Date(Date.now() - 82800000).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ''),
      new Date(Date.now() - 86400000).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ''),
      now
    )
    insertUpgradeTask.run(
      ut2,
      '产线B夜间升级计划',
      f2,
      JSON.stringify([d4, d5, d6]),
      'once',
      new Date(Date.now() + 3600000).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ''),
      null,
      'pending',
      0,
      3,
      0,
      0,
      '李工',
      null,
      null,
      now,
      now
    )

    const t1 = uuidv4()
    const t2 = uuidv4()

    insertTemplate.run(t1, 'HMI-7000 标准参数', 'HMI-7000系列默认通信与显示参数', 'HMI-7000', JSON.stringify([
      { name: '通信波特率', value: 9600, unit: 'bps', min: 1200, max: 115200, group: '通信设置' },
      { name: '数据位', value: 8, unit: 'bit', min: 5, max: 8, group: '通信设置' },
      { name: '校验位', value: 'none', unit: '', min: 0, max: 0, group: '通信设置' },
      { name: '停止位', value: 1, unit: '', min: 1, max: 2, group: '通信设置' },
      { name: '屏幕亮度', value: 80, unit: '%', min: 0, max: 100, group: '显示设置' },
      { name: '背光超时', value: 300, unit: 's', min: 0, max: 3600, group: '显示设置' },
      { name: '采样周期', value: 100, unit: 'ms', min: 10, max: 5000, group: '采集设置' },
      { name: '数据保存天数', value: 30, unit: '天', min: 1, max: 365, group: '采集设置' },
    ]), now, now)

    insertTemplate.run(t2, 'TP-500 标准参数', 'TP-500系列触摸终端默认参数', 'TP-500', JSON.stringify([
      { name: '通信波特率', value: 19200, unit: 'bps', min: 1200, max: 115200, group: '通信设置' },
      { name: '触摸灵敏度', value: 5, unit: '级', min: 1, max: 10, group: '显示设置' },
      { name: '屏幕亮度', value: 70, unit: '%', min: 0, max: 100, group: '显示设置' },
      { name: '自动校准', value: 1, unit: '', min: 0, max: 1, group: '显示设置' },
      { name: '采样周期', value: 200, unit: 'ms', min: 50, max: 5000, group: '采集设置' },
      { name: '报警阈值上限', value: 100, unit: '', min: 0, max: 9999, group: '报警设置' },
      { name: '报警阈值下限', value: 0, unit: '', min: -9999, max: 9999, group: '报警设置' },
      { name: '报警延迟', value: 500, unit: 'ms', min: 0, max: 10000, group: '报警设置' },
    ]), now, now)

    const faultDescriptions = [
      { code: 'E001', desc: '通信超时，与PLC连接中断', level: 'major' as const },
      { code: 'E002', desc: '触摸屏校准偏移', level: 'minor' as const },
      { code: 'E003', desc: '内存溢出，数据缓存区已满', level: 'critical' as const },
      { code: 'E004', desc: '串口通信错误，帧校验失败', level: 'major' as const },
      { code: 'E005', desc: '背光模块异常', level: 'minor' as const },
      { code: 'E006', desc: '固件版本不兼容', level: 'major' as const },
      { code: 'E007', desc: '温度传感器读数异常', level: 'minor' as const },
      { code: 'E008', desc: '电源电压波动超出范围', level: 'critical' as const },
      { code: 'E009', desc: '数据存储空间不足', level: 'major' as const },
      { code: 'E010', desc: '网络连接中断', level: 'major' as const },
    ]

    for (let i = 0; i < 15; i++) {
      const fault = faultDescriptions[i % faultDescriptions.length]
      const deviceId = deviceIds[i % deviceIds.length]
      const hoursAgo = Math.floor(Math.random() * 720)
      const faultTime = new Date(Date.now() - hoursAgo * 3600000).toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
      const resolved = i < 5 ? 1 : 0
      insertFault.run(uuidv4(), deviceId, fault.code, fault.desc, fault.level, faultTime, resolved, faultTime)
    }

    const operationTypes = ['参数修改', '固件升级', '设备重启', '程序下载', '数据导出', '连接建立', '连接断开', '参数导入', '屏幕截图', '故障复位']
    const operators = ['张工', '李工', '王工', '赵工', '系统']
    const results = ['成功', '成功', '成功', '成功', '失败']

    for (let i = 0; i < 20; i++) {
      const deviceId = deviceIds[i % deviceIds.length]
      const opType = operationTypes[i % operationTypes.length]
      const operator = operators[i % operators.length]
      const result = results[i % results.length]
      const hoursAgo = Math.floor(Math.random() * 168)
      const logTime = new Date(Date.now() - hoursAgo * 3600000).toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
      const details: Record<string, string> = {
        '参数修改': `修改了设备${deviceId.slice(0, 8)}的通信参数`,
        '固件升级': `从 v3.1.0 升级至 v3.2.1`,
        '设备重启': `远程重启设备`,
        '程序下载': `下载画面程序 main.hmi`,
        '数据导出': `导出近7天运行数据`,
        '连接建立': `建立 ${i % 2 === 0 ? '以太网' : '串口'} 连接`,
        '连接断开': `主动断开连接`,
        '参数导入': `导入 HMI-7000 标准参数模板`,
        '屏幕截图': `远程截取屏幕画面`,
        '故障复位': `复位故障码 E${String((i % 10) + 1).padStart(3, '0')}`,
      }
      insertLog.run(uuidv4(), deviceId, opType, operator, result, details[opType], logTime)
    }
  })

  seed()
}
