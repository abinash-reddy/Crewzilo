"""Opt-in REAL provider smoke test (spends a few tokens). Not part of pytest.

    .venv/Scripts/python -m scripts.smoke_providers            # runs the checks
    .venv/Scripts/python -m scripts.smoke_providers --fallback # also: anthropic -> gemini fallback run

Talks to a running engine at ENGINE_URL (default http://localhost:8000) with
ENGINE_INTERNAL_TOKEN from the environment or ai-engine/.env. Prints provider
status and outcomes only; never prints keys or full responses.
"""

import json
import os
import sys
import uuid

import httpx

from app.config import get_settings

URL = os.environ.get("ENGINE_URL", "http://localhost:8000")
TOKEN = get_settings().engine_internal_token
HEADERS = {"X-Engine-Token": TOKEN, "Content-Type": "application/json"}


def run(provider: str, model: str, fallback: tuple[str, str] | None, message: str) -> dict:
    payload = {
        "executionId": str(uuid.uuid4()),
        "executionType": "agent_chat",
        "agent": {"id": str(uuid.uuid4()), "name": "Smoke test"},
        "version": {"id": str(uuid.uuid4()), "versionNumber": "1.0.0", "systemPrompt": "Answer in one short sentence.",
                    "modelConfig": {"modelProvider": provider, "modelVariant": model, "maxTokens": 256}},
        "tools": [],
        "input": {"message": message},
        "limits": {"timeoutMs": 60000, "maxSteps": 6, "maxToolCalls": 0, "maxOutputChars": 2000},
        "routing": {"provider": provider, "model": model, "stream": True,
                    "fallback": {"provider": fallback[0], "model": fallback[1]} if fallback else None},
    }
    out: dict = {"deltas": 0, "calls": [], "logs": []}
    with httpx.stream("POST", f"{URL}/internal/v1/executions", headers=HEADERS, json=payload, timeout=120) as res:
        res.raise_for_status()
        for line in res.iter_lines():
            if not line:
                continue
            ev = json.loads(line)
            if ev["type"] == "delta":
                out["deltas"] += 1
            elif ev["type"] == "model_call":
                c = ev["call"]
                out["calls"].append({k: c.get(k) for k in ("provider", "model", "status", "errorCode", "inputTokens", "outputTokens", "fallbackReason")})
            elif ev["type"] == "log" and ev.get("event") in ("provider_fallback", "provider_retry", "provider_fallback_failed"):
                out["logs"].append(ev["event"])
            elif ev["type"] in ("result", "error"):
                out["final"] = ev["type"]
                out["text_chars"] = len(ev.get("output", {}).get("text", "")) if ev["type"] == "result" else 0
                out["error"] = ev.get("error", {}).get("code") if ev["type"] == "error" else None
                out["errorMessage"] = ev.get("error", {}).get("message") if ev["type"] == "error" else None
                out["provider"] = ev.get("provider")
    return out


def main() -> int:
    cat = httpx.get(f"{URL}/internal/v1/catalog?refresh=true", headers=HEADERS, timeout=90).json()
    print("mode:", cat["providerMode"])
    for name, p in cat["providers"].items():
        print(f"  {name:9} key={p['keyStatus']:14} models={len(p['models'])}")
    cases = [("gemini", "gemini-2.5-flash", None), ("nvidia", "nvidia/nemotron-3.5-lightning-30b-a3b", None)]
    if "--fallback" in sys.argv:
        cases += [("anthropic", "claude-haiku-5-5", ("gemini", "gemini-2.5-flash")),
                  ("openai", "gpt-4o-mini", ("gemini", "gemini-2.5-flash"))]
    ok = True
    for provider, model, fb in cases:
        r = run(provider, model, fb, "Name one primary colour.")
        ok &= r.get("final") == "result"
        print(json.dumps({"requested": f"{provider}/{model}", **r}, default=str))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
