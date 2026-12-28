import dotenv from 'dotenv'
import { z } from 'zod'
import { assertSafeDatabaseTarget, assertSafeRedisTarget } from './databaseSafety.js'

dotenv.config()

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  /** Proxies in front of the API. The visitor's address (limits, audit log) is read this many hops back. */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  DATABASE_URL: z
    .string()
    .default('postgresql://agentforge:agentforge_dev@localhost:5432/agentforge_db'),
  // How long a request waits for a database connection before it fails.
  DB_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(500).max(60_000).default(3_000),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  AI_ENGINE_URL: z.string().url().default('http://localhost:8000'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(200),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  JWT_ISSUER: z.string().default('agentforge-dev'),
  JWT_AUDIENCE: z.string().default('agentforge-api'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('agentforge_dev_only_access_secret_change_in_prod'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),

  // --- Step 6: execution runtime -------------------------------------------
  /** Shared secret for backend/worker -> AI engine calls (>= 32 chars). Empty = execution disabled. */
  ENGINE_INTERNAL_TOKEN: z.string().default(''),
  EXECUTION_QUEUE_KEY: z.string().min(1).default('af:exec:queue'),
  EXECUTION_WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(32).default(2),
  EXECUTION_LEASE_MS: z.coerce.number().int().min(5_000).default(30_000),
  EXECUTION_REAPER_INTERVAL_MS: z.coerce.number().int().min(500).default(5_000),
  EXECUTION_REQUEUE_AFTER_MS: z.coerce.number().int().min(1_000).default(15_000),
  EXECUTION_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(3),
  EXECUTION_ENGINE_GRACE_MS: z.coerce.number().int().min(1_000).default(15_000),
  EXEC_MAX_CONCURRENT_PER_USER: z.coerce.number().int().min(1).default(3),
  EXEC_MAX_CONCURRENT_PER_TEAM: z.coerce.number().int().min(1).default(10),
  EXEC_DEFAULT_TIMEOUT_MS: z.coerce.number().int().min(1_000).default(120_000),
  EXEC_MAX_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(600_000).default(120_000),
  EXEC_MAX_INPUT_CHARS: z.coerce.number().int().min(1).max(20_000).default(20_000),
  EXEC_MAX_OUTPUT_CHARS: z.coerce.number().int().min(100).max(1_000_000).default(50_000),
  EXEC_MAX_STEPS: z.coerce.number().int().min(3).max(100).default(40),
  EXEC_MAX_TOOL_CALLS: z.coerce.number().int().min(0).max(50).default(20),
  // Per-user submission rate limit (POST /executions), on top of the concurrency quota.
  EXEC_SUBMIT_RATE_MAX: z.coerce.number().int().min(1).default(30),
  EXEC_SUBMIT_RATE_WINDOW_MS: z.coerce.number().int().min(1_000).default(60_000),
  // Queue health turns "degraded" when due runs wait this long with no worker active.
  EXEC_QUEUE_STALL_MS: z.coerce.number().int().min(1_000).default(60_000),
  EXECUTION_LOG_RETENTION_DAYS: z.coerce.number().int().min(1).default(30),
  /** Local development artifact store. Not production object storage. */
  ARTIFACT_STORAGE_DIR: z.string().default('./var/artifacts'),
  ARTIFACT_MAX_BYTES: z.coerce.number().int().min(1).max(10_485_760).default(1_048_576),
  ARTIFACT_RETENTION_DAYS: z.coerce.number().int().min(1).default(30),

  // --- Step 7: AI providers --------------------------------------------------
  /** 32-byte master key (base64 or 64 hex chars) for user-managed credentials. Empty = storage disabled. */
  AI_CREDENTIAL_ENCRYPTION_KEY: z.string().default(''),
  AI_CREDENTIAL_KEY_VERSION: z.coerce.number().int().min(1).max(32_000).default(1),
  /** Used when an agent version has no model configured (optional). */
  AI_DEFAULT_PROVIDER: z.string().default(''),
  AI_DEFAULT_MODEL: z.string().default(''),
  /**
   * Visible fallback when the requested provider's credential is missing,
   * rejected or out of quota (never on timeouts or bad parameters). Empty = off.
   */
  AI_FALLBACK_PROVIDER: z.string().default(''),
  AI_FALLBACK_MODEL: z.string().default(''),
  /** Used when the first fallback cannot answer either. Best on another provider. Empty = off. */
  AI_SECOND_FALLBACK_PROVIDER: z.string().default(''),
  AI_SECOND_FALLBACK_MODEL: z.string().default(''),
  /** Free runs a visitor without an account gets per day, counted per address. */
  GUEST_RUNS_PER_DAY: z.coerce.number().int().min(0).max(1000).default(10),
  PUBLIC_STATS_MIN_AGENTS: z.coerce.number().int().min(0).default(6),
  PLATFORM_FEE_BPS: z.coerce.number().int().min(0).max(5000).default(2000),
  TESTNET_ADA_INR_RATE: z.coerce.number().positive().default(50),
  RAZORPAY_KEY_ID: z.string().default(''),
  RAZORPAY_KEY_SECRET: z.string().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().default(''),
  CARDANO_NETWORK: z.enum(['preprod', 'preview', 'mainnet']).default('preprod'),
  KOIOS_BASE_URL: z.string().default('https://preprod.koios.rest/api/v1'),
  KOIOS_API_TOKEN: z.string().default(''),
  DEMETER_API_URL: z.string().default(''),
  DEMETER_API_KEY: z.string().default(''),
  PLATFORM_CARDANO_ADDRESS: z.string().default(''),
  /**
   * With a receiving address set, also accept practice payments that move no ADA.
   * Their signed receipts say "simulation" and never count as earnings. Test networks only.
   */
  CARDANO_ALLOW_SIMULATION: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  /** A public demo server may hand out labelled test credits. Never next to a payment gateway or on mainnet. */
  ALLOW_TEST_CREDITS: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  CARDANO_MIN_CONFIRMATIONS: z.coerce.number().int().min(1).default(3),
  /** Ed25519 private key: a PEM, or a 32-byte seed in base64. Empty = a new key on every start. */
  RECEIPT_SIGNING_KEY: z.string().default(''),
  RESEND_API_KEY: z.string().default(''),
  EMAIL_FROM: z.string().default('noreply@agentforge.local'),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors)
  process.exit(1)
}

export const env = {
  ...parsed.data,
  IS_SECURE_COOKIE:
    parsed.data.COOKIE_SECURE ?? parsed.data.NODE_ENV === 'production',
}

// Tests must never reach the development or production database or Redis keyspace.
assertSafeDatabaseTarget(env.DATABASE_URL)
assertSafeRedisTarget(env.REDIS_URL)
