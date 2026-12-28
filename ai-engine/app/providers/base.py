"""Provider adapter interface.

Every adapter turns the same conversation into one provider request and
returns a normalised response: text, tool calls, *reported* usage, finish
reason and the provider's request id. Usage fields stay None when the provider
does not report them; nothing is estimated. When `on_delta` is given the
adapter streams and calls it with each text fragment as it arrives.

Provider-specific request logic lives only in the adapters. Error bodies are
classified but never echoed, because they can contain request data.
"""

import json
import time
from dataclasses import dataclass, field
from typing import Any, AsyncIterator, Callable, Literal, Protocol

import httpx

DeltaCallback = Callable[[str], None]


@dataclass
class ToolCall:
    id: str
    name: str
    arguments: Any


@dataclass
class ChatMessage:
    role: Literal["user", "assistant", "tool"]
    content: str = ""
    tool_calls: list[ToolCall] = field(default_factory=list)
    tool_call_id: str | None = None
    tool_name: str | None = None
    # Provider-native assistant content (e.g. Claude thinking blocks with their
    # signature, Gemini thought signatures). Replayed verbatim to the same
    # provider on the next turn; ignored by every other provider.
    raw: Any = None
    raw_provider: str | None = None


@dataclass
class Usage:
    input_tokens: int | None = None
    output_tokens: int | None = None
    reported_total: int | None = None

    @property
    def total_tokens(self) -> int | None:
        if self.reported_total is not None:
            return self.reported_total
        if self.input_tokens is None or self.output_tokens is None:
            return None
        return self.input_tokens + self.output_tokens


@dataclass
class ProviderResponse:
    text: str | None
    tool_calls: list[ToolCall]
    usage: Usage
    simulated: bool = False
    finish_reason: str | None = None
    request_id: str | None = None
    duration_ms: int | None = None
    streamed: bool = False
    raw_assistant: Any = None


class ProviderError(Exception):
    """Normalised provider failure.

    `fallback_safe` means the provider certainly did not generate (and so did
    not bill) anything for this request, so another provider may be tried.
    """

    def __init__(self, code: str, message: str, retryable: bool = False, *,
                 fallback_safe: bool = False, retry_after_s: float | None = None) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.retryable = retryable
        self.fallback_safe = fallback_safe
        self.retry_after_s = retry_after_s


class Provider(Protocol):
    name: str
    supports_tools: bool
    simulated: bool

    async def complete(
        self,
        *,
        model: str,
        system: str,
        messages: list[ChatMessage],
        tools: list[dict[str, Any]],
        temperature: float | None,
        max_tokens: int | None,
        on_delta: DeltaCallback | None = None,
    ) -> ProviderResponse: ...


# ---------------------------------------------------------------- errors
_QUOTA_MARKERS = ("insufficient_quota", "credit_balance", "credit balance", "billing", "quota exceeded for", "payment")
_CONTEXT_MARKERS = ("context length", "context_length", "maximum context", "prompt is too long", "too many tokens",
                    "input token count", "exceeds the maximum")
_KEY_MARKERS = ("api_key_invalid", "api key not valid", "invalid api key", "invalid x-api-key", "incorrect api key",
                "authentication_error", "unauthenticated")


def _body_signature(body: bytes | str | None) -> str:
    """Lower-cased type/code/status/message of an error body, for classification only."""
    if not body:
        return ""
    text = body.decode("utf-8", "replace") if isinstance(body, bytes) else body
    try:
        data = json.loads(text)
    except ValueError:
        return text[:500].lower()
    err = data.get("error", data) if isinstance(data, dict) else data
    parts: list[str] = []
    if isinstance(err, dict):
        for key in ("type", "code", "status", "message", "reason"):
            if err.get(key) is not None:
                parts.append(str(err[key]))
        for detail in err.get("details") or []:
            if isinstance(detail, dict) and detail.get("reason"):
                parts.append(str(detail["reason"]))
    else:
        parts.append(str(err))
    if isinstance(data, dict) and data.get("detail"):
        parts.append(str(data["detail"]))
    return " ".join(parts)[:1000].lower()


def _retry_after(headers: httpx.Headers | None) -> float | None:
    if not headers:
        return None
    raw = headers.get("retry-after")
    try:
        return max(0.0, float(raw)) if raw is not None else None
    except ValueError:
        return None


def _minute_limit_delay(body: bytes | str | None) -> float | None:
    """Seconds to wait when Google says a per-minute limit was hit, else None.

    Its message also mentions quota and billing, so without this a short pause
    would be mistaken for an account that has nothing left.
    """
    if not body:
        return None
    try:
        data = json.loads(body)
        details = data["error"]["details"]
        quota_ids = [str(v.get("quotaId", "")) for d in details for v in d.get("violations", [])]
        if not quota_ids or not all("PerMinute" in q for q in quota_ids):
            return None
        delays = [d["retryDelay"] for d in details if d.get("retryDelay")]
        return max(0.0, float(str(delays[0]).rstrip("s"))) if delays else 30.0
    except (ValueError, KeyError, TypeError, AttributeError):
        return None


def status_error(provider: str, status: int, body: bytes | str | None = None,
                 headers: httpx.Headers | None = None) -> ProviderError:
    """Maps an HTTP failure to a normalised error. The body is classified, never echoed."""
    if status == 429 and (wait := _minute_limit_delay(body)) is not None:
        return ProviderError("PROVIDER_RATE_LIMITED", f"{provider} per-minute limit reached (HTTP 429)", retryable=True,
                             fallback_safe=True, retry_after_s=wait)
    sig = _body_signature(body)
    if status == 402 or any(m in sig for m in _QUOTA_MARKERS):
        return ProviderError("PROVIDER_QUOTA_EXHAUSTED",
                             f"{provider} account has no credits or quota left (HTTP {status})",
                             fallback_safe=True)
    if status in (401, 403) or any(m in sig for m in _KEY_MARKERS):
        return ProviderError("PROVIDER_AUTHENTICATION_FAILED",
                             f"{provider} rejected the credentials (HTTP {status})", fallback_safe=True)
    if status == 429:
        return ProviderError("PROVIDER_RATE_LIMITED", f"{provider} rate limit reached (HTTP 429)", retryable=True,
                             fallback_safe=True, retry_after_s=_retry_after(headers))
    if status == 404:
        return ProviderError("MODEL_NOT_AVAILABLE", f"{provider} does not offer this model to this account (HTTP 404)",
                             fallback_safe=True)
    if status >= 500:
        return ProviderError("PROVIDER_UNAVAILABLE", f"{provider} is unavailable (HTTP {status})", retryable=True,
                             fallback_safe=True, retry_after_s=_retry_after(headers))
    if any(m in sig for m in _CONTEXT_MARKERS):
        return ProviderError("MODEL_CONTEXT_LIMIT_EXCEEDED", f"The request is larger than the {provider} model accepts")
    if status in (400, 422):
        return ProviderError("INVALID_MODEL_PARAMETERS", f"{provider} rejected the request parameters (HTTP {status})")
    return ProviderError("PROVIDER_REQUEST_FAILED", f"{provider} rejected the request (HTTP {status})")


def transport_error(provider: str, exc: Exception) -> ProviderError:
    if isinstance(exc, ProviderError):
        return exc
    if isinstance(exc, httpx.TimeoutException):
        # The provider may already be generating (and billing): never fall back or retry.
        return ProviderError("PROVIDER_TIMEOUT", f"{provider} did not respond in time")
    if isinstance(exc, httpx.HTTPStatusError):
        return status_error(provider, exc.response.status_code, None, exc.response.headers)
    if isinstance(exc, (httpx.ConnectError, httpx.ConnectTimeout)):
        return ProviderError("PROVIDER_UNAVAILABLE", f"Could not reach {provider}", retryable=True, fallback_safe=True)
    return ProviderError("PROVIDER_REQUEST_FAILED", f"The request to {provider} failed")


# Backwards-compatible name used by older call sites and tests.
def http_error(provider: str, exc: Exception) -> ProviderError:
    return transport_error(provider, exc)


# ------------------------------------------------------------- transport
async def post_json(client: httpx.AsyncClient, provider: str, url: str, body: dict[str, Any],
                    headers: dict[str, str]) -> tuple[dict[str, Any], httpx.Headers]:
    try:
        res = await client.post(url, json=body, headers=headers)
    except Exception as exc:  # noqa: BLE001 - mapped to a safe error
        raise transport_error(provider, exc) from None
    if res.status_code >= 400:
        raise status_error(provider, res.status_code, res.content, res.headers)
    try:
        return res.json(), res.headers
    except ValueError:
        raise ProviderError("PROVIDER_REQUEST_FAILED", f"{provider} returned an unreadable response") from None


async def stream_sse(client: httpx.AsyncClient, provider: str, url: str, body: dict[str, Any],
                     headers: dict[str, str], on_open: Callable[[httpx.Headers], None] | None = None,
                     ) -> AsyncIterator[dict[str, Any]]:
    """POSTs and yields each server-sent `data:` JSON object.

    Errors before the first byte are normal provider errors (fallback may be
    safe). A failure after data started flowing is STREAM_INTERRUPTED.
    """
    started = False
    try:
        async with client.stream("POST", url, json=body, headers=headers) as res:
            if res.status_code >= 400:
                raise status_error(provider, res.status_code, await res.aread(), res.headers)
            if on_open:
                on_open(res.headers)
            async for line in res.aiter_lines():
                if not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if not data or data == "[DONE]":
                    continue
                try:
                    event = json.loads(data)
                except ValueError:
                    continue
                started = True
                if isinstance(event, dict) and event.get("type") == "error":
                    raise status_error(provider, 500 if "overloaded" in json.dumps(event) else 400, data)
                yield event
    except ProviderError as exc:
        if started:
            raise ProviderError("STREAM_INTERRUPTED", f"The {provider} stream stopped before it finished") from None
        raise exc from None
    except Exception as exc:  # noqa: BLE001
        if started:
            raise ProviderError("STREAM_INTERRUPTED", f"The {provider} stream stopped before it finished") from None
        raise transport_error(provider, exc) from None


class Timer:
    def __init__(self) -> None:
        self._start = time.monotonic()

    @property
    def ms(self) -> int:
        return int((time.monotonic() - self._start) * 1000)
