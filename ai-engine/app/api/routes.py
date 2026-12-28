from fastapi import APIRouter

from app.config import get_settings

router = APIRouter()


@router.get("/health")
async def health_check() -> dict[str, str]:
    """Liveness check for the isolated AI execution service."""
    return {"status": "ok", "service": "agentforge-ai-engine", "version": "0.2.0"}


@router.get("/api/v1/engine/status")
async def engine_status() -> dict[str, object]:
    """Public, non-sensitive status. Capabilities need the internal token."""
    s = get_settings()
    return {
        "service": "agentforge-ai-engine",
        "status": "ready" if s.token_configured else "not-configured",
        "executionEnabled": s.token_configured,
        "executionTypes": ["agent_chat"],
        "providerMode": s.engine_provider_mode,
    }
