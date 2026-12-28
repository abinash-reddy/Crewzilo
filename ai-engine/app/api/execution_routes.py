"""Internal execution API (backend worker -> engine only).

POST /internal/v1/executions streams NDJSON events for one execution.
Authorization decisions are made by the backend before a job is queued; the
engine only executes the validated payload it is given and never reads the
database or user tokens.
"""

import asyncio
import json
from typing import Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import ValidationError

from app.config import get_settings
from app.providers.catalog import list_models, server_catalog
from app.providers.registry import PROVIDERS, server_key
from app.execution.runner import ExecutionRun
from app.execution.schemas import SUPPORTED_EXECUTION_TYPES, ExecutionRequest
from app.security import require_internal_token
from app.tools.registry import REGISTRY, tools_needing_setup

router = APIRouter(prefix="/internal/v1", dependencies=[Depends(require_internal_token)])

RUNNING: dict[str, ExecutionRun] = {}
_slots: asyncio.Semaphore | None = None


def _semaphore() -> asyncio.Semaphore:
    global _slots
    if _slots is None:
        _slots = asyncio.Semaphore(get_settings().engine_max_concurrent)
    return _slots


def _error(status: int, code: str, message: str, details: Any = None) -> JSONResponse:
    body: dict[str, Any] = {"error": {"code": code, "message": message}}
    if details is not None:
        body["error"]["details"] = details
    return JSONResponse(status_code=status, content=body)


@router.get("/capabilities")
async def capabilities() -> dict[str, Any]:
    s = get_settings()
    return {
        "executionTypes": list(SUPPORTED_EXECUTION_TYPES),
        "tools": sorted(REGISTRY),
        "toolsNeedingSetup": tools_needing_setup(),
        "providerMode": s.engine_provider_mode,
        "mockAllowed": s.mock_allowed,
        "providers": {
            "openai": bool(s.openai_api_key),
            "anthropic": bool(s.anthropic_api_key),
            "gemini": bool(s.gemini_api_key),
            "nvidia": bool(s.nvidia_api_key),
            "groq": bool(s.groq_api_key),
            "openrouter": bool(s.openrouter_api_key),
        },
        "limits": {
            "maxTimeoutMs": s.engine_max_timeout_ms,
            "maxSteps": s.engine_max_steps,
            "maxToolCalls": s.engine_max_tool_calls,
            "maxOutputChars": s.engine_max_output_chars,
            "maxConcurrent": s.engine_max_concurrent,
        },
    }


@router.get("/catalog")
async def catalog(refresh: bool = False) -> dict[str, Any]:
    """Server-managed provider status and live model lists. No secrets."""
    s = get_settings()
    providers = await server_catalog({p: server_key(p, s) for p in PROVIDERS}, refresh=refresh)
    return {"providerMode": s.engine_provider_mode, "providers": providers}


@router.post("/credentials/validate")
async def validate_credential(request: Request) -> Any:
    """Checks a user-managed key by listing the provider's models (nothing is
    generated or billed). The key is never echoed, logged or stored here."""
    try:
        data = json.loads(await request.body())
    except ValueError:
        return _error(400, "INVALID_PAYLOAD", "Body must be JSON")
    provider = data.get("provider") if isinstance(data, dict) else None
    key = data.get("apiKey") if isinstance(data, dict) else None
    if provider not in PROVIDERS or not isinstance(key, str) or not 8 <= len(key) <= 512:
        return _error(422, "INVALID_PAYLOAD", "provider must be supported and apiKey 8-512 characters")
    result = await list_models(provider, key)
    return {"provider": provider, "valid": result["keyStatus"] == "valid", "keyStatus": result["keyStatus"],
            "errorCode": result["keyError"], "modelCount": len(result["models"])}


@router.post("/executions")
async def start_execution(request: Request) -> Any:
    settings = get_settings()
    raw = await request.body()
    if len(raw) > settings.engine_max_request_bytes:
        return _error(413, "PAYLOAD_TOO_LARGE", f"Payload exceeds {settings.engine_max_request_bytes} bytes")
    try:
        data = json.loads(raw)
    except ValueError:
        return _error(400, "INVALID_PAYLOAD", "Body must be JSON")
    if not isinstance(data, dict):
        return _error(400, "INVALID_PAYLOAD", "Body must be a JSON object")
    if data.get("executionType") not in SUPPORTED_EXECUTION_TYPES:
        return _error(400, "UNSUPPORTED_EXECUTION_TYPE",
                      f"Supported execution types: {', '.join(SUPPORTED_EXECUTION_TYPES)}")
    try:
        payload = ExecutionRequest.model_validate(data)
    except ValidationError as exc:
        # Locations and messages only: never echo submitted values.
        details = [{"loc": ".".join(str(p) for p in e["loc"]), "msg": e["msg"]} for e in exc.errors()[:20]]
        return _error(422, "INVALID_PAYLOAD", "Execution payload failed validation", details)

    if payload.executionId in RUNNING:
        return _error(409, "EXECUTION_ALREADY_RUNNING", "This execution is already running on the engine")
    slots = _semaphore()
    if slots.locked():
        return _error(503, "ENGINE_BUSY", "The engine is at its concurrency limit")
    await slots.acquire()

    run = ExecutionRun(payload, settings)
    RUNNING[payload.executionId] = run

    async def stream() -> Any:
        try:
            async for event in run.events():
                yield json.dumps(event, ensure_ascii=False) + "\n"
        finally:
            RUNNING.pop(payload.executionId, None)
            slots.release()

    return StreamingResponse(stream(), media_type="application/x-ndjson")


@router.post("/executions/{execution_id}/cancel")
async def cancel_execution(execution_id: str) -> dict[str, Any]:
    run = RUNNING.get(execution_id)
    if run is None:
        return {"executionId": execution_id, "signalled": False}
    run.cancel_event.set()
    return {"executionId": execution_id, "signalled": True}
