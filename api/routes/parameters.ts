import { Router, type Request, type Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { getDb } from '../database.js'

const router = Router()

const mockParametersByType: Record<string, Array<{ name: string; value: number | string; unit: string; min: number; max: number; group: string }>> = {
  'HMI-7000': [
    { name: '设备描述', value: 'HMI-7000系列工业触摸屏终端，采用7英寸TFT真彩液晶显示屏，分辨率800x480，支持电阻式触摸输入。内置ARM Cortex-A8处理器，主频600MHz，搭配256MB DDR2内存和512MB NAND Flash存储。支持以太网(RJ45, 10/100M自适应)、RS232/RS485串口通信，Modbus TCP/RTU协议。工作温度-20°C至60°C，防护等级IP65前面板。适用于工厂自动化生产线监控、设备运行状态展示及参数配置等工业现场应用场景。', unit: '', min: 0, max: 0, group: '系统设置' },
    { name: '自定义启动画面文本', value: '欢迎使用HMI-7000智能触控系统\n版本: V3.2.1 Build 20250528\n版权所有 © 2025 工业自动化事业部\n系统正在初始化，请稍候...\n加载通信配置...完成\n加载画面资源...完成\n建立设备连接...完成\n系统就绪', unit: '', min: 0, max: 0, group: '显示设置' },
    { name: 'Modbus寄存器映射表', value: '40001:温度_PV|40002:温度_SV|40003:压力_PV|40004:压力_SV|40005:流量_PV|40006:液位_PV|40007:电机转速|40008:运行频率|40009:输出电流|40010:输出电压|40011:功率因数|40012:有功功率|40013:无功功率|40014:累计电量|40015:报警状态字|40016:控制命令字', unit: '', min: 0, max: 0, group: '通信设置' },
    { name: '通信波特率', value: 9600, unit: 'bps', min: 1200, max: 115200, group: '通信设置' },
    { name: '数据位', value: 8, unit: 'bit', min: 5, max: 8, group: '通信设置' },
    { name: '校验位', value: 'none', unit: '', min: 0, max: 0, group: '通信设置' },
    { name: '停止位', value: 1, unit: '', min: 1, max: 2, group: '通信设置' },
    { name: '通信超时', value: 3000, unit: 'ms', min: 100, max: 30000, group: '通信设置' },
    { name: '重连次数', value: 3, unit: '次', min: 0, max: 10, group: '通信设置' },
    { name: '屏幕亮度', value: 80, unit: '%', min: 0, max: 100, group: '显示设置' },
    { name: '对比度', value: 50, unit: '%', min: 0, max: 100, group: '显示设置' },
    { name: '背光超时', value: 300, unit: 's', min: 0, max: 3600, group: '显示设置' },
    { name: '语言', value: 'zh-CN', unit: '', min: 0, max: 0, group: '显示设置' },
    { name: '采样周期', value: 100, unit: 'ms', min: 10, max: 5000, group: '采集设置' },
    { name: '数据保存天数', value: 30, unit: '天', min: 1, max: 365, group: '采集设置' },
    { name: '缓存大小', value: 1024, unit: 'KB', min: 128, max: 8192, group: '采集设置' },
    { name: '报警使能', value: 1, unit: '', min: 0, max: 1, group: '报警设置' },
    { name: '报警延迟', value: 500, unit: 'ms', min: 0, max: 10000, group: '报警设置' },
    { name: '报警阈值上限', value: 100, unit: '', min: 0, max: 9999, group: '报警设置' },
    { name: '报警阈值下限', value: 0, unit: '', min: -9999, max: 9999, group: '报警设置' },
    { name: '历史数据导出格式', value: 'csv', unit: '', min: 0, max: 0, group: '数据设置' },
    { name: '自动同步间隔', value: 60, unit: 's', min: 10, max: 3600, group: '数据设置' },
    { name: '设备地址', value: 1, unit: '', min: 1, max: 247, group: '通信设置' },
    { name: '心跳间隔', value: 30, unit: 's', min: 5, max: 300, group: '通信设置' },
    { name: '看门狗超时', value: 60, unit: 's', min: 10, max: 600, group: '系统设置' },
    { name: '设备描述', value: 'HMI-7000系列工业触摸屏终端，采用7英寸TFT真彩液晶显示屏，分辨率800x480，支持电阻式触摸输入。内置ARM Cortex-A8处理器，主频600MHz，搭配256MB DDR2内存和512MB NAND Flash存储。支持以太网(RJ45, 10/100M自适应)、RS232/RS485串口通信，Modbus TCP/RTU协议。工作温度-20°C至60°C，防护等级IP65前面板。适用于工厂自动化生产线监控、设备运行状态展示及参数配置等工业现场应用场景。', unit: '', min: 0, max: 0, group: '系统设置' },
    { name: '自定义启动画面文本', value: '欢迎使用HMI-7000智能触控系统\n版本: V3.2.1 Build 20250528\n版权所有 © 2025 工业自动化事业部\n系统正在初始化，请稍候...\n加载通信配置...完成\n加载画面资源...完成\n建立设备连接...完成\n系统就绪', unit: '', min: 0, max: 0, group: '显示设置' },
    { name: 'Modbus寄存器映射表', value: '40001:温度_PV|40002:温度_SV|40003:压力_PV|40004:压力_SV|40005:流量_PV|40006:液位_PV|40007:电机转速|40008:运行频率|40009:输出电流|40010:输出电压|40011:功率因数|40012:有功功率|40013:无功功率|40014:累计电量|40015:报警状态字|40016:控制命令字', unit: '', min: 0, max: 0, group: '通信设置' },
  ],
  'HMI-9000': [
    { name: '设备详细信息', value: 'HMI-9000高性能工业触摸终端，配备10.1英寸宽视角IPS显示屏，分辨率1280x800，支持电容式多点触控。搭载四核ARM Cortex-A53处理器，主频1.2GHz，配备512MB DDR3内存和1GB eMMC存储。内置双以太网口、双RS232/RS485串口、USB Host/Device接口。支持MQTT、Modbus、OPC UA等多种工业通信协议。工作温度范围-30°C至70°C，前面板IP66防护等级，通过CE/FCC/UL认证。广泛应用于高端设备控制、智能制造生产线、智能仓储管理等复杂工业场景。', unit: '', min: 0, max: 0, group: '系统设置' },
    { name: '报警通知配置', value: '一级报警(严重): 声光报警+短信通知+邮件推送\n二级报警(重要): 声音提示+弹出窗口+日志记录\n三级报警(一般): 状态栏提示+事件日志\n四级报警(提示): 仅日志记录\n报警确认: 需操作员权限+密码验证\n报警自动清除: 故障排除后自动复位\n报警延时: 防止误报，延迟2秒触发', unit: '', min: 0, max: 0, group: '报警设置' },
    { name: '变量地址映射', value: 'AI01:模拟输入1|AI02:模拟输入2|AI03:模拟输入3|AI04:模拟输入4|AO01:模拟输出1|AO02:模拟输出2|DI01:数字输入1|DI02:数字输入2|DI03:数字输入3|DI04:数字输入4|DO01:数字输出1|DO02:数字输出2|DO03:数字输出3|DO04:数字输出4|CT01:计数器1|CT02:计数器2|TM01:定时器1|TM02:定时器2', unit: '', min: 0, max: 0, group: '通信设置' },
    { name: '通信波特率', value: 19200, unit: 'bps', min: 1200, max: 115200, group: '通信设置' },
    { name: '数据位', value: 8, unit: 'bit', min: 5, max: 8, group: '通信设置' },
    { name: '校验位', value: 'even', unit: '', min: 0, max: 0, group: '通信设置' },
    { name: '停止位', value: 1, unit: '', min: 1, max: 2, group: '通信设置' },
    { name: '通信超时', value: 5000, unit: 'ms', min: 100, max: 30000, group: '通信设置' },
    { name: '重连次数', value: 5, unit: '次', min: 0, max: 10, group: '通信设置' },
    { name: '屏幕亮度', value: 75, unit: '%', min: 0, max: 100, group: '显示设置' },
    { name: '对比度', value: 55, unit: '%', min: 0, max: 100, group: '显示设置' },
    { name: '背光超时', value: 600, unit: 's', min: 0, max: 3600, group: '显示设置' },
    { name: '多画面切换时间', value: 5, unit: 's', min: 1, max: 60, group: '显示设置' },
    { name: '采样周期', value: 50, unit: 'ms', min: 10, max: 5000, group: '采集设置' },
    { name: '数据保存天数', value: 60, unit: '天', min: 1, max: 365, group: '采集设置' },
    { name: '缓存大小', value: 2048, unit: 'KB', min: 128, max: 16384, group: '采集设置' },
    { name: '报警使能', value: 1, unit: '', min: 0, max: 1, group: '报警设置' },
    { name: '报警延迟', value: 300, unit: 'ms', min: 0, max: 10000, group: '报警设置' },
    { name: '报警阈值上限', value: 200, unit: '', min: 0, max: 9999, group: '报警设置' },
    { name: '报警阈值下限', value: -50, unit: '', min: -9999, max: 9999, group: '报警设置' },
    { name: '配方数量', value: 32, unit: '', min: 1, max: 128, group: '配方设置' },
    { name: '配方步数上限', value: 64, unit: '', min: 1, max: 256, group: '配方设置' },
    { name: '设备地址', value: 2, unit: '', min: 1, max: 247, group: '通信设置' },
    { name: '心跳间隔', value: 15, unit: 's', min: 5, max: 300, group: '通信设置' },
    { name: '看门狗超时', value: 45, unit: 's', min: 10, max: 600, group: '系统设置' },
    { name: '冗余模式', value: 0, unit: '', min: 0, max: 1, group: '系统设置' },
    { name: '设备描述', value: 'HMI-9000系列高端工业触控终端，采用10.1英寸TFT真彩液晶显示屏，分辨率1280x800，支持电容式多点触控。内置ARM Cortex-A9双核处理器，主频800MHz，搭配512MB DDR3内存和1GB NAND Flash存储。支持双路以太网(RJ45, 10/100/1000M自适应)、RS232/RS485/RS422串口通信，Modbus TCP/RTU、OPC UA协议。工作温度-30°C至70°C，防护等级IP65前面板。适用于大型产线集中监控、数据采集与SCADA系统集成等高端工业应用场景。', unit: '', min: 0, max: 0, group: '系统设置' },
    { name: '自定义启动画面文本', value: '欢迎使用HMI-9000高端触控终端\n版本: V4.0.2 Build 20250528\n版权所有 © 2025 工业自动化事业部\n系统自检中...\nCPU: 正常\n内存: 512MB OK\n存储: 1GB OK\n网络1: 已连接\n网络2: 已连接\n串口: 3通道就绪\nOPC UA: 服务已启动\n系统就绪', unit: '', min: 0, max: 0, group: '显示设置' },
    { name: 'Modbus寄存器映射表', value: '40001:主温度_PV|40002:主温度_SV|40003:副温度_PV|40004:副温度_SV|40005:压力_A|40006:压力_B|40007:压力_C|40008:流量_入口|40009:流量_出口|40010:液位_主罐|40011:液位_副罐|40012:电机1转速|40013:电机2转速|40014:变频器1频率|40015:变频器2频率|40016:电流_A相|40017:电流_B相|40018:电流_C相|40019:功率因数|40020:有功功率|40021:报警字1|40022:报警字2|40023:控制命令字', unit: '', min: 0, max: 0, group: '通信设置' },
  ],
  'TP-500': [
    { name: '设备介绍', value: 'TP-500系列紧凑型触摸终端，5英寸电阻式触摸屏，分辨率800x480。采用ARM Cortex-M7内核，主频400MHz，配备128MB RAM和256MB Flash。支持RS485串口通信，Modbus RTU协议。工作温度-10°C至55°C，防护等级IP65前面板。适用于小型设备操作面板、单机设备参数设置、简易数据采集等应用场景。具有体积小、安装方便、性价比高等特点。', unit: '', min: 0, max: 0, group: '系统设置' },
    { name: '按键功能定义', value: 'F1: 参数设置 | F2: 手动操作 | F3: 自动运行 | F4: 故障复位 | F5: 画面切换 | F6: 数据清零 | F7: 帮助信息 | F8: 返回上页 | 长按F1: 进入管理员模式 | 长按F3: 一键启动 | 长按F4: 紧急停止 | 长按F8: 退出系统', unit: '', min: 0, max: 0, group: '显示设置' },
    { name: '历史数据存储配置', value: '存储周期: 100ms\n存储类型: 循环覆盖\n存储容量: 10000条\n数据导出格式: CSV\n导出间隔: 24小时\n存储变量: 温度,压力,流量,液位,转速,电流,电压,功率\n报警存储: 实时记录，不覆盖\n导出密码: ******\n自动上传: 启用，每小时上传至服务器', unit: '', min: 0, max: 0, group: '采集设置' },
    { name: '通信波特率', value: 9600, unit: 'bps', min: 1200, max: 115200, group: '通信设置' },
    { name: '触摸灵敏度', value: 5, unit: '级', min: 1, max: 10, group: '显示设置' },
    { name: '屏幕亮度', value: 70, unit: '%', min: 0, max: 100, group: '显示设置' },
    { name: '自动校准', value: 1, unit: '', min: 0, max: 1, group: '显示设置' },
    { name: '采样周期', value: 200, unit: 'ms', min: 50, max: 5000, group: '采集设置' },
    { name: '报警阈值上限', value: 100, unit: '', min: 0, max: 9999, group: '报警设置' },
    { name: '报警阈值下限', value: 0, unit: '', min: -9999, max: 9999, group: '报警设置' },
    { name: '报警延迟', value: 500, unit: 'ms', min: 0, max: 10000, group: '报警设置' },
    { name: '省电模式', value: 0, unit: '', min: 0, max: 1, group: '系统设置' },
    { name: '待机时间', value: 600, unit: 's', min: 30, max: 7200, group: '系统设置' },
    { name: '设备地址', value: 1, unit: '', min: 1, max: 247, group: '通信设置' },
    { name: '数据位', value: 8, unit: 'bit', min: 5, max: 8, group: '通信设置' },
    { name: '校验位', value: 'none', unit: '', min: 0, max: 0, group: '通信设置' },
    { name: '停止位', value: 1, unit: '', min: 1, max: 2, group: '通信设置' },
    { name: '通信超时', value: 3000, unit: 'ms', min: 100, max: 30000, group: '通信设置' },
    { name: '重连次数', value: 3, unit: '次', min: 0, max: 10, group: '通信设置' },
    { name: '背光超时', value: 300, unit: 's', min: 0, max: 3600, group: '显示设置' },
    { name: '数据保存天数', value: 7, unit: '天', min: 1, max: 90, group: '采集设置' },
    { name: '蜂鸣器使能', value: 1, unit: '', min: 0, max: 1, group: '报警设置' },
    { name: '按键音', value: 0, unit: '', min: 0, max: 1, group: '显示设置' },
    { name: '看门狗超时', value: 60, unit: 's', min: 10, max: 600, group: '系统设置' },
    { name: '设备描述', value: 'TP-500系列经济型工业文本显示终端，采用5.7英寸STN单色液晶显示屏，分辨率320x240，支持4线电阻式触摸。内置ARM7处理器，主频100MHz，搭配64MB SDRAM和128MB Flash存储。支持RS232/RS485串口通信，Modbus RTU协议。工作温度0°C至50°C，防护等级IP54前面板。适用于小型设备状态显示、简单参数监控及基础人机交互等轻量级工业应用场景。', unit: '', min: 0, max: 0, group: '系统设置' },
    { name: '自定义启动画面文本', value: 'TP-500 文本终端\n版本: V2.1.0\n系统启动中...\n串口初始化...OK\n画面加载...OK\n系统就绪', unit: '', min: 0, max: 0, group: '显示设置' },
    { name: 'Modbus寄存器映射表', value: '40001:温度_PV|40002:压力_PV|40003:液位_PV|40004:运行状态|40005:报警状态|40006:控制命令', unit: '', min: 0, max: 0, group: '通信设置' },
  ],
}

router.get('/:deviceId', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { deviceId } = req.params
    const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(deviceId) as Record<string, unknown> | undefined
    if (!device) {
      res.status(404).json({ success: false, error: '设备不存在' })
      return
    }

    const deviceType = device.type as string
    const params = mockParametersByType[deviceType] || mockParametersByType['HMI-7000']

    res.json({
      success: true,
      data: {
        device_id: deviceId,
        device_type: deviceType,
        parameters: params,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取设备参数失败' })
  }
})

router.put('/:deviceId', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { deviceId } = req.params
    const { parameters, operator } = req.body

    const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(deviceId)
    if (!device) {
      res.status(404).json({ success: false, error: '设备不存在' })
      return
    }

    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    db.prepare('UPDATE devices SET updated_at = ? WHERE id = ?').run(now, deviceId)

    const changedParams = Array.isArray(parameters)
      ? parameters.map((p: { name: string; value: unknown }) => `${p.name}=${p.value}`).join(', ')
      : JSON.stringify(parameters)

    db.prepare('INSERT INTO operation_logs (id, device_id, operation_type, operator, result, detail, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), deviceId, '参数修改', operator || '系统', '成功', `修改参数: ${changedParams}`, now)

    res.json({ success: true, data: parameters, message: '参数修改成功' })
  } catch (error) {
    res.status(500).json({ success: false, error: '参数修改失败' })
  }
})

router.get('/templates/list', (_req: Request, res: Response): void => {
  try {
    const db = getDb()
    const templates = db.prepare('SELECT * FROM parameter_templates ORDER BY created_at DESC').all()
    res.json({ success: true, data: templates })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取参数模板列表失败' })
  }
})

router.post('/templates', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const id = uuidv4()
    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    const { name, description, device_type, parameters } = req.body

    if (!name || !parameters) {
      res.status(400).json({ success: false, error: '缺少必填字段: name, parameters' })
      return
    }

    db.prepare('INSERT INTO parameter_templates (id, name, description, device_type, parameters, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, name, description || null, device_type || null, JSON.stringify(parameters), now, now)

    res.json({ success: true, data: { id, name, description, device_type, parameters, created_at: now, updated_at: now } })
  } catch (error) {
    res.status(500).json({ success: false, error: '创建参数模板失败' })
  }
})

router.post('/templates/:id/apply/:deviceId', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { id, deviceId } = req.params
    const { operator } = req.body

    const template = db.prepare('SELECT * FROM parameter_templates WHERE id = ?').get(id) as Record<string, unknown> | undefined
    if (!template) {
      res.status(404).json({ success: false, error: '参数模板不存在' })
      return
    }

    const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(deviceId)
    if (!device) {
      res.status(404).json({ success: false, error: '设备不存在' })
      return
    }

    const now = new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')
    db.prepare('UPDATE devices SET updated_at = ? WHERE id = ?').run(now, deviceId)

    db.prepare('INSERT INTO operation_logs (id, device_id, operation_type, operator, result, detail, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), deviceId, '参数导入', operator || '系统', '成功', `应用模板: ${template.name}`, now)

    const templateParams = JSON.parse(template.parameters as string)
    res.json({
      success: true,
      data: {
        device_id: deviceId,
        template_id: id,
        template_name: template.name,
        applied_parameters: templateParams,
      },
      message: '参数模板应用成功',
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '应用参数模板失败' })
  }
})

router.delete('/templates/:id', (req: Request, res: Response): void => {
  try {
    const db = getDb()
    const { id } = req.params
    const result = db.prepare('DELETE FROM parameter_templates WHERE id = ?').run(id)
    if (result.changes === 0) {
      res.status(404).json({ success: false, error: '参数模板不存在' })
      return
    }
    res.json({ success: true, message: '参数模板已删除' })
  } catch (error) {
    res.status(500).json({ success: false, error: '删除参数模板失败' })
  }
})

export default router
