"""OpenAI Chat Completions adapter, also used for NVIDIA's OpenAI-compatible API.

Endpoints are fixed allow-listed constants; users can never supply a URL.
"""

import json
import re
from typing import Any

import httpx

from app.providers.base import (
    ChatMessage,
    DeltaCallback,
    ProviderError,
    ProviderResponse,
    Timer,
    ToolCall,
    Usage,
    post_json,
    stream_sse,
)

URL = "https://api.openai.com/v1/chat/completions"
NVIDIA_URL = "https://integrate.api.nvidia.com/v1/chat/completions"
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_MAX_OUTPUT_TOKENS = 4_000
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"

# Reasoning models (o-series, GPT-5 family and later) only accept the default
# temperature, and every current OpenAI model takes `max_completion_tokens`.
_FIXED_SAMPLING = re.compile(r"^(o\d|gpt-[5-9])")


def openai_accepts_temperature(model: str) -> bool:
    return not _FIXED_SAMPLING.match(model)


def _messages(system: str, messages: list[ChatMessage]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = [{"role": "system", "content": system}]
    for m in messages:
        if m.role == "tool":
            out.append({"role": "tool", "tool_call_id": m.tool_call_id, "content": m.content})
        elif m.role == "assistant" and m.tool_calls:
            out.append({
                "role": "assistant",
                "content": m.content or None,
                "tool_calls": [
                    {"id": c.id, "type": "function", "function": {"name": c.name, "arguments": json.dumps(c.arguments)}}
                    for c in m.tool_calls
                ],
            })
        else:
            out.append({"role": m.role, "content": m.content})
    return out


def _parse_args(raw: str | None) -> Any:
    try:
        return json.loads(raw or "{}")
    except json.JSONDecodeError:
        return None


class OpenAICompatibleProvider:
    name = "openai"
    label = "OpenAI"
    url = URL
    supports_tools = True
    simulated = False

    def __init__(self, api_key: str, timeout_s: float, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._key = api_key
        self._timeout = timeout_s
        self._transport = transport

    def _body(self, model: str, system: str, messages: list[ChatMessage], tools: list[dict[str, Any]],
              temperature: float | None, max_tokens: int | None) -> dict[str, Any]:
        body: dict[str, Any] = {"model": model, "messages": _messages(system, messages)}
        if temperature is not None and openai_accepts_temperature(model):
            body["temperature"] = temperature
        if max_tokens is not None:
            body["max_completion_tokens"] = max_tokens
        if tools:
            body["tools"] = [{"type": "function", "function": t} for t in tools]
        return body

    async def complete(self, *, model: str, system: str, messages: list[ChatMessage], tools: list[dict[str, Any]],
                       temperature: float | None, max_tokens: int | None,
                       on_delta: DeltaCallback | None = None) -> ProviderResponse:
        body = self._body(model, system, messages, tools if self.supports_tools else [], temperature, max_tokens)
        headers = {"Authorization": f"Bearer {self._key}"}
        timer = Timer()
        async with httpx.AsyncClient(timeout=self._timeout, transport=self._transport) as client:
            if on_delta is None:
                data, res_headers = await post_json(client, self.label, self.url, body, headers)
                return self._from_json(data, res_headers, timer)
            return await self._stream(client, body, headers, on_delta, timer)

    def _from_json(self, data: dict[str, Any], headers: httpx.Headers, timer: Timer) -> ProviderResponse:
        choice = (data.get("choices") or [{}])[0]
        msg = choice.get("message") or {}
        calls = [
            ToolCall(c["id"], c["function"]["name"], _parse_args(c["function"].get("arguments")))
            for c in msg.get("tool_calls") or []
        ]
        usage = data.get("usage") or {}
        return ProviderResponse(
            text=msg.get("content"),
            tool_calls=calls,
            usage=Usage(usage.get("prompt_tokens"), usage.get("completion_tokens"), usage.get("total_tokens")),
            finish_reason=choice.get("finish_reason"),
            request_id=headers.get("x-request-id") or data.get("id"),
            duration_ms=timer.ms,
        )

    async def _stream(self, client: httpx.AsyncClient, body: dict[str, Any], headers: dict[str, str],
                      on_delta: DeltaCallback, timer: Timer) -> ProviderResponse:
        body = {**body, "stream": True, "stream_options": {"include_usage": True}}
        request_id: dict[str, str | None] = {"id": None}
        text: list[str] = []
        calls: dict[int, dict[str, Any]] = {}
        finish: str | None = None
        usage: dict[str, Any] = {}

        def opened(h: httpx.Headers) -> None:
            request_id["id"] = h.get("x-request-id")

        async for chunk in stream_sse(client, self.label, self.url, body, headers, opened):
            request_id["id"] = request_id["id"] or chunk.get("id")
            if chunk.get("usage"):
                usage = chunk["usage"]
            for choice in chunk.get("choices") or []:
                delta = choice.get("delta") or {}
                if delta.get("content"):
                    text.append(delta["content"])
                    on_delta(delta["content"])
                for tc in delta.get("tool_calls") or []:
                    slot = calls.setdefault(tc.get("index", 0), {"id": None, "name": "", "args": ""})
                    slot["id"] = tc.get("id") or slot["id"]
                    fn = tc.get("function") or {}
                    slot["name"] += fn.get("name") or ""
                    slot["args"] += fn.get("arguments") or ""
                if choice.get("finish_reason"):
                    finish = choice["finish_reason"]
        if finish is None:
            raise ProviderError("STREAM_INTERRUPTED", f"The {self.label} stream stopped before it finished")
        return ProviderResponse(
            text="".join(text) or None,
            tool_calls=[ToolCall(c["id"] or f"call_{i}", c["name"], _parse_args(c["args"])) for i, c in sorted(calls.items())],
            usage=Usage(usage.get("prompt_tokens"), usage.get("completion_tokens"), usage.get("total_tokens")),
            finish_reason=finish,
            request_id=request_id["id"],
            duration_ms=timer.ms,
            streamed=True,
        )


class OpenAIProvider(OpenAICompatibleProvider):
    pass


class NvidiaProvider(OpenAICompatibleProvider):
    """NVIDIA API catalog (OpenAI-compatible). Tool calling differs per hosted
    model and is not verified, so tools are not offered to NVIDIA models."""

    name = "nvidia"
    label = "NVIDIA"
    url = NVIDIA_URL
    supports_tools = False

    def _body(self, model: str, system: str, messages: list[ChatMessage], tools: list[dict[str, Any]],
              temperature: float | None, max_tokens: int | None) -> dict[str, Any]:
        body: dict[str, Any] = {"model": model, "messages": _messages(system, messages)}
        if temperature is not None:
            body["temperature"] = temperature
        if max_tokens is not None:
            body["max_tokens"] = max_tokens
        return body


class GroqProvider(OpenAICompatibleProvider):
    """Groq OpenAI-compatible Chat Completions adapter."""

    name = "groq"
    label = "Groq"
    url = GROQ_URL
    supports_tools = True

    def _body(self, model: str, system: str, messages: list[ChatMessage], tools: list[dict[str, Any]],
              temperature: float | None, max_tokens: int | None) -> dict[str, Any]:
        body: dict[str, Any] = {"model": model, "messages": _messages(system, messages)}
        if temperature is not None:
            body["temperature"] = temperature
        if max_tokens is not None:
            # Groq counts the whole allowance against its per-minute limit (8,000 on the free plan)
            # and refuses the call outright when it does not fit.
            body["max_completion_tokens"] = min(max_tokens, GROQ_MAX_OUTPUT_TOKENS)
        if "gpt-oss" in model:
            body["reasoning_effort"] = "low"  # thinking spends the same small allowance as the answer
        if tools:
            body["tools"] = [{"type": "function", "function": t} for t in tools]
        return body


class OpenRouterProvider(OpenAICompatibleProvider):
    """OpenRouter OpenAI-compatible Chat Completions adapter."""

    name = "openrouter"
    label = "OpenRouter"
    url = OPENROUTER_URL
    supports_tools = True

    def _body(self, model: str, system: str, messages: list[ChatMessage], tools: list[dict[str, Any]],
              temperature: float | None, max_tokens: int | None) -> dict[str, Any]:
        body: dict[str, Any] = {"model": model, "messages": _messages(system, messages)}
        if temperature is not None:
            body["temperature"] = temperature
        if max_tokens is not None:
            body["max_tokens"] = max_tokens
        if tools:
            body["tools"] = [{"type": "function", "function": t} for t in tools]
        return body
