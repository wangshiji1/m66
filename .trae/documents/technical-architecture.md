## 1. 架构设计

```mermaid
graph TB
    subgraph "前端层 Frontend"
        A["React 18 + TypeScript"]
        B["Tailwind CSS"]
        C["Zustand 状态管理"]
        D["React Router"]
    end

    subgraph "后端层 Backend"
        E["Express.js + TypeScript"]
        F["设备通信服务"]
        G["串口通信模块"]
        H["以太网通信模块"]
        I["文件管理服务"]
    end

    subgraph "数据层 Data"
        J["SQLite 本地数据库"]
        K["文件系统（固件/日志/截图）"]
    end

    subgraph "外部设备 External"
        L["工业触摸屏终端 A"]
        M["工业触摸屏终端 B"]
        N["工业触摸屏终端 N"]
    end

    A --> E
    F --> G
    F --> H
    G --> L
    G --> M
    H --> L
    H --> M
    H --> N
    E --> J
    E --> K
    I --> K
```

## 2. 技术说明

- **前端**：React 18 + TailwindCSS 3 + Vite + TypeScript
- **初始化工具**：vite-init
- **后端**：Express 4 + TypeScript（ESM 模式）
- **状态管理**：Zustand
- **数据库**：SQLite（better-sqlite3），存储设备信息、操作记录、参数模板等
- **串口通信**：serialport（Node.js 串口库）
- **以太网通信**：Node.js net 模块 + 自定义工业协议
- **图表**：recharts（轻量级 React 图表库）
- **文件导出**：xlsx（Excel 导出）、csv-stringify（CSV 导出）
- **图标**：lucide-react

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| / | 设备总览页——网络拓扑、状态面板、最近操作 |
| /devices | 设备管理页——设备发现、连接管理、分组、批量操作 |
| /program | 程序运维页——程序上传、版本升级、固件管理 |
| /parameters | 参数配置页——参数读写、参数模板 |
| /preview | 远程预览页——运行画面实时预览、截图 |
| /logs | 日志诊断页——运行日志、故障记录、告警统计 |

## 4. API 定义

### 4.1 设备管理 API

```typescript
interface Device {
  id: string
  name: string
  type: string
  connectionType: "ethernet" | "serial"
  ipAddress?: string
  port?: number
  serialPort?: string
  baudRate?: number
  dataBits?: number
  parity?: string
  stopBits?: number
  status: "online" | "offline" | "warning"
  group?: string
  firmwareVersion?: string
  lastSeen: string
}

// GET /api/devices - 获取设备列表
// POST /api/devices/scan - 扫描局域网设备
// POST /api/devices - 添加设备
// PUT /api/devices/:id - 更新设备信息
// DELETE /api/devices/:id - 删除设备
// POST /api/devices/:id/connect - 连接设备
// POST /api/devices/:id/disconnect - 断开设备
// GET /api/devices/:id/status - 获取设备状态
// POST /api/devices/batch - 批量操作
```

### 4.2 程序运维 API

```typescript
interface ProgramFile {
  id: string
  name: string
  version: string
  size: number
  uploadTime: string
  deviceId: string
  status: "uploading" | "uploaded" | "failed"
}

// POST /api/program/upload - 上传程序到设备
// GET /api/program/versions/:deviceId - 获取设备版本信息
// POST /api/program/upgrade - 执行版本升级
// POST /api/program/rollback - 版本回滚
// GET /api/program/firmware-list - 获取固件列表
```

### 4.3 参数配置 API

```typescript
interface Parameter {
  id: string
  name: string
  value: string | number
  unit: string
  min: number
  max: number
  group: string
}

interface ParameterTemplate {
  id: string
  name: string
  description: string
  parameters: Parameter[]
  createdAt: string
}

// GET /api/parameters/:deviceId - 读取设备参数
// PUT /api/parameters/:deviceId - 写入设备参数
// GET /api/parameters/templates - 获取参数模板列表
// POST /api/parameters/templates - 创建参数模板
// POST /api/parameters/templates/:id/apply/:deviceId - 应用模板到设备
```

### 4.4 远程预览 API

```typescript
interface ScreenCapture {
  id: string
  deviceId: string
  imageData: string
  timestamp: string
}

// GET /api/preview/:deviceId - 获取设备当前画面
// POST /api/preview/:deviceId/capture - 截图保存
// GET /api/preview/captures - 获取截图列表
// DELETE /api/preview/captures/:id - 删除截图
```

### 4.5 日志诊断 API

```typescript
interface LogEntry {
  id: string
  deviceId: string
  level: "info" | "warn" | "error" | "debug"
  message: string
  timestamp: string
}

interface FaultRecord {
  id: string
  deviceId: string
  faultCode: string
  description: string
  level: "minor" | "major" | "critical"
  timestamp: string
  resolved: boolean
}

// GET /api/logs/:deviceId - 获取设备运行日志
// GET /api/logs/:deviceId/stream - SSE 实时日志流
// GET /api/faults/:deviceId - 获取故障记录
// GET /api/faults/export - 导出故障记录（CSV/Excel）
// GET /api/faults/statistics - 获取告警统计
```

### 4.6 系统设置 API

```typescript
interface SystemSettings {
  scanInterval: number
  autoRefreshInterval: number
  logRetentionDays: number
  connectionTimeout: number
  maxRetryAttempts: number
}

// GET /api/settings - 获取系统设置
// PUT /api/settings - 更新系统设置
```

## 5. 服务端架构图

```mermaid
graph TB
    subgraph "Controller 层"
        A["DeviceController"]
        B["ProgramController"]
        C["ParameterController"]
        D["PreviewController"]
        E["LogController"]
        F["SettingsController"]
    end

    subgraph "Service 层"
        G["DeviceService"]
        H["ProgramService"]
        I["ParameterService"]
        J["PreviewService"]
        K["LogService"]
    end

    subgraph "Communication 层"
        L["EthernetClient"]
        M["SerialClient"]
        N["ProtocolParser"]
    end

    subgraph "Repository 层"
        O["DeviceRepository"]
        P["LogRepository"]
        Q["TemplateRepository"]
        R["FileRepository"]
    end

    subgraph "数据层"
        S["SQLite Database"]
        T["文件系统"]
    end

    A --> G
    B --> H
    C --> I
    D --> J
    E --> K
    F --> G

    G --> L
    G --> M
    H --> L
    H --> M
    I --> L
    I --> M
    J --> L
    J --> M
    K --> L
    K --> M

    L --> N
    M --> N

    G --> O
    H --> R
    I --> Q
    K --> P
    J --> R

    O --> S
    P --> S
    Q --> S
    R --> T
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    "Device" {
        string id PK
        string name
        string type
        string connectionType
        string ipAddress
        int port
        string serialPort
        int baudRate
        int dataBits
        string parity
        int stopBits
        string status
        string groupId FK
        string firmwareVersion
        string lastSeen
    }

    "DeviceGroup" {
        string id PK
        string name
        string description
        string createdAt
    }

    "ParameterTemplate" {
        string id PK
        string name
        string description
        string deviceType
        string parameters "JSON"
        string createdAt
        string updatedAt
    }

    "FaultRecord" {
        string id PK
        string deviceId FK
        string faultCode
        string description
        string level
        string timestamp
        boolean resolved
    }

    "OperationLog" {
        string id PK
        string deviceId FK
        string operationType
        string operator
        string result
        string detail
        string timestamp
    }

    "ScreenCapture" {
        string id PK
        string deviceId FK
        string filePath
        string timestamp
    }

    "FirmwareFile" {
        string id PK
        string name
        string version
        string filePath
        int fileSize
        string deviceType
        string uploadedAt
    }

    "DeviceGroup" ||--o{ "Device" : "contains"
    "Device" ||--o{ "FaultRecord" : "has"
    "Device" ||--o{ "OperationLog" : "has"
    "Device" ||--o{ "ScreenCapture" : "has"
```

### 6.2 数据定义语言

```sql
CREATE TABLE device_groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE devices (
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
    status TEXT NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'warning')),
    group_id TEXT,
    firmware_version TEXT,
    last_seen TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (group_id) REFERENCES device_groups(id)
);

CREATE TABLE parameter_templates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    device_type TEXT,
    parameters TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE fault_records (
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

CREATE TABLE operation_logs (
    id TEXT PRIMARY KEY,
    device_id TEXT NOT NULL,
    operation_type TEXT NOT NULL,
    operator TEXT,
    result TEXT,
    detail TEXT,
    timestamp TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (device_id) REFERENCES devices(id)
);

CREATE TABLE screen_captures (
    id TEXT PRIMARY KEY,
    device_id TEXT NOT NULL,
    file_path TEXT NOT NULL,
    timestamp TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (device_id) REFERENCES devices(id)
);

CREATE TABLE firmware_files (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    version TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_size INTEGER,
    device_type TEXT,
    uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE system_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_devices_status ON devices(status);
CREATE INDEX idx_devices_group ON devices(group_id);
CREATE INDEX idx_fault_records_device ON fault_records(device_id);
CREATE INDEX idx_fault_records_level ON fault_records(level);
CREATE INDEX idx_fault_records_timestamp ON fault_records(timestamp);
CREATE INDEX idx_operation_logs_device ON operation_logs(device_id);
CREATE INDEX idx_operation_logs_timestamp ON operation_logs(timestamp);
CREATE INDEX idx_screen_captures_device ON screen_captures(device_id);
CREATE INDEX idx_firmware_files_type ON firmware_files(device_type);
```
