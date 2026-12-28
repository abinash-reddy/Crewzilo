"""Google Gemini API adapter (generateContent / streamGenerateContent).

- The key travels in the `x-goog-api-key` header, never in the URL.
- Function calling uses `functionDeclarations` with `parametersJsonSchema`.
- Model turns are replayed with their native parts, which carry the thought
  signatures Gemini requires when a conversation continues after a tool call.
- Output tokens include thinking tokens (`thoughtsTokenCount`), which the
  provider counts as output.
"""

import uuid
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

BASE = "https://generativelanguage.googleapis.com/v1beta/models/{model}"


def _contents(messages: list[ChatMessage]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for m in messages:
        if m.role == "tool":
            part = {"functionResponse": {"name": m.tool_name or "tool", "response": {"result": m.content}}}
            if out and out[-1]["role"] == "user" and out[-1]["parts"] and "functionResponse" in out[-1]["parts"][0]:
                out[-1]["parts"].append(part)
            else:
                out.append({"role": "user", "parts": [part]})
        elif m.role == "assistant":
            if m.raw_provider == "gemini" and m.raw:
                out.append({"role": "model", "parts": m.raw})
                continue
            parts: list[dict[str, Any]] = [{"text": m.content}] if m.content else []
            parts += [{"functionCall": {"name": c.name, "args": c.arguments or {}}} for c in m.tool_calls]
            if parts:
                out.append({"role": "model", "parts": parts})
        elif m.content:
            out.append({"role": "user", "parts": [{"text": m.content}]})
    return out


def _usage(meta: dict[str, Any]) -> Usage:
    prompt = meta.get("promptTokenCount")
    candidates = meta.get("candidatesTokenCount")
    thoughts = meta.get("thoughtsTokenCount") or 0
    output = None if candidates is None and not thoughts else (candidates or 0) + thoughts
    return Usage(prompt, output, meta.get("totalTokenCount"))


def _tool_calls(parts: list[dict[str, Any]]) -> list[ToolCall]:
    calls = []
    for part in parts:
        fc = part.get("functionCall")
        if fc:
            calls.append(ToolCall(fc.get("id") or f"call_{uuid.uuid4().hex[:12]}", fc.get("name", ""), fc.get("args") or {}))
    return calls


class GeminiProvider:
    name = "gemini"
    label = "Gemini"
    supports_tools = True
    simulated = False

    def __init__(self, api_key: str, timeout_s: float, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._key = api_key
        self._timeout = timeout_s
        self._transport = transport

    def _body(self, system: str, messages: list[ChatMessage], tools: list[dict[str, Any]],
              temperature: float | None, max_tokens: int | None) -> dict[str, Any]:
        config: dict[str, Any] = {}
        if temperature is not None:
            config["temperature"] = temperature
        if max_tokens is not None:
            config["maxOutputTokens"] = max_tokens
        body: dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": _contents(messages),
            "generationConfig": config,
        }
        if tools:
            body["tools"] = [{"functionDeclarations": [
                {"name": t["name"], "description": t["description"], "parametersJsonSchema": t["parameters"]}
                for t in tools
            ]}]
        return body

    async def complete(self, *, model: str, system: str, messages: list[ChatMessage], tools: list[dict[str, Any]],
                       temperature: float | None, max_tokens: int | None,
                       on_delta: DeltaCallback | None = None) -> ProviderResponse:
        body = self._body(system, messages, tools, temperature, max_tokens)
        headers = {"x-goog-api-key": self._key}
        base = BASE.format(model=model)
        timer = Timer()
        async with httpx.AsyncClient(timeout=self._timeout, transport=self._transport) as client:
            if on_delta is None:
                data, _ = await post_json(client, self.label, f"{base}:generateContent", body, headers)
                candidate = (data.get("candidates") or [{}])[0]
                parts = (candidate.get("content") or {}).get("parts") or []
                return ProviderResponse(
                    text="".join(p.get("text", "") for p in parts if not p.get("thought")) or None,
                    tool_calls=_tool_calls(parts),
                    usage=_usage(data.get("usageMetadata") or {}),
                    finish_reason=candidate.get("finishReason"),
                    request_id=data.get("responseId"),
                    duration_ms=timer.ms,
                    raw_assistant=parts,
                )
            return await self._stream(client, f"{base}:streamGenerateContent?alt=sse", body, headers, on_delta, timer)

    async def _stream(self, client: httpx.AsyncClient, url: str, body: dict[str, Any], headers: dict[str, str],
                      on_delta: DeltaCallback, timer: Timer) -> ProviderResponse:
        parts: list[dict[str, Any]] = []
        text: list[str] = []
        meta: dict[str, Any] = {}
        finish: str | None = None
        response_id: str | None = None
        async for chunk in stream_sse(client, self.label, url, body, headers):
            response_id = response_id or chunk.get("responseId")
            if chunk.get("usageMetadata"):
                meta = chunk["usageMetadata"]
            for candidate in chunk.get("candidates") or []:
                finish = candidate.get("finishReason") or finish
                for part in (candidate.get("content") or {}).get("parts") or []:
                    parts.append(part)
                    if part.get("text") and not part.get("thought"):
                        text.append(part["text"])
                        on_delta(part["text"])
        if finish is None:
            # Google sometimes closes the stream early without an error: the text so far is only part of the answer.
            raise ProviderError("STREAM_INTERRUPTED", f"The {self.label} stream stopped before it finished")
        return ProviderResponse(
            text="".join(text) or None,
            tool_calls=_tool_calls(parts),
            usage=_usage(meta),
            finish_reason=finish,
            request_id=response_id,
            duration_ms=timer.ms,
            streamed=True,
            raw_assistant=parts,
        )
