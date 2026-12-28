import { Redis } from 'ioredis'
import { env } from '../../config/env.js'
import { logger } from '../../config/logger.js'

/**
 * Live model output (Step 7). Best effort: PostgreSQL still holds the final
 * output, so a lost delta never loses data.
 *
 *   <key>:stream:<id>       PUB/SUB channel: {"i": n, "e": event}
 *   <key>:stream:<id>:buf   LIST of the same events (replay for late joiners), 1 h TTL
 *
 * The worker RPUSHes each event and publishes it with its list index. A reader
 * subscribes first, then reads the list (N items) and forwards only live
 * messages with index >= N. RPUSH and LRANGE are atomic, so every event is
 * delivered exactly once, whenever the reader connects.
 */

export interface StreamEvent {
  type: 'delta' | 'model_call'
  [key: string]: unknown
}

const BUFFER_TTL_S = 3_600
const BUFFER_MAX = 20_000

export const streamChannel = (id: string) => `${env.EXECUTION_QUEUE_KEY}:stream:${id}`
const bufferKey = (id: string) => `${streamChannel(id)}:buf`

let publisher: Redis | null = null
let subscriber: Redis | null = null
const listeners = new Map<string, Set<(index: number, event: StreamEvent) => void>>()

function failFast(name: string): Redis {
  const client = new Redis(env.REDIS_URL, {
    connectionName: name,
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: 2_000,
    retryStrategy: (times) => (times > 3 ? null : times * 200),
  })
  client.on('error', (err) => logger.debug({ err: err.message, name }, 'Stream Redis notice'))
  return client
}

async function ready(client: Redis): Promise<Redis> {
  if (client.status === 'wait' || client.status === 'end') await client.connect()
  return client
}

/** Worker side. Never throws: streaming must not affect the run. */
export async function publishStreamEvent(executionId: string, event: StreamEvent): Promise<void> {
  try {
    publisher ??= failFast('af-exec-stream-pub')
    const client = await ready(publisher)
    const key = bufferKey(executionId)
    const length = await client.rpush(key, JSON.stringify(event))
    if (length === 1) await client.expire(key, BUFFER_TTL_S)
    if (length > BUFFER_MAX) return // replay buffer full; final output is still stored in PostgreSQL
    await client.publish(streamChannel(executionId), JSON.stringify({ i: length - 1, e: event }))
  } catch (err) {
    logger.debug({ executionId, err: (err as Error).message }, 'Stream event not published')
  }
}

async function getSubscriber(): Promise<Redis> {
  if (!subscriber) {
    subscriber = new Redis(env.REDIS_URL, {
      connectionName: 'af-exec-stream-sub',
      lazyConnect: true,
      maxRetriesPerRequest: null,
      retryStrategy: (times) => Math.min(times * 250, 5_000),
    })
    subscriber.on('error', (err) => logger.debug({ err: err.message }, 'Stream subscriber notice'))
    subscriber.on('message', (channel: string, raw: string) => {
      const set = listeners.get(channel)
      if (!set) return
      try {
        const msg = JSON.parse(raw) as { i: number; e: StreamEvent }
        for (const fn of set) fn(msg.i, msg.e)
      } catch {
        /* ignore malformed */
      }
    })
  }
  return ready(subscriber)
}

/**
 * API side: replays buffered events, then forwards live ones, each exactly
 * once and in order. Returns an unsubscribe function. Throws when Redis is
 * unreachable (the caller then streams from PostgreSQL only).
 */
export async function subscribeStream(
  executionId: string,
  onEvent: (event: StreamEvent) => void
): Promise<() => void> {
  const channel = streamChannel(executionId)
  const sub = await getSubscriber()
  let replayed = -1 // events with index < replayed came from the buffer
  const early: [number, StreamEvent][] = []
  const listener = (index: number, event: StreamEvent) => {
    if (replayed < 0) early.push([index, event])
    else if (index >= replayed) onEvent(event)
  }
  let set = listeners.get(channel)
  if (!set) {
    set = new Set()
    listeners.set(channel, set)
    await sub.subscribe(channel)
  }
  set.add(listener)

  const unsubscribe = () => {
    const current = listeners.get(channel)
    if (!current) return
    current.delete(listener)
    if (current.size === 0) {
      listeners.delete(channel)
      void sub.unsubscribe(channel).catch(() => undefined)
    }
  }

  try {
    publisher ??= failFast('af-exec-stream-pub')
    const buffered = await (await ready(publisher)).lrange(bufferKey(executionId), 0, -1)
    for (const raw of buffered) {
      try {
        onEvent(JSON.parse(raw) as StreamEvent)
      } catch {
        /* ignore malformed */
      }
    }
    replayed = buffered.length
    for (const [index, event] of early) if (index >= replayed) onEvent(event)
  } catch (err) {
    unsubscribe()
    throw err
  }
  return unsubscribe
}

export async function closeStream(): Promise<void> {
  listeners.clear()
  for (const client of [publisher, subscriber]) {
    if (client) await client.quit().catch(() => client.disconnect())
  }
  publisher = null
  subscriber = null
}
