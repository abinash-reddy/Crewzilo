import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { env } from '../../config/env.js'

/**
 * Artifact storage abstraction. Only the LOCAL DEVELOPMENT adapter exists:
 * files live under ARTIFACT_STORAGE_DIR, addressed by an opaque reference
 * (`<uuid>.<ext>`) that never contains user input. This is not production
 * object storage; a production adapter (S3/GCS with signed URLs) would
 * implement the same interface.
 */
export interface ArtifactStorage {
  readonly kind: string
  put(content: Buffer, ext: string): Promise<string>
  get(ref: string): Promise<Buffer>
  delete(ref: string): Promise<void>
}

/** Text-only allowlist: nothing executable is ever stored or served. */
export const ALLOWED_ARTIFACT_TYPES: Record<string, string> = {
  'text/plain': 'txt',
  'text/markdown': 'md',
  'application/json': 'json',
  'text/csv': 'csv',
}

const REF_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(txt|md|json|csv)$/

export class InvalidArtifactRef extends Error {}

export class LocalArtifactStorage implements ArtifactStorage {
  public readonly kind = 'local-dev'
  private readonly root: string

  constructor(root = env.ARTIFACT_STORAGE_DIR) {
    this.root = path.resolve(root)
  }

  /** Resolves a reference strictly inside the root (path traversal guard). */
  private resolve(ref: string): string {
    if (!REF_PATTERN.test(ref)) throw new InvalidArtifactRef('Invalid artifact reference')
    const full = path.resolve(this.root, ref)
    if (path.dirname(full) !== this.root) throw new InvalidArtifactRef('Invalid artifact reference')
    return full
  }

  public async put(content: Buffer, ext: string): Promise<string> {
    if (!Object.values(ALLOWED_ARTIFACT_TYPES).includes(ext)) throw new InvalidArtifactRef('Unsupported artifact type')
    await fs.mkdir(this.root, { recursive: true })
    const ref = `${crypto.randomUUID()}.${ext}`
    await fs.writeFile(this.resolve(ref), content, { flag: 'wx', mode: 0o600 })
    return ref
  }

  public async get(ref: string): Promise<Buffer> {
    return fs.readFile(this.resolve(ref))
  }

  public async delete(ref: string): Promise<void> {
    await fs.rm(this.resolve(ref), { force: true })
  }
}

export const artifactStorage: ArtifactStorage = new LocalArtifactStorage()

/** Safe display filename: base name only, conservative charset, extension matching the type. */
export function safeFilename(name: string, mimeType: string): string {
  const ext = ALLOWED_ARTIFACT_TYPES[mimeType] ?? 'txt'
  const base = path
    .basename(String(name))
    .replace(/\.[^.]*$/, '')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
  return `${base || 'artifact'}.${ext}`
}
