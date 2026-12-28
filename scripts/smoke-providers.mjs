#!/usr/bin/env node
/**
 * Phase 3 provider smoke script.
 * Calls the AI engine directly (or reports missing keys cleanly without fabricating).
 */
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const py = path.join(process.cwd(), 'ai-engine', '.venv', 'Scripts', 'python.exe')
const script = `
import asyncio, os
from app.config import get_settings
from app.providers.base import ChatMessage
from app.providers.registry import get_provider, server_key

async def main():
    s = get_settings()
    targets = [
        ("gemini", "gemini-2.5-flash"),
        ("groq", "llama-3.1-8b-instant"),
        ("openrouter", "meta-llama/llama-3.3-70b-instruct:free"),
    ]
    for prov, model in targets:
        key = server_key(prov, s)
        if not key:
            print(f"[SKIP] {prov} ({model}): no API key configured in ai-engine/.env")
            continue
        try:
            adapter = get_provider(prov, s)
            res = await adapter.complete(
                model=model,
                system="Reply in 5 words or fewer.",
                messages=[ChatMessage("user", "Say hello from AgentForge.")],
                tools=[],
                temperature=0.2,
                max_tokens=32,
            )
            print(f"[PASS] {prov} ({model}): text={res.text!r} tokens={res.usage.total_tokens} ms={res.duration_ms}")
        except Exception as exc:
            print(f"[FAIL] {prov} ({model}): {type(exc).__name__}: {exc}")

asyncio.run(main())
`

const res = spawnSync(py, ['-c', script], {
  cwd: path.join(process.cwd(), 'ai-engine'),
  stdio: 'inherit',
})
process.exit(res.status ?? 1)
