"""Execution contract between the backend worker and the engine.

The engine validates every payload independently of the backend: unknown
fields are rejected, sizes are bounded and only supported execution types
are accepted.

`credentials` optionally carries the *runner's own* user-managed provider keys
(decrypted by the backend worker just before dispatch over the authenticated
internal channel). They are never echoed, logged or returned: validation
errors report locations only, and every emitted text is redacted with them.
"""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

SUPPORTED_EXECUTION_TYPES = ("agent_chat",)
TOOL_KEY_PATTERN = r"^[a-z0-9][a-z0-9_-]{0,63}$"


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)


class ModelConfig(Strict):
    modelProvider: str = Field(min_length=1, max_length=40)
    modelVariant: str = Field(min_length=1, max_length=80)
    temperature: float | None = Field(default=None, ge=0, le=2)
    maxTokens: int | None = Field(default=None, ge=1, le=32_000)
    responseFormat: str | None = Field(default=None, max_length=40)
    personality: str | None = Field(default=None, max_length=60)
    knowledge: str | None = Field(default=None, max_length=8_000)


class VersionPayload(Strict):
    id: str = Field(min_length=1, max_length=64)
    versionNumber: str = Field(min_length=1, max_length=32)
    systemPrompt: str = Field(min_length=1, max_length=20_000)
    modelConfig: ModelConfig


class AgentPayload(Strict):
    id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=140)


class ToolGrant(Strict):
    toolKey: str = Field(pattern=TOOL_KEY_PATTERN)


class ExecutionInput(Strict):
    message: str = Field(min_length=1, max_length=20_000)
    context: dict[str, Any] | None = None

    @field_validator("context")
    @classmethod
    def bounded_context(cls, value: dict[str, Any] | None) -> dict[str, Any] | None:
        if value is not None and len(str(value)) > 10_000:
            raise ValueError("context is too large (max 10 KB)")
        return value


class Limits(Strict):
    timeoutMs: int = Field(ge=1_000, le=600_000)
    maxSteps: int = Field(ge=3, le=100)
    maxToolCalls: int = Field(ge=0, le=50)
    maxOutputChars: int = Field(ge=100, le=1_000_000)


PROVIDER_NAMES = ("openai", "anthropic", "gemini", "nvidia", "groq", "openrouter")


class RoutingTarget(Strict):
    provider: Literal["openai", "anthropic", "gemini", "nvidia", "groq", "openrouter"]
    model: str = Field(min_length=1, max_length=120, pattern=r"^[A-Za-z0-9][A-Za-z0-9.:_/-]{0,119}$")


class Routing(RoutingTarget):
    """Resolved by the backend's model router. `fallback` is used only when the
    primary provider certainly produced nothing (no key, rejected key, no
    credits, rate limit or outage after bounded retries, model not offered)."""

    fallback: RoutingTarget | None = None
    # Tried once when `fallback` cannot answer either.
    secondFallback: RoutingTarget | None = None
    stream: bool = True


class ExecutionRequest(Strict):
    executionId: str = Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9-]+$")
    executionType: Literal["agent_chat"]
    agent: AgentPayload
    version: VersionPayload
    tools: list[ToolGrant] = Field(default_factory=list, max_length=50)
    input: ExecutionInput
    limits: Limits
    routing: Routing | None = None
    credentials: dict[str, str] | None = Field(default=None, repr=False)

    @field_validator("credentials")
    @classmethod
    def known_credentials(cls, value: dict[str, str] | None) -> dict[str, str] | None:
        if value is None:
            return None
        for provider, key in value.items():
            if provider not in PROVIDER_NAMES:
                raise ValueError("credentials may only name supported providers")
            if not isinstance(key, str) or not 8 <= len(key) <= 512:
                raise ValueError("credential values must be 8-512 characters")
        return value
