import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express'
import cors from 'cors'
import path from 'path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import { initDb } from './database.js'
import deviceRoutes, { groupRouter } from './routes/devices.js'
import programRoutes from './routes/program.js'
import parameterRoutes from './routes/parameters.js'
import previewRoutes from './routes/preview.js'
import logRoutes, { faultRouter } from './routes/logs.js'
import settingsRoutes from './routes/settings.js'
import upgradeTaskRoutes from './routes/upgradeTasks.js'
import ledgerRoutes from './routes/ledger.js'
import compareRoutes from './routes/compare.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config()

initDb()

const app: express.Application = express()

app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

app.use('/api/devices', deviceRoutes)
app.use('/api/device-groups', groupRouter)
app.use('/api/program', programRoutes)
app.use('/api/parameters', parameterRoutes)
app.use('/api/preview', previewRoutes)
app.use('/api/logs', logRoutes)
app.use('/api/faults', faultRouter)
app.use('/api/settings', settingsRoutes)
app.use('/api/upgrade-tasks', upgradeTaskRoutes)
app.use('/api/ledger', ledgerRoutes)
app.use('/api/compare', compareRoutes)

app.use(
  '/api/health',
  (req: Request, res: Response, next: NextFunction): void => {
    res.status(200).json({
      success: true,
      message: 'ok',
    })
  },
)

app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  res.status(500).json({
    success: false,
    error: 'Server internal error',
  })
})

app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'API not found',
  })
})

export default app
