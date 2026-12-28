import asyncio
import json

import httpx
import pytest

from app.providers.anthropic_adapter import AnthropicProvider
from app.providers.base import ChatMessage, ProviderError
from app.providers.gemini_adapter import GeminiProvider
from app.providers.openai_adapter import OpenAIProvider

TOOLS = [{"name": "calculator", "description": "calc", "parameters": {"type": "object"}}]


def call(provider, messages=None, tools=TOOLS, max_tokens=50):
    return asyncio.run(provider.complete(model="m", system="sys", messages=messages or [ChatMessage("user", "hi")],
                                         tools=tools, temperature=0.2, max_tokens=max_tokens))


def test_openai_adapter_maps_tool_calls_and_reported_usage():
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["auth"] = request.headers["authorization"]
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, json={
            "choices": [{"message": {"content": None, "tool_calls": [
                {"id": "c1", "type": "function", "function": {"name": "calculator", "arguments": '{"expression":"1+1"}'}}
            ]}}],
            "usage": {"prompt_tokens": 12, "completion_tokens": 3},
        })

    res = call(OpenAIProvider("sk-key", 5, httpx.MockTransport(handler)))
    assert seen["auth"] == "Bearer sk-key"
    assert seen["body"]["messages"][0] == {"role": "system", "content": "sys"}
    assert res.tool_calls[0].arguments == {"expression": "1+1"}
    assert (res.usage.input_tokens, res.usage.output_tokens) == (12, 3)
    assert res.simulated is False


def test_provider_http_errors_do_not_echo_bodies():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(401, json={"error": "invalid key sk-key-echoed"})

    with pytest.raises(ProviderError) as info:
        call(OpenAIProvider("sk-key", 5, httpx.MockTransport(handler)))
    assert info.value.code == "PROVIDER_AUTHENTICATION_FAILED"
    assert "echoed" not in info.value.message


def test_rate_limit_and_outage_codes():
    for status, code in ((429, "PROVIDER_RATE_LIMITED"), (503, "PROVIDER_UNAVAILABLE"), (400, "INVALID_MODEL_PARAMETERS"), (404, "MODEL_NOT_AVAILABLE")):
        transport = httpx.MockTransport(lambda r, s=status: httpx.Response(s, json={}))
        with pytest.raises(ProviderError) as info:
            call(AnthropicProvider("k", 5, transport))
        assert info.value.code == code


def test_anthropic_adapter_parses_blocks():
    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        assert request.headers["x-api-key"] == "k"
        assert body["system"] == "sys" and body["tools"][0]["input_schema"] == {"type": "object"}
        return httpx.Response(200, json={
            "content": [{"type": "text", "text": "ok"}, {"type": "tool_use", "id": "t1", "name": "calculator", "input": {"expression": "2"}}],
            "usage": {"input_tokens": 5, "output_tokens": 7},
        })

    res = call(AnthropicProvider("k", 5, httpx.MockTransport(handler)))
    assert res.text == "ok" and res.tool_calls[0].name == "calculator"
    assert res.usage.total_tokens == 12


def test_gemini_key_travels_in_a_header_not_the_url():
    def handler(request: httpx.Request) -> httpx.Response:
        assert "key=" not in str(request.url)
        assert request.headers["x-goog-api-key"] == "g-key"
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "hey"}]}}]})

    res = call(GeminiProvider("g-key", 5, httpx.MockTransport(handler)), tools=[])
    assert res.text == "hey"
    assert res.usage.input_tokens is None, "unreported usage stays None"


def _anthropic_body(model: str) -> dict:
    seen: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen.update(json.loads(request.content))
        return httpx.Response(200, json={"content": [{"type": "text", "text": "ok"}], "usage": {}})

    asyncio.run(AnthropicProvider("k", 5, httpx.MockTransport(handler)).complete(
        model=model, system="sys", messages=[ChatMessage("user", "hi")], tools=[], temperature=0.2, max_tokens=50))
    return seen


def test_anthropic_current_models_get_no_temperature():
    # Current Claude models reject sampling parameters with a 400.
    for model in ("claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"):
        assert "temperature" not in _anthropic_body(model)
    assert _anthropic_body("claude-haiku-4-5")["temperature"] == 0.2


def test_anthropic_studio_names_resolve_to_current_ids():
    from app.providers.registry import resolve_model

    assert resolve_model("Anthropic", "Claude Opus 5.5") == "claude-opus-5-5"
    assert resolve_model("Anthropic", "Claude Sonnet 5.5") == "claude-sonnet-5-5"
    assert resolve_model("Anthropic", "Claude Haiku 5.5") == "claude-haiku-5-5"
    # Saved agents that used the retired names keep working on the current equivalents.
    assert resolve_model("Anthropic", "Claude 3.7 Sonnet") == "claude-sonnet-5-5"


def test_groq_and_openrouter_adapters_and_free_model_ids():
    from app.providers.openai_adapter import GroqProvider, OpenRouterProvider
    from app.providers.registry import resolve_model

    assert resolve_model("groq", "llama-3.3-70b-versatile") == "llama-3.3-70b-versatile"
    assert resolve_model("groq", "openai/gpt-oss-120b") == "openai/gpt-oss-120b"
    assert resolve_model("openrouter", "meta-llama/llama-3.3-70b-instruct:free") == "meta-llama/llama-3.3-70b-instruct:free"

    seen = {}

    def groq_handler(request: httpx.Request) -> httpx.Response:
        seen["groq_url"] = str(request.url)
        seen["groq_body"] = json.loads(request.content)
        return httpx.Response(200, json={
            "choices": [{"message": {"content": "groq ok"}}],
            "usage": {"prompt_tokens": 4, "completion_tokens": 2},
        })

    g_res = call(GroqProvider("gsk_test_1234", 5, httpx.MockTransport(groq_handler)), tools=[])
    assert seen["groq_url"] == "https://api.groq.com/openai/v1/chat/completions"
    assert seen["groq_body"]["max_completion_tokens"] == 50
    call(GroqProvider("gsk_test_1234", 5, httpx.MockTransport(groq_handler)), tools=[], max_tokens=8192)
    assert seen["groq_body"]["max_completion_tokens"] == 4000, "more than Groq's per-minute allowance is refused outright"
    assert g_res.text == "groq ok"

    def or_handler(request: httpx.Request) -> httpx.Response:
        seen["or_url"] = str(request.url)
        return httpx.Response(200, json={
            "choices": [{"message": {"content": "openrouter ok"}}],
            "usage": {"prompt_tokens": 6, "completion_tokens": 3},
        })

    or_res = call(OpenRouterProvider("sk-or-test-1234", 5, httpx.MockTransport(or_handler)), tools=[])
    assert seen["or_url"] == "https://openrouter.ai/api/v1/chat/completions"
    assert or_res.text == "openrouter ok"

