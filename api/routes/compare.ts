import { Router, Request, Response } from 'express'
import { getDb } from '../database.js'

const router = Router()

const deviceParameters: Record<string, any[]> = {
  'HMI-7000': [
    { name: '通信波特率', value: 9600, unit: 'bps', min: 1200, max: 115200, group: '通信设置' },
    { name: '数据位', value: 8, unit: 'bit', min: 5, max: 8, group: '通信设置' },
    { name: '校验位', value: 'none', unit: '', min: 0, max: 0, group: '通信设置' },
    { name: '停止位', value: 1, unit: '', min: 1, max: 2, group: '通信设置' },
    { name: '屏幕亮度', value: 80, unit: '%', min: 0, max: 100, group: '显示设置' },
    { name: '背光超时', value: 300, unit: 's', min: 0, max: 3600, group: '显示设置' },
    { name: '采样周期', value: 100, unit: 'ms', min: 10, max: 5000, group: '采集设置' },
    { name: '数据保存天数', value: 30, unit: '天', min: 1, max: 365, group: '采集设置' },
    { name: '报警上限', value: 100, unit: '', min: 0, max: 9999, group: '报警设置' },
    { name: '报警下限', value: 0, unit: '', min: -9999, max: 9999, group: '报警设置' },
    { name: '设备描述', value: 'HMI-7000系列工业触摸屏，支持以太网和串口通信，适用于各种工业自动化场景。配备10寸高亮度LCD显示屏，分辨率1024x600，支持多点触控。内置高性能处理器，运行稳定可靠。', unit: '', min: 0, max: 0, group: '系统信息' },
    { name: '自定义启动文本', value: '欢迎使用HMI-7000\n工业触摸屏控制系统\n版本 v3.2.1', unit: '', min: 0, max: 0, group: '显示设置' },
  ],
  'HMI-9000': [
    { name: '通信波特率', value: 19200, unit: 'bps', min: 1200, max: 115200, group: '通信设置' },
    { name: '数据位', value: 8, unit: 'bit', min: 5, max: 8, group: '通信设置' },
    { name: '校验位', value: 'even', unit: '', min: 0, max: 0, group: '通信设置' },
    { name: '停止位', value: 1, unit: '', min: 1, max: 2, group: '通信设置' },
    { name: '屏幕亮度', value: 90, unit: '%', min: 0, max: 100, group: '显示设置' },
    { name: '背光超时', value: 0, unit: 's', min: 0, max: 3600, group: '显示设置' },
    { name: '采样周期', value: 50, unit: 'ms', min: 10, max: 5000, group: '采集设置' },
    { name: '数据保存天数', value: 90, unit: '天', min: 1, max: 365, group: '采集设置' },
    { name: '报警等级', value: 'medium', unit: '', min: 0, max: 0, group: '报警设置' },
    { name: '日志级别', value: 'info', unit: '', min: 0, max: 0, group: '系统设置' },
    { name: '设备详细信息', value: 'HMI-9000高性能工业触摸屏，搭载四核处理器，12寸高清显示屏，支持多协议通信。', unit: '', min: 0, max: 0, group: '系统信息' },
  ],
  'TP-500': [
    { name: '通信波特率', value: 9600, unit: 'bps', min: 1200, max: 115200, group: '通信设置' },
    { name: '触摸灵敏度', value: 5, unit: '级', min: 1, max: 10, group: '显示设置' },
    { name: '屏幕亮度', value: 70, unit: '%', min: 0, max: 100, group: '显示设置' },
    { name: '自动校准', value: 1, unit: '', min: 0, max: 1, group: '显示设置' },
    { name: '采样周期', value: 200, unit: 'ms', min: 50, max: 5000, group: '采集设置' },
    { name: '报警阈值上限', value: 100, unit: '', min: 0, max: 9999, group: '报警设置' },
    { name: '报警阈值下限', value: 0, unit: '', min: -9999, max: 9999, group: '报警设置' },
    { name: '报警延迟', value: 500, unit: 'ms', min: 0, max: 10000, group: '报警设置' },
    { name: '设备介绍', value: 'TP-500便携式触摸终端，7寸显示屏，支持WiFi和蓝牙，适用于移动巡检场景。', unit: '', min: 0, max: 0, group: '系统信息' },
  ],
}

router.get('/compare', (req: Request, res: Response) => {
  try {
    const { deviceIds } = req.query

    if (!deviceIds || !Array.isArray(deviceIds) || deviceIds.length < 2) {
      return res.status(400).json({ success: false, error: '请至少选择2台设备进行对比' })
    }

    const db = getDb()
    const devices = db.prepare('SELECT * FROM devices WHERE id IN (' + deviceIds.map(() => '?').join(',') + ')').all(...deviceIds)

    if (devices.length < 2) {
      return res.status(400).json({ success: false, error: '选择的设备不存在或数量不足' })
    }

    const deviceParams: Record<string, any> = {}
    const allParamNames = new Set<string>()

    devices.forEach((device: any) => {
      const baseParams = deviceParameters[device.type] || deviceParameters['HMI-7000']
      const params = baseParams.map((p, i) => ({
        ...p,
        id: `param_${i}`,
        value: Math.random() > 0.8 ? (typeof p.value === 'number' ? p.value + Math.floor(Math.random() * 20 - 10) : p.value + '_modified') : p.value
      }))
      deviceParams[device.id] = {
        device,
        params: params
      }
      params.forEach((p: any) => allParamNames.add(p.name))
    })

    const comparison = Array.from(allParamNames).map(paramName => {
      const values: Record<string, any> = {}
      let hasDifference = false
      let firstValue: any = null

      Object.entries(deviceParams).forEach(([deviceId, data]: [string, any]) => {
        const param = data.params.find((p: any) => p.name === paramName)
        if (param) {
          values[deviceId] = param
          if (firstValue === null) {
            firstValue = param.value
          } else if (String(param.value) !== String(firstValue)) {
            hasDifference = true
          }
        } else {
          values[deviceId] = null
          hasDifference = true
        }
      })

      return {
        name: paramName,
        group: Object.values(deviceParams)[0]?.params.find((p: any) => p.name === paramName)?.group || '其他',
        hasDifference,
        values
      }
    })

    const groups = [...new Set(comparison.map(c => c.group))]

    const groupedComparison = groups.map(group => ({
      group,
      params: comparison.filter(c => c.group === group)
    }))

    res.json({
      success: true,
      data: {
        devices,
        comparison: groupedComparison,
        summary: {
          totalParams: allParamNames.size,
          differentParams: comparison.filter(c => c.hasDifference).length,
          sameParams: comparison.filter(c => !c.hasDifference).length
        }
      }
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '参数对比失败' })
  }
})

export default router
