import asyncio

import pytest

from app.config import get_settings
from app.execution.runner import ExecutionRun
from app.execution.schemas import ExecutionRequest
from app.tools import calculator
from tests.conftest import payload


def collect(body, before_events=None):
    async def go():
        run = ExecutionRun(ExecutionRequest.model_validate(body), get_settings())
        events = []
        async for event in run.events():
            events.append(event)
            if before_events:
                before_events(run, event)
        return events

    return asyncio.run(go())


def terminal(events):
    return events[-1]


def test_calculator_tool_runs_only_when_granted():
    granted = collect(payload("calc: (2 + 3) * 4", tools=[{"toolKey": "calculator"}]))
    result = terminal(granted)
    assert result["status"] == "completed"
    assert "20" in result["output"]["text"]
    assert result["metrics"]["toolCallCount"] == 1
    tool_steps = [e for e in granted if e["type"] == "step_finished" and e["step"]["metadata"].get("tool") == "calculator"]
    assert tool_steps and tool_steps[0]["step"]["status"] == "completed"

    not_granted = collect(payload("calc: (2 + 3) * 4"))
    assert terminal(not_granted)["metrics"]["toolCallCount"] == 0


def test_model_cannot_invoke_unregistered_tools_by_name():
    events = collect(payload("__mock_bad_tool", tools=[{"toolKey": "calculator"}]))
    rejected = [e for e in events if e["type"] == "step_finished" and e["step"]["error"]
                and e["step"]["error"]["code"] == "TOOL_NOT_PERMITTED"]
    assert len(rejected) == 1
    assert any(e["type"] == "log" and e["event"] == "tool_rejected" for e in events)


def test_unsupported_granted_tools_are_reported_not_used():
    events = collect(payload("hi", tools=[{"toolKey": "web-search"}, {"toolKey": "code-exec"}]))
    assert terminal(events)["unavailableTools"] == ["web-search", "code-exec"]
    assert any(e["type"] == "log" and e["event"] == "tools_unavailable" for e in events)


def test_tool_call_limit_is_enforced():
    body = payload("calc: 1+1", tools=[{"toolKey": "calculator"}])
    body["limits"]["maxToolCalls"] = 0
    result = terminal(collect(body))
    assert result["type"] == "error"
    assert result["error"]["code"] == "TOOL_CALL_LIMIT_EXCEEDED"


def test_timeout_produces_timed_out_with_diagnostics():
    body = payload("__mock_sleep:3000")
    body["limits"]["timeoutMs"] = 1000
    events = collect(body)
    result = terminal(events)
    assert result["status"] == "timed_out"
    assert result["error"]["code"] == "EXECUTION_TIMEOUT"
    assert any(e["type"] == "step_finished" and e["step"]["status"] == "timed_out" for e in events)


def test_cancellation_stops_a_running_model_call():
    def cancel_when_model_called(run, event):
        if event["type"] == "log" and event["event"] == "provider_request":
            run.cancel_event.set()

    events = collect(payload("__mock_sleep:5000"), cancel_when_model_called)
    result = terminal(events)
    assert result["status"] == "cancelled"
    assert result["error"]["code"] == "EXECUTION_CANCELLED"


def test_output_is_bounded_and_redacted():
    body = payload("x" * 400)
    body["limits"]["maxOutputChars"] = 100
    result = terminal(collect(body))
    assert result["output"]["truncated"] is True
    assert len(result["output"]["text"]) == 100

    leaked = terminal(collect(payload("__mock_secret")))
    assert "sk-test" not in leaked["output"]["text"]
    assert "[REDACTED]" in leaked["output"]["text"]


def test_provider_errors_are_safe_and_terminal():
    result = terminal(collect(payload("__mock_fail")))
    assert result["status"] == "failed"
    assert result["error"]["code"] == "PROVIDER_ERROR"


def test_provider_not_configured_in_live_mode(monkeypatch):
    monkeypatch.setenv("ENGINE_PROVIDER_MODE", "live")
    get_settings.cache_clear()
    result = terminal(collect(payload()))
    assert result["error"]["code"] == "PROVIDER_NOT_CONFIGURED"
    assert result["metrics"]["inputTokens"] is None


def test_unsupported_providers_and_models_are_rejected():
    body = payload()
    body["version"]["modelConfig"]["modelProvider"] = "Local Model"
    assert terminal(collect(body))["error"]["code"] == "UNSUPPORTED_PROVIDER"
    body = payload()
    body["version"]["modelConfig"]["modelVariant"] = "Totally Made Up Model!"
    assert terminal(collect(body))["error"]["code"] == "MODEL_NOT_AVAILABLE"


def test_mock_provider_is_refused_in_production(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    get_settings.cache_clear()
    assert terminal(collect(payload()))["error"]["code"] == "MOCK_PROVIDER_FORBIDDEN"


def test_logs_are_redacted():
    events = collect(payload("hello"))
    for e in events:
        assert "sk-" not in str(e)


@pytest.mark.parametrize("expr", ["__import__('os').system('ls')", "open('x')", "a + 1", "(1).real", "9**999999", "1/0", "[1]"])
def test_calculator_rejects_anything_but_arithmetic(expr):
    with pytest.raises(calculator.CalculatorError):
        calculator.evaluate(expr)


def test_calculator_arithmetic():
    assert calculator.evaluate("2 ** 10 - 4 / 2") == "1022"
    assert calculator.evaluate("-(3 % 2)") == "-1"
