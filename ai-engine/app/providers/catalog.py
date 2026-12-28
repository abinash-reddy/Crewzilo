"""Live provider catalogue.

Model lists come from each provider's own models endpoint (free; nothing is
generated), so every id and every metadata field shown is what the provider
reports. Fields a provider does not report stay null. Endpoints are fixed.

`LAST_CALLS` remembers the outcome of the most recent real generation per
provider made with a *server-managed* key, so the status page can say e.g.
"key valid, but the account has no credits" without spending anything.
"""

import asyncio
import hashlib
import time
from datetime import datetime, timezone
from typing import Any

import httpx

from app.providers.base import ProviderError, status_error, transport_error
from app.providers.registry import LABELS, PROVIDERS

CACHE_TTL_S = 600
_cache: dict[str, tuple[float, dict[str, Any]]] = {}
LAST_CALLS: dict[str, dict[str, Any]] = {}


def record_call(provider: str, model: str, status: str, error_code: str | None) -> None:
    LAST_CALLS[provider] = {"status": status, "model": model, "errorCode": error_code,
                            "at": datetime.now(timezone.utc).isoformat()}


def _request(provider: str, key: str) -> tuple[str, dict[str, str]]:
    if provider == "openai":
        return "https://api.openai.com/v1/models", {"Authorization": f"Bearer {key}"}
    if provider == "anthropic":
        return "https://api.anthropic.com/v1/models?limit=1000", {"x-api-key": key, "anthropic-version": "2023-06-01"}
    if provider == "gemini":
        return "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", {"x-goog-api-key": key}
    if provider == "nvidia":
        return "https://integrate.api.nvidia.com/v1/models", {"Authorization": f"Bearer {key}"}
    if provider == "groq":
        return "https://api.groq.com/openai/v1/models", {"Authorization": f"Bearer {key}"}
    if provider == "openrouter":
        return "https://openrouter.ai/api/v1/models", {"Authorization": f"Bearer {key}"}
    raise ProviderError("UNSUPPORTED_PROVIDER", "Unknown provider")


def _normalise(provider: str, data: dict[str, Any]) -> list[dict[str, Any]]:
    models: list[dict[str, Any]] = []
    if provider == "gemini":
        for m in data.get("models") or []:
            methods = m.get("supportedGenerationMethods") or []
            models.append({
                "id": str(m.get("name", "")).removeprefix("models/"),
                "displayName": m.get("displayName"),
                "contextWindow": m.get("inputTokenLimit"),
                "maxOutputTokens": m.get("outputTokenLimit"),
                "textGeneration": "generateContent" in methods,
                "streaming": "streamGenerateContent" in methods or None,
            })
    else:
        for m in data.get("data") or []:
            models.append({
                "id": m.get("id"),
                "displayName": m.get("display_name"),
                "contextWindow": m.get("max_input_tokens"),
                "maxOutputTokens": m.get("max_tokens"),
                "textGeneration": None,
                "streaming": None,
            })
    return [m for m in models if m["id"]]


async def list_models(provider: str, key: str, transport: httpx.AsyncBaseTransport | None = None) -> dict[str, Any]:
    url, headers = _request(provider, key)
    try:
        async with httpx.AsyncClient(timeout=15, transport=transport) as client:
            res = await client.get(url, headers=headers)
    except Exception as exc:  # noqa: BLE001
        err = transport_error(LABELS[provider], exc)
        return {"keyStatus": "unreachable", "keyError": err.code, "models": []}
    if res.status_code >= 400:
        err = status_error(LABELS[provider], res.status_code, res.content, res.headers)
        status = "invalid" if err.code == "PROVIDER_AUTHENTICATION_FAILED" else "error"
        return {"keyStatus": status, "keyError": err.code, "models": []}
    try:
        return {"keyStatus": "valid", "keyError": None, "models": _normalise(provider, res.json())}
    except ValueError:
        return {"keyStatus": "error", "keyError": "PROVIDER_REQUEST_FAILED", "models": []}


async def server_catalog(keys: dict[str, str], refresh: bool = False) -> dict[str, Any]:
    async def one(provider: str) -> tuple[str, dict[str, Any]]:
        key = keys.get(provider) or ""
        entry: dict[str, Any] = {"label": LABELS[provider], "configured": bool(key), "lastCall": LAST_CALLS.get(provider)}
        if not key:
            entry.update({"keyStatus": "not_configured", "keyError": None, "models": [], "checkedAt": None})
            return provider, entry
        cache_key = provider + ":" + hashlib.sha256(key.encode()).hexdigest()
        cached = _cache.get(cache_key)
        if refresh or not cached or time.monotonic() - cached[0] > CACHE_TTL_S:
            listed = await list_models(provider, key)
            listed["checkedAt"] = datetime.now(timezone.utc).isoformat()
            _cache[cache_key] = (time.monotonic(), listed)
            cached = _cache[cache_key]
        entry.update(cached[1])
        return provider, entry

    # Providers are listed concurrently so one slow provider does not delay the rest.
    return dict(await asyncio.gather(*(one(p) for p in PROVIDERS)))
