"""Development/test mock provider. It is deterministic, never pretends to be a
real model, reports no token usage and is only available when
ENGINE_PROVIDER_MODE=mock in a development or test environment."""

import asyncio
import re
from typing import Any

from app.providers.base import ChatMessage, DeltaCallback, ProviderError, ProviderResponse, ToolCall, Usage

CALC = re.compile(r"^\s*calc:\s*(.+)$", re.IGNORECASE | re.DOTALL)
SLEEP = re.compile(r"^__mock_sleep:(\d{1,6})\b")


class MockProvider:
    name = "mock"
    supports_tools = True
    simulated = True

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
    ) -> ProviderResponse:
        response = await self._respond(model, system, messages, tools)
        # Streams the (clearly labelled) mock text in fragments so the streaming
        # path can be exercised without a provider.
        if on_delta and response.text:
            for i in range(0, len(response.text), 40):
                on_delta(response.text[i:i + 40])
            response.streamed = True
        return response

    async def _respond(self, model: str, system: str, messages: list[ChatMessage],
                       tools: list[dict[str, Any]]) -> ProviderResponse:
        last = messages[-1]
        if last.role == "tool":
            return ProviderResponse(
                text=f"[mock provider] {last.tool_name} returned: {last.content}",
                tool_calls=[],
                usage=Usage(),
                simulated=True,
            )
        text = last.content
        sleep = SLEEP.match(text)
        if sleep:
            await asyncio.sleep(int(sleep.group(1)) / 1000)
        if text.startswith("__mock_fail"):
            raise ProviderError("PROVIDER_ERROR", "Mock provider failure (test hook)")
        if text.startswith("__mock_secret"):
            return ProviderResponse(text="[mock provider] leaked sk-test0123456789abcdefABCDEF", tool_calls=[], usage=Usage(), simulated=True)
        if text.startswith("__mock_bad_tool"):
            return ProviderResponse(text=None, tool_calls=[ToolCall("call_1", "shell", {"cmd": "ls"})], usage=Usage(), simulated=True)
        calc = CALC.match(text)
        if calc and any(t["name"] == "calculator" for t in tools):
            return ProviderResponse(
                text=None,
                tool_calls=[ToolCall("call_1", "calculator", {"expression": calc.group(1).strip()})],
                usage=Usage(),
                simulated=True,
            )
        return ProviderResponse(
            text=(
                f"[mock provider] Development mock response, not a model output. "
                f"Received {len(text)} characters for {model}; system prompt has {len(system)} characters."
            ),
            tool_calls=[],
            usage=Usage(),
            simulated=True,
        )
