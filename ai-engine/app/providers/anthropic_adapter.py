"""Anthropic Messages API adapter.

- Current Claude models reject sampling parameters, so `temperature` is only
  sent to legacy models (Claude 3.x and 4.x before 4.6).
- Assistant turns are replayed with their native content blocks (including
  thinking blocks and their signatures), because current models validate that
  the conversation history was not edited between tool-use turns.
"""

import json
import re
from typing import Any

import httpx

from app.providers.base import (
    ChatMessage,
    DeltaCallback,
    ProviderResponse,
    Timer,
    ToolCall,
    Usage,
    post_json,
    stream_sse,
)

URL = "https://api.anthropic.com/v1/messages"
API_VERSION = "2023-06-01"
DEFAULT_MAX_TOKENS = 4096

# Models that still accept `temperature`: Claude 3.x and the 4.x line before 4.6.
_LEGACY_SAMPLING = re.compile(r"^claude-(3|(opus|sonnet|haiku)-4(-[0-5])?($|-\d{8}))")


def accepts_temperature(model: str) -> bool:
    return bool(_LEGACY_SAMPLING.match(model))


def _messages(messages: list[ChatMessage]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for m in messages:
        if m.role == "tool":
            block = {"type": "tool_result", "tool_use_id": m.tool_call_id, "content": m.content}
            # Consecutive tool results belong in one user turn.
            if out and out[-1]["role"] == "user" and isinstance(out[-1]["content"], list) \
                    and out[-1]["content"] and out[-1]["content"][0].get("type") == "tool_result":
                out[-1]["content"].append(block)
            else:
                out.append({"role": "user", "content": [block]})
        elif m.role == "assistant" and m.raw_provider == "anthropic" and m.raw:
            out.append({"role": "assistant", "content": m.raw})
        elif m.role == "assistant" and m.tool_calls:
            blocks: list[dict[str, Any]] = [{"type": "text", "text": m.content}] if m.content else []
            blocks += [{"type": "tool_use", "id": c.id, "name": c.name, "input": c.arguments} for c in m.tool_calls]
            out.append({"role": "assistant", "content": blocks})
        else:
            out.append({"role": m.role, "content": m.content})
    return out


def _response(blocks: list[dict[str, Any]], usage: dict[str, Any], stop: str | None, request_id: str | None,
              timer: Timer, streamed: bool) -> ProviderResponse:
    texts = [b.get("text", "") for b in blocks if b.get("type") == "text"]
    calls = [ToolCall(b["id"], b["name"], b.get("input")) for b in blocks if b.get("type") == "tool_use"]
    return ProviderResponse(
        text="".join(texts) or None,
        tool_calls=calls,
        usage=Usage(usage.get("input_tokens"), usage.get("output_tokens")),
        finish_reason=stop,
        request_id=request_id,
        duration_ms=timer.ms,
        streamed=streamed,
        raw_assistant=blocks,
    )


class AnthropicProvider:
    name = "anthropic"
    label = "Anthropic"
    supports_tools = True
    simulated = False

    def __init__(self, api_key: str, timeout_s: float, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._key = api_key
        self._timeout = timeout_s
        self._transport = transport

    def _body(self, model: str, system: str, messages: list[ChatMessage], tools: list[dict[str, Any]],
              temperature: float | None, max_tokens: int | None) -> dict[str, Any]:
        body: dict[str, Any] = {
            "model": model,
            "system": system,
            "messages": _messages(messages),
            "max_tokens": max_tokens or DEFAULT_MAX_TOKENS,
        }
        if temperature is not None and accepts_temperature(model):
            body["temperature"] = min(temperature, 1.0)
        if tools:
            body["tools"] = [{"name": t["name"], "description": t["description"], "input_schema": t["parameters"]}
                             for t in tools]
        return body

    async def complete(self, *, model: str, system: str, messages: list[ChatMessage], tools: list[dict[str, Any]],
                       temperature: float | None, max_tokens: int | None,
                       on_delta: DeltaCallback | None = None) -> ProviderResponse:
        body = self._body(model, system, messages, tools, temperature, max_tokens)
        headers = {"x-api-key": self._key, "anthropic-version": API_VERSION}
        timer = Timer()
        async with httpx.AsyncClient(timeout=self._timeout, transport=self._transport) as client:
            if on_delta is None:
                data, res_headers = await post_json(client, self.label, URL, body, headers)
                return _response(data.get("content") or [], data.get("usage") or {}, data.get("stop_reason"),
                                 res_headers.get("request-id") or data.get("id"), timer, False)
            return await self._stream(client, body, headers, on_delta, timer)

    async def _stream(self, client: httpx.AsyncClient, body: dict[str, Any], headers: dict[str, str],
                      on_delta: DeltaCallback, timer: Timer) -> ProviderResponse:
        body = {**body, "stream": True}
        request_id: dict[str, str | None] = {"id": None}
        blocks: dict[int, dict[str, Any]] = {}
        partial_json: dict[int, str] = {}
        usage: dict[str, Any] = {}
        stop: str | None = None

        def opened(h: httpx.Headers) -> None:
            request_id["id"] = h.get("request-id")

        async for event in stream_sse(client, self.label, URL, body, headers, opened):
            kind = event.get("type")
            if kind == "message_start":
                message = event.get("message") or {}
                request_id["id"] = request_id["id"] or message.get("id")
                usage.update(message.get("usage") or {})
            elif kind == "content_block_start":
                block = dict(event.get("content_block") or {})
                if block.get("type") == "tool_use":
                    block["input"] = {}
                blocks[event.get("index", 0)] = block
            elif kind == "content_block_delta":
                idx = event.get("index", 0)
                delta = event.get("delta") or {}
                block = blocks.setdefault(idx, {"type": "text", "text": ""})
                dtype = delta.get("type")
                if dtype == "text_delta":
                    block["text"] = block.get("text", "") + delta.get("text", "")
                    on_delta(delta.get("text", ""))
                elif dtype == "thinking_delta":
                    block["thinking"] = block.get("thinking", "") + delta.get("thinking", "")
                elif dtype == "signature_delta":
                    block["signature"] = delta.get("signature")
                elif dtype == "input_json_delta":
                    partial_json[idx] = partial_json.get(idx, "") + delta.get("partial_json", "")
            elif kind == "message_delta":
                stop = (event.get("delta") or {}).get("stop_reason") or stop
                usage.update(event.get("usage") or {})
        for idx, raw in partial_json.items():
            try:
                blocks[idx]["input"] = json.loads(raw) if raw else {}
            except json.JSONDecodeError:
                blocks[idx]["input"] = None
        ordered = [blocks[i] for i in sorted(blocks)]
        return _response(ordered, usage, stop, request_id["id"], timer, True)
