"""Internal authentication and secret redaction."""

import contextvars
import hmac
import re
from typing import Any

from fastapi import Header, HTTPException

from app.config import get_settings

SECRET_KEY = re.compile(
    r"(secret|passw(or)?d|passphrase|api[-_]?key|apikey|access[-_]?key|private[-_]?key|credential|"
    r"auth[-_]?token|access[-_]?token|refresh[-_]?token|bearer|session[-_]?(id|token)|cookie|^token$|^authorization$)",
    re.IGNORECASE,
)
SECRET_VALUES = [
    re.compile(r"\bsk-(proj-|ant-)?[A-Za-z0-9_-]{16,}"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}"),
    re.compile(r"\bxox[abposr]-[A-Za-z0-9-]{10,}"),
    re.compile(r"\bAIza[0-9A-Za-z_-]{30,}"),
    re.compile(r"\bAQ\.[A-Za-z0-9_-]{20,}"),
    re.compile(r"\bnvapi-[A-Za-z0-9_-]{20,}"),
    re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)"),
    re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}"),
    re.compile(r"(?i)\bbearer\s+[A-Za-z0-9._~+/-]{12,}=*"),
]
REDACTED = "[REDACTED]"

# User-managed provider keys of the execution running in this task context.
_RUN_SECRETS: contextvars.ContextVar[tuple[str, ...]] = contextvars.ContextVar("run_secrets", default=())


def set_run_secrets(values: list[str]) -> None:
    _RUN_SECRETS.set(tuple(v for v in values if v and len(v) >= 8))


def redact_text(text: str) -> str:
    out = text
    for pattern in SECRET_VALUES:
        out = pattern.sub(REDACTED, out)
    # Never echo configured provider keys, even in unusual formats.
    settings = get_settings()
    for key in (settings.openai_api_key, settings.anthropic_api_key, settings.gemini_api_key,
                settings.nvidia_api_key, settings.groq_api_key, settings.openrouter_api_key,
                settings.engine_internal_token, *_RUN_SECRETS.get()):
        if key and len(key) >= 8:
            out = out.replace(key, REDACTED)
    return out


def redact(value: Any) -> Any:
    if isinstance(value, str):
        return redact_text(value)
    if isinstance(value, list):
        return [redact(v) for v in value]
    if isinstance(value, dict):
        result: dict[str, Any] = {}
        for k, v in value.items():
            if SECRET_KEY.search(str(k)) and isinstance(v, (str, int, float)) and str(v).strip():
                result[k] = REDACTED
            else:
                result[k] = redact(v)
        return result
    return value


async def require_internal_token(x_engine_token: str | None = Header(default=None)) -> None:
    """Every /internal route requires the backend's shared secret."""
    settings = get_settings()
    if not settings.token_configured:
        raise HTTPException(
            status_code=503,
            detail={"code": "ENGINE_NOT_CONFIGURED", "message": "ENGINE_INTERNAL_TOKEN is not configured (min 32 chars)."},
        )
    if not x_engine_token or not hmac.compare_digest(x_engine_token, settings.engine_internal_token):
        raise HTTPException(status_code=401, detail={"code": "ENGINE_UNAUTHORIZED", "message": "Invalid engine token."})
