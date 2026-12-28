"""Engine settings. Server-managed provider credentials are read from the
server environment only and are never returned. User-managed credentials may
arrive per run from the backend (internal channel) and are redacted."""

from functools import lru_cache
from typing import Literal

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", populate_by_name=True)

    app_env: Literal["development", "test", "production"] = "development"
    port: int = 8000
    log_level: str = "info"

    # Backend -> engine authentication (shared secret, >= 32 chars).
    engine_internal_token: str = Field(default="", repr=False)

    # "live": real provider adapters (need API keys).
    # "mock": deterministic, clearly labelled mock provider. Refused in production.
    engine_provider_mode: Literal["live", "mock"] = Field(
        default="live", validation_alias=AliasChoices("ENGINE_PROVIDER_MODE", "AI_PROVIDER_MODE")
    )

    openai_api_key: str = Field(default="", repr=False)
    anthropic_api_key: str = Field(default="", repr=False)
    gemini_api_key: str = Field(default="", repr=False)
    nvidia_api_key: str = Field(default="", repr=False)
    groq_api_key: str = Field(default="", repr=False)
    openrouter_api_key: str = Field(default="", repr=False)
    # Bounded in-engine retries for rate limits / provider outages (never for timeouts).
    engine_provider_max_retries: int = 2
    engine_provider_retry_cap_s: float = 8.0
    # A longer wait than this goes to the backup model instead, when there is one.
    engine_provider_wait_before_fallback_s: float = 2.5

    # Hard caps. Per-execution limits from the backend are clamped to these.
    engine_max_concurrent: int = 4
    engine_max_request_bytes: int = 262_144
    engine_max_timeout_ms: int = 120_000
    # A model that sends nothing for this long is left for a backup, when the run has one.
    engine_provider_silence_s: float = 20
    engine_max_steps: int = 40
    engine_max_tool_calls: int = 20
    engine_max_output_chars: int = 50_000
    engine_provider_timeout_s: float = 60.0

    @property
    def token_configured(self) -> bool:
        return len(self.engine_internal_token) >= 32

    @property
    def mock_allowed(self) -> bool:
        return self.engine_provider_mode == "mock" and self.app_env in ("development", "test")


@lru_cache
def get_settings() -> Settings:
    return Settings()
