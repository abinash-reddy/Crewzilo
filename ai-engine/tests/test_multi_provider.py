"""Step 7: streaming, error normalisation, provider parameter rules, model
routing with visible fallback, user-managed credentials and per-call usage.
All provider traffic is mocked; no paid API is called."""

import asyncio
import json

import httpx
import pytest

from app.config import get_settings
from app.execution.runner import ExecutionRun
from app.execution.schemas import ExecutionRequest
from app.providers.anthropic_adapter import AnthropicProvider
from app.providers.base import ChatMessage, ProviderError, ProviderResponse, ToolCall, Usage
from app.providers.gemini_adapter import GeminiProvider
from app.providers.openai_adapter import NvidiaProvider, OpenAIProvider
from tests.conftest import payload

CALC = [{"name": "calculator", "description": "calc", "parameters": {"type": "object"}}]


def sse(*events: object) -> bytes:
    return "".join(f"data: {e if isinstance(e, str) else json.dumps(e)}\n\n" for e in events).encode()


def run(provider, *, tools=CALC, stream=True, messages=None, model="m", temperature=0.3):
    deltas: list[str] = []
    res = asyncio.run(provider.complete(model=model, system="sys", messages=messages or [ChatMessage("user", "hi")],
                                        tools=tools, temperature=temperature, max_tokens=64,
                                        on_delta=deltas.append if stream else None))
    return res, deltas


# ------------------------------------------------------------- streaming
def test_openai_stream_accumulates_text_tool_calls_and_usage():
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, headers={"x-request-id": "req_o1"}, content=sse(
            {"id": "c1", "choices": [{"delta": {"content": "Hel"}}]},
            {"id": "c1", "choices": [{"delta": {"content": "lo"}}]},
            {"id": "c1", "choices": [{"delta": {"tool_calls": [{"index": 0, "id": "t1", "function": {"name": "calc", "arguments": '{"expr'}}]}}]},
            {"id": "c1", "choices": [{"delta": {"tool_calls": [{"index": 0, "function": {"name": "ulator", "arguments": 'ession":"1+1"}'}}]}, "finish_reason": "tool_calls"}]},
            {"id": "c1", "choices": [], "usage": {"prompt_tokens": 10, "completion_tokens": 4, "total_tokens": 14}},
            "[DONE]",
        ))

    res, deltas = run(OpenAIProvider("sk-k", 5, httpx.MockTransport(handler)))
    assert deltas == ["Hel", "lo"] and res.text == "Hello" and res.streamed
    assert res.tool_calls[0].name == "calculator" and res.tool_calls[0].arguments == {"expression": "1+1"}
    assert (res.usage.input_tokens, res.usage.output_tokens, res.usage.total_tokens) == (10, 4, 14)
    assert res.finish_reason == "tool_calls" and res.request_id == "req_o1"
    assert seen["body"]["stream"] is True and seen["body"]["stream_options"] == {"include_usage": True}


def test_anthropic_stream_keeps_thinking_blocks_for_replay():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, headers={"request-id": "req_a1"}, content=sse(
            {"type": "message_start", "message": {"id": "msg_1", "usage": {"input_tokens": 20}}},
            {"type": "content_block_start", "index": 0, "content_block": {"type": "thinking", "thinking": ""}},
            {"type": "content_block_delta", "index": 0, "delta": {"type": "thinking_delta", "thinking": "plan"}},
            {"type": "content_block_delta", "index": 0, "delta": {"type": "signature_delta", "signature": "sig=="}},
            {"type": "content_block_start", "index": 1, "content_block": {"type": "text", "text": ""}},
            {"type": "content_block_delta", "index": 1, "delta": {"type": "text_delta", "text": "Using the tool."}},
            {"type": "content_block_start", "index": 2, "content_block": {"type": "tool_use", "id": "tu1", "name": "calculator"}},
            {"type": "content_block_delta", "index": 2, "delta": {"type": "input_json_delta", "partial_json": '{"expression":'}},
            {"type": "content_block_delta", "index": 2, "delta": {"type": "input_json_delta", "partial_json": '"2*3"}'}},
            {"type": "message_delta", "delta": {"stop_reason": "tool_use"}, "usage": {"output_tokens": 9}},
            {"type": "message_stop"},
        ))

    res, deltas = run(AnthropicProvider("k", 5, httpx.MockTransport(handler)), model="claude-sonnet-5-5")
    assert deltas == ["Using the tool."]
    assert res.tool_calls[0].arguments == {"expression": "2*3"}
    assert res.raw_assistant[0] == {"type": "thinking", "thinking": "plan", "signature": "sig=="}
    assert (res.usage.input_tokens, res.usage.output_tokens) == (20, 9) and res.request_id == "req_a1"

    # The thinking block is replayed verbatim on the next turn.
    sent = {}

    def replay(request: httpx.Request) -> httpx.Response:
        sent["body"] = json.loads(request.content)
        return httpx.Response(200, json={"content": [{"type": "text", "text": "6"}], "usage": {"input_tokens": 1, "output_tokens": 1}})

    history = [ChatMessage("user", "hi"),
               ChatMessage("assistant", res.text or "", tool_calls=res.tool_calls, raw=res.raw_assistant, raw_provider="anthropic"),
               ChatMessage("tool", "6", tool_call_id="tu1", tool_name="calculator")]
    run(AnthropicProvider("k", 5, httpx.MockTransport(replay)), stream=False, messages=history, model="claude-sonnet-5-5")
    assert sent["body"]["messages"][1]["content"][0]["type"] == "thinking"
    assert "temperature" not in sent["body"], "current Claude models reject sampling parameters"


def test_gemini_stream_tool_calls_and_thinking_tokens():
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["key"] = request.headers.get("x-goog-api-key")
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, content=sse(
            {"responseId": "r1", "candidates": [{"content": {"parts": [{"text": "Let me "}]}}]},
            {"candidates": [{"content": {"parts": [{"functionCall": {"name": "calculator", "args": {"expression": "1+2"}},
                                                     "thoughtSignature": "ts"}]}, "finishReason": "STOP"}],
             "usageMetadata": {"promptTokenCount": 30, "candidatesTokenCount": 5, "thoughtsTokenCount": 7, "totalTokenCount": 42}},
        ))

    res, deltas = run(GeminiProvider("AQ.secret-key", 5, httpx.MockTransport(handler)), model="gemini-2.5-flash")
    assert "alt=sse" in seen["url"] and "AQ." not in seen["url"] and seen["key"] == "AQ.secret-key"
    assert seen["body"]["tools"][0]["functionDeclarations"][0]["parametersJsonSchema"] == {"type": "object"}
    assert deltas == ["Let me "] and res.tool_calls[0].arguments == {"expression": "1+2"}
    assert (res.usage.input_tokens, res.usage.output_tokens, res.usage.total_tokens) == (30, 12, 42)
    assert any(p.get("thoughtSignature") == "ts" for p in res.raw_assistant)


def test_stream_failure_after_data_is_stream_interrupted():
    class Broken(httpx.AsyncByteStream):
        async def __aiter__(self):
            yield sse({"choices": [{"delta": {"content": "partial"}}]})
            raise httpx.ReadError("connection reset")

    transport = httpx.MockTransport(lambda r: httpx.Response(200, stream=Broken()))
    with pytest.raises(ProviderError) as info:
        run(OpenAIProvider("sk-k", 5, transport))
    assert info.value.code == "STREAM_INTERRUPTED" and info.value.fallback_safe is False


# ------------------------------------------------------- error mapping
def GEMINI_429(quota_id: str) -> dict:
    return {"error": {"code": 429, "status": "RESOURCE_EXHAUSTED",
                      "message": "You exceeded your current quota, please check your plan and billing details.",
                      "details": [{"violations": [{"quotaId": quota_id, "quotaValue": "15"}]}, {"retryDelay": "42s"}]}}


@pytest.mark.parametrize("status,body,code,fallback_safe,retryable", [
    (429, {"error": {"type": "insufficient_quota", "code": "credit_balance_exhausted", "message": "no credits"}},
     "PROVIDER_QUOTA_EXHAUSTED", True, False),
    (400, {"type": "error", "error": {"type": "invalid_request_error", "message": "Your credit balance is too low"}},
     "PROVIDER_QUOTA_EXHAUSTED", True, False),
    (400, {"error": {"status": "INVALID_ARGUMENT", "message": "API key not valid", "details": [{"reason": "API_KEY_INVALID"}]}},
     "PROVIDER_AUTHENTICATION_FAILED", True, False),
    (429, {"error": {"type": "rate_limit_error"}}, "PROVIDER_RATE_LIMITED", True, True),
    # Google words a per-minute limit like an empty account; only the quota id tells them apart.
    (429, GEMINI_429("GenerateRequestsPerMinutePerProjectPerModel-FreeTier"), "PROVIDER_RATE_LIMITED", True, True),
    (429, GEMINI_429("GenerateRequestsPerDayPerProjectPerModel-FreeTier"), "PROVIDER_QUOTA_EXHAUSTED", True, False),
    (529, {"error": {"type": "overloaded_error"}}, "PROVIDER_UNAVAILABLE", True, True),
    (400, {"error": {"message": "This model's maximum context length is 128000 tokens"}}, "MODEL_CONTEXT_LIMIT_EXCEEDED", False, False),
    (404, {"error": {"message": "model not found"}}, "MODEL_NOT_AVAILABLE", True, False),
])
def test_error_bodies_are_classified_not_echoed(status, body, code, fallback_safe, retryable):
    transport = httpx.MockTransport(lambda r: httpx.Response(status, json=body))
    with pytest.raises(ProviderError) as info:
        run(OpenAIProvider("sk-k", 5, transport), stream=False)
    assert (info.value.code, info.value.fallback_safe, info.value.retryable) == (code, fallback_safe, retryable)
    assert "credit balance" not in info.value.message and "128000" not in info.value.message


def test_timeouts_are_not_fallback_safe():
    def handler(request):
        raise httpx.ReadTimeout("slow")

    with pytest.raises(ProviderError) as info:
        run(GeminiProvider("k" * 10, 5, httpx.MockTransport(handler)), stream=False)
    assert info.value.code == "PROVIDER_TIMEOUT" and not info.value.fallback_safe and not info.value.retryable


# ------------------------------------------------------ parameter rules
def test_openai_parameter_rules_per_model_family():
    bodies = []

    def handler(request):
        bodies.append(json.loads(request.content))
        return httpx.Response(200, json={"choices": [{"message": {"content": "x"}}], "usage": {}})

    t = httpx.MockTransport(handler)
    run(OpenAIProvider("sk-k", 5, t), stream=False, model="gpt-4o-mini")
    run(OpenAIProvider("sk-k", 5, t), stream=False, model="gpt-5.5")
    assert bodies[0]["temperature"] == 0.3 and bodies[0]["max_completion_tokens"] == 64 and "max_tokens" not in bodies[0]
    assert "temperature" not in bodies[1], "reasoning models only accept the default temperature"


def test_nvidia_uses_its_own_endpoint_and_offers_no_tools():
    seen = {}

    def handler(request):
        seen["url"] = str(request.url)
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, json={"choices": [{"message": {"content": "ok"}, "finish_reason": "stop"}],
                                         "usage": {"prompt_tokens": 3, "completion_tokens": 1, "total_tokens": 4}})

    res, _ = run(NvidiaProvider("nvapi-k", 5, httpx.MockTransport(handler)), stream=False, model="nvidia/x")
    assert seen["url"].startswith("https://integrate.api.nvidia.com/v1/")
    assert "tools" not in seen["body"] and seen["body"]["max_tokens"] == 64
    assert res.text == "ok" and res.usage.total_tokens == 4


def test_unknown_usage_stays_null():
    transport = httpx.MockTransport(lambda r: httpx.Response(200, json={"choices": [{"message": {"content": "x"}}]}))
    res, _ = run(OpenAIProvider("sk-k", 5, transport), stream=False)
    assert res.usage.input_tokens is None and res.usage.total_tokens is None


# ---------------------------------------------------- routing / fallback
class Scripted:
    """Fake adapter: raises or answers per call, records what it was given."""

    def __init__(self, name, script, api_key=None):
        self.name, self.script, self.api_key = name, list(script), api_key
        self.supports_tools, self.simulated, self.calls = True, False, 0

    async def complete(self, *, model, system, messages, tools, temperature, max_tokens, on_delta=None):
        self.calls += 1
        step = self.script.pop(0)
        if isinstance(step, ProviderError):
            raise step
        if on_delta:
            on_delta(step)
        return ProviderResponse(text=step, tool_calls=[], usage=Usage(5, 2), finish_reason="stop",
                                request_id=f"req-{self.name}", duration_ms=10, streamed=on_delta is not None)


def live_run(body, adapters, *, built=None, monkeypatch=None):
    def factory(name, settings, api_key=None):
        if built is not None:
            built.append((name, api_key))
        adapter = adapters.get(name)
        if adapter is None:
            raise ProviderError("PROVIDER_NOT_CONFIGURED", f"{name} not configured", fallback_safe=True)
        if isinstance(adapter, ProviderError):
            raise adapter
        adapter.api_key = api_key
        return adapter

    async def go():
        settings = get_settings()
        run_ = ExecutionRun(ExecutionRequest.model_validate(body), settings, provider_factory=factory)
        return [e async for e in run_.events()]

    return asyncio.run(go())


def routed(provider="anthropic", model="claude-haiku-5-5", fallback=("gemini", "gemini-2.5-flash"), **extra):
    body = payload("hello")
    body["routing"] = {"provider": provider, "model": model,
                       "fallback": {"provider": fallback[0], "model": fallback[1]} if fallback else None}
    body.update(extra)
    return body


@pytest.fixture
def fast_retries(monkeypatch):
    monkeypatch.setenv("ENGINE_PROVIDER_RETRY_CAP_S", "0")
    get_settings.cache_clear()


def test_quota_exhausted_falls_back_to_gemini_visibly(fast_retries):
    claude = Scripted("anthropic", [ProviderError("PROVIDER_QUOTA_EXHAUSTED", "no credits", fallback_safe=True)])
    gemini = Scripted("gemini", ["Gemini answer"])
    events = live_run(routed(), {"anthropic": claude, "gemini": gemini})
    result = events[-1]
    assert result["status"] == "completed" and result["output"]["text"] == "Gemini answer"
    assert result["provider"]["name"] == "gemini" and result["provider"]["requested"]["name"] == "anthropic"
    assert result["provider"]["fallback"]["reason"] == "PROVIDER_QUOTA_EXHAUSTED"
    assert any(e["type"] == "log" and e["event"] == "provider_fallback" for e in events)
    calls = [e["call"] for e in events if e["type"] == "model_call"]
    assert [(c["provider"], c["status"]) for c in calls] == [("anthropic", "failed"), ("gemini", "completed")]
    assert calls[0]["errorCode"] == "PROVIDER_QUOTA_EXHAUSTED" and calls[1]["fallbackReason"] == "PROVIDER_QUOTA_EXHAUSTED"
    # Only the successful call's usage counts.
    assert (result["metrics"]["inputTokens"], result["metrics"]["outputTokens"]) == (5, 2)
    assert [e["text"] for e in events if e["type"] == "delta"] == ["Gemini answer"]


def test_missing_key_falls_back_before_any_request(fast_retries):
    gemini = Scripted("gemini", ["ok"])
    events = live_run(routed(provider="openai", model="gpt-4o-mini"), {"gemini": gemini})
    assert events[-1]["status"] == "completed"
    assert events[-1]["provider"]["fallback"]["reason"] == "PROVIDER_NOT_CONFIGURED"


def test_rate_limits_are_retried_before_falling_back(fast_retries):
    claude = Scripted("anthropic", [ProviderError("PROVIDER_RATE_LIMITED", "429", retryable=True, fallback_safe=True),
                                    "Claude answer"])
    events = live_run(routed(), {"anthropic": claude, "gemini": Scripted("gemini", [])})
    assert events[-1]["provider"]["name"] == "anthropic" and events[-1]["provider"]["fallback"] is None
    assert any(e["type"] == "log" and e["event"] == "provider_retry" for e in events) and claude.calls == 2


def test_a_long_rate_limit_wait_goes_straight_to_the_fallback(fast_retries):
    limited = ProviderError("PROVIDER_RATE_LIMITED", "429", retryable=True, fallback_safe=True, retry_after_s=42)
    claude = Scripted("anthropic", [limited, "too early"])
    events = live_run(routed(), {"anthropic": claude, "gemini": Scripted("gemini", ["Gemini answer"])})
    assert events[-1]["provider"]["name"] == "gemini" and claude.calls == 1


def test_the_second_backup_answers_when_the_first_cannot(fast_retries):
    out = ProviderError("PROVIDER_QUOTA_EXHAUSTED", "no credits", fallback_safe=True)
    body = routed()
    body["routing"]["secondFallback"] = {"provider": "groq", "model": "openai/gpt-oss-120b"}
    adapters = {"anthropic": Scripted("anthropic", [out]), "gemini": Scripted("gemini", [out]), "groq": Scripted("groq", ["Groq answer"])}
    events = live_run(body, adapters)
    assert events[-1]["status"] == "completed" and events[-1]["provider"]["name"] == "groq"
    assert [a.calls for a in adapters.values()] == [1, 1, 1], "each model gets one turn"
    # A backup without a key is passed over.
    events = live_run(body, {"anthropic": Scripted("anthropic", [out]), "groq": Scripted("groq", ["Groq answer"])})
    assert events[-1]["provider"]["name"] == "groq"
    # When nobody can answer, the run fails with a reason instead of looping.
    events = live_run(body, {n: Scripted(n, [out]) for n in ("anthropic", "gemini", "groq")})
    assert events[-1]["status"] == "failed" and events[-1]["error"]["code"] == "PROVIDER_QUOTA_EXHAUSTED"


def test_a_stated_wait_is_respected_when_nothing_else_can_answer(fast_retries):
    limited = ProviderError("PROVIDER_RATE_LIMITED", "429", retryable=True, fallback_safe=True, retry_after_s=0.2)
    claude = Scripted("anthropic", [limited, "Claude answer"])
    events = live_run(routed(fallback=None), {"anthropic": claude})
    assert events[-1]["status"] == "completed" and claude.calls == 2
    assert any("in 0.2 s" in e["message"] for e in events if e["type"] == "log")


def test_timeouts_and_interrupted_streams_never_fall_back(fast_retries):
    for code in ("PROVIDER_TIMEOUT", "STREAM_INTERRUPTED", "INVALID_MODEL_PARAMETERS"):
        tries = 2 if code == "STREAM_INTERRUPTED" else 1  # half an answer is asked for once more
        gemini = Scripted("gemini", ["should not be used"])
        claude = Scripted("anthropic", [ProviderError(code, "x")] * tries)
        events = live_run(routed(), {"anthropic": claude, "gemini": gemini})
        assert claude.calls == tries
        assert events[-1]["type"] == "error" and events[-1]["error"]["code"] == code
        assert gemini.calls == 0


def test_a_silent_model_is_left_for_the_backup(fast_retries, monkeypatch):
    monkeypatch.setenv("ENGINE_PROVIDER_SILENCE_S", "0.1")
    get_settings.cache_clear()

    class Silent(Scripted):
        async def complete(self, **kw):
            self.calls += 1
            await asyncio.sleep(30)

    events = live_run(routed(), {"anthropic": Silent("anthropic", []), "gemini": Scripted("gemini", ["Gemini answer"])})
    assert events[-1]["status"] == "completed" and events[-1]["output"]["text"] == "Gemini answer"
    assert events[-1]["provider"]["fallback"]["reason"] == "PROVIDER_TIMEOUT"


def test_a_stream_that_stops_halfway_is_asked_again_in_full(fast_retries):
    claude = Scripted("anthropic", [ProviderError("STREAM_INTERRUPTED", "x"), "The whole answer"])
    events = live_run(routed(), {"anthropic": claude})
    assert events[-1]["output"]["text"] == "The whole answer" and claude.calls == 2


@pytest.mark.parametrize("adapter,chunk", [
    (GeminiProvider, {"candidates": [{"content": {"parts": [{"text": "half"}]}}]}),
    (OpenAIProvider, {"choices": [{"delta": {"content": "half"}}]}),
])
def test_a_stream_without_a_finish_reason_is_not_an_answer(adapter, chunk):
    transport = httpx.MockTransport(lambda r: httpx.Response(200, content=sse(chunk)))
    with pytest.raises(ProviderError) as info:
        run(adapter("k", 5, transport))
    assert info.value.code == "STREAM_INTERRUPTED"


def test_no_fallback_configured_returns_the_provider_error(fast_retries):
    claude = Scripted("anthropic", [ProviderError("PROVIDER_AUTHENTICATION_FAILED", "bad key", fallback_safe=True)])
    events = live_run(routed(fallback=None), {"anthropic": claude})
    assert events[-1]["error"]["code"] == "PROVIDER_AUTHENTICATION_FAILED"


def test_user_credentials_are_used_and_redacted(fast_retries):
    secret = "user-owned-key-0123456789"
    built: list = []

    class Echo(Scripted):
        async def complete(self, **kw):
            return ProviderResponse(text=f"the key is {secret}", tool_calls=[], usage=Usage(1, 1))

    events = live_run(routed(credentials={"anthropic": secret}), {"anthropic": Echo("anthropic", [])}, built=built)
    assert built[0] == ("anthropic", secret)
    assert events[-1]["provider"]["credentialSource"] == "user"
    assert secret not in json.dumps(events)


def test_credentials_payload_is_validated_without_echo():
    from fastapi.testclient import TestClient

    from app.main import app
    from tests.conftest import TOKEN

    body = routed(credentials={"evilcorp": "x" * 20})
    res = TestClient(app).post("/internal/v1/executions", json=body, headers={"x-engine-token": TOKEN})
    assert res.status_code == 422 and "x" * 20 not in res.text


# ------------------------------------------------------------- catalogue
def test_catalog_reports_provider_metadata_only():
    from app.providers.catalog import list_models

    def handler(request):
        assert request.headers["x-goog-api-key"] == "AQ.k-123456"
        return httpx.Response(200, json={"models": [
            {"name": "models/gemini-2.5-flash", "displayName": "Gemini 2.5 Flash", "inputTokenLimit": 1048576,
             "outputTokenLimit": 65536, "supportedGenerationMethods": ["generateContent", "streamGenerateContent"]},
        ]})

    res = asyncio.run(list_models("gemini", "AQ.k-123456", httpx.MockTransport(handler)))
    assert res["keyStatus"] == "valid"
    assert res["models"][0] == {"id": "gemini-2.5-flash", "displayName": "Gemini 2.5 Flash", "contextWindow": 1048576,
                                "maxOutputTokens": 65536, "textGeneration": True, "streaming": True}

    bad = asyncio.run(list_models("openai", "sk-bad-123", httpx.MockTransport(lambda r: httpx.Response(401, json={}))))
    assert bad == {"keyStatus": "invalid", "keyError": "PROVIDER_AUTHENTICATION_FAILED", "models": []}
    # Providers that do not report context windows keep them null.
    oa = asyncio.run(list_models("openai", "sk-ok-123", httpx.MockTransport(
        lambda r: httpx.Response(200, json={"data": [{"id": "gpt-4o-mini"}]}))))
    assert oa["models"][0]["contextWindow"] is None


def test_credential_validation_endpoint_never_echoes_key(monkeypatch):
    from fastapi.testclient import TestClient

    import app.api.execution_routes as routes
    from app.main import app
    from tests.conftest import TOKEN

    async def fake(provider, key, transport=None):
        return {"keyStatus": "invalid", "keyError": "PROVIDER_AUTHENTICATION_FAILED", "models": []}

    monkeypatch.setattr(routes, "list_models", fake)
    res = TestClient(app).post("/internal/v1/credentials/validate", json={"provider": "openai", "apiKey": "sk-user-secret-1"},
                               headers={"x-engine-token": TOKEN})
    assert res.status_code == 200 and res.json()["valid"] is False and "sk-user-secret-1" not in res.text
    unauth = TestClient(app).post("/internal/v1/credentials/validate", json={})
    assert unauth.status_code == 401


def test_empty_completion_is_reported_not_hidden(fast_retries):
    class Empty(Scripted):
        async def complete(self, **kw):
            self.calls += 1
            return ProviderResponse(text="", tool_calls=[], usage=Usage(27, 256), finish_reason="length",
                                    request_id="req-n", duration_ms=10, streamed=False)

    events = live_run(routed(provider="nvidia", model="nvidia/nemotron-3.5-lightning-30b-a3b", fallback=None),
                      {"nvidia": Empty("nvidia", [])})
    warn = [e for e in events if e["type"] == "log" and e["event"] == "empty_completion"]
    assert warn and warn[0]["level"] == "WARN" and "Max tokens" in warn[0]["message"]
    assert warn[0]["metadata"]["finishReason"] == "length"
