import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { dbPool, withTransaction } from '../config/database.js'
import { env } from '../config/env.js'
import { logger } from '../config/logger.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const SEED_FILE = path.resolve(
  __dirname,
  '../../../infrastructure/database/seeds/dev_seed.sql'
)

async function runSeed(): Promise<void> {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to run development seed script in production environment.')
  }

  const sql = await fs.readFile(SEED_FILE, 'utf8')
  await withTransaction(async (client) => {
    await client.query(sql)
  })

  logger.info('Development seed data applied successfully')
  await dbPool.end()
}

runSeed().catch(async (err) => {
  logger.error({ err }, 'Development seed failed')
  await dbPool.end().catch(() => undefined)
  process.exit(1)
})
