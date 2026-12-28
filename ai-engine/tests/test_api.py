import json

from fastapi.testclient import TestClient

from app.api import execution_routes
from app.config import get_settings
from app.main import app
from tests.conftest import TOKEN, payload

client = TestClient(app)
H = {"X-Engine-Token": TOKEN}


def run(body, headers=H):
    res = client.post("/internal/v1/executions", json=body, headers=headers)
    events = [json.loads(line) for line in res.text.splitlines() if line.strip()] if res.status_code == 200 else []
    return res, events


def test_requires_internal_token():
    res, _ = run(payload(), headers={})
    assert res.status_code == 401
    res, _ = run(payload(), headers={"X-Engine-Token": "wrong" * 10})
    assert res.status_code == 401


def test_refuses_when_token_not_configured(monkeypatch):
    monkeypatch.setenv("ENGINE_INTERNAL_TOKEN", "short")
    get_settings.cache_clear()
    res, _ = run(payload())
    assert res.status_code == 503
    assert res.json()["detail"]["code"] == "ENGINE_NOT_CONFIGURED"


def test_rejects_unsupported_execution_type():
    res, _ = run(payload(executionType="python_script"))
    assert res.status_code == 400
    assert res.json()["error"]["code"] == "UNSUPPORTED_EXECUTION_TYPE"


def test_validation_errors_do_not_echo_values():
    body = payload()
    body["version"]["apiKey"] = "sk-proj-abcdefghijklmnopqrstuvwxyz"
    res, _ = run(body)
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "INVALID_PAYLOAD"
    assert "sk-proj" not in res.text


def test_rejects_oversized_payload():
    res = client.post("/internal/v1/executions", content=b"x" * 300_000,
                      headers={**H, "Content-Type": "application/json"})
    assert res.status_code == 413


def test_streams_ordered_events_ending_in_one_result():
    res, events = run(payload("hello there"))
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("application/x-ndjson")
    assert [e["seq"] for e in events] == list(range(1, len(events) + 1))
    terminal = [e for e in events if e["type"] in ("result", "error")]
    assert len(terminal) == 1 and events[-1] is terminal[0]
    result = events[-1]
    assert result["status"] == "completed"
    assert {k: result["provider"][k] for k in ("name", "model", "simulated")} == {
        "name": "mock", "model": "gpt-4o-mini", "simulated": True}
    assert result["provider"]["fallback"] is None
    assert result["output"]["text"].startswith("[mock provider]")
    assert result["metrics"]["inputTokens"] is None, "mock reports no usage; nothing invented"
    kinds = [e["step"]["stepType"] for e in events if e["type"] == "step_started"]
    assert kinds == ["validation", "llm", "output"]
    assert result["artifacts"][0]["mimeType"] == "text/markdown"


def test_duplicate_execution_id_is_refused():
    execution_routes.RUNNING["11111111-1111-4111-8111-111111111111"] = object()  # type: ignore[assignment]
    try:
        res, _ = run(payload())
        assert res.status_code == 409
        assert res.json()["error"]["code"] == "EXECUTION_ALREADY_RUNNING"
    finally:
        execution_routes.RUNNING.clear()


def test_capabilities_report_configuration_without_secrets(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "sk-proj-realkeyrealkeyrealkey123")
    get_settings.cache_clear()
    res = client.get("/internal/v1/capabilities", headers=H)
    assert res.status_code == 200
    assert res.json()["providers"]["openai"] is True
    assert "realkey" not in res.text
    assert client.get("/internal/v1/capabilities").status_code == 401


def test_cancel_unknown_execution_is_not_an_error():
    res = client.post("/internal/v1/executions/nope/cancel", headers=H)
    assert res.json() == {"executionId": "nope", "signalled": False}
