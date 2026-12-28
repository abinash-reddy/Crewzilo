import pytest

from app.config import get_settings

TOKEN = "t" * 40


@pytest.fixture(autouse=True)
def engine_env(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("ENGINE_INTERNAL_TOKEN", TOKEN)
    monkeypatch.setenv("ENGINE_PROVIDER_MODE", "mock")
    for key in ("OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "NVIDIA_API_KEY"):
        monkeypatch.setenv(key, "")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def payload(message: str = "hello", **overrides):
    body = {
        "executionId": "11111111-1111-4111-8111-111111111111",
        "executionType": "agent_chat",
        "agent": {"id": "a1", "name": "Helper"},
        "version": {
            "id": "v1",
            "versionNumber": "1.0.0",
            "systemPrompt": "You are a careful assistant.",
            "modelConfig": {"modelProvider": "OpenAI", "modelVariant": "GPT-4o Mini", "responseFormat": "Markdown"},
        },
        "tools": [],
        "input": {"message": message},
        "limits": {"timeoutMs": 10_000, "maxSteps": 10, "maxToolCalls": 3, "maxOutputChars": 5_000},
    }
    body.update(overrides)
    return body
