"""Provider selection and model-name mapping.

The backend's model router normally sends a resolved native model id. Older
payloads carry a studio display name, which is mapped here; unknown names are
rejected rather than guessed.
"""

import re

from app.config import Settings
from app.providers.anthropic_adapter import AnthropicProvider
from app.providers.base import Provider, ProviderError
from app.providers.gemini_adapter import GeminiProvider
from app.providers.mock import MockProvider
from app.providers.openai_adapter import GroqProvider, NvidiaProvider, OpenAIProvider, OpenRouterProvider

PROVIDERS = ("openai", "anthropic", "gemini", "nvidia", "groq", "openrouter")
LABELS = {
    "openai": "OpenAI",
    "anthropic": "Anthropic",
    "gemini": "Gemini",
    "nvidia": "NVIDIA",
    "groq": "Groq",
    "openrouter": "OpenRouter",
}

MODEL_IDS: dict[str, dict[str, str]] = {
    "gemini": {"gemini 2.5 flash": "gemini-2.5-flash", "gemini 2.5 pro": "gemini-2.5-pro",
               "gemini 2.5 flash-lite": "gemini-2.5-flash-lite"},
    "openai": {"gpt-4o": "gpt-4o", "gpt-4o mini": "gpt-4o-mini", "gpt-4.1": "gpt-4.1", "gpt-4.1 mini": "gpt-4.1-mini"},
    "anthropic": {
        "claude opus 5.5": "claude-opus-5-5",
        "claude sonnet 5.5": "claude-sonnet-5-5",
        "claude haiku 5.5": "claude-haiku-5-5",
        # Earlier studio names; their model ids are retired, so they map to the current equivalents.
        "claude 3.7 sonnet": "claude-sonnet-5-5",
        "claude 3.5 haiku": "claude-haiku-5-5",
    },
    "nvidia": {"nemotron 3.5 lightning": "nvidia/nemotron-3.5-lightning-30b-a3b"},
    "groq": {},
    "openrouter": {},
}
NATIVE_ID = re.compile(r"^[a-z0-9][a-z0-9._-]{1,79}$")
NVIDIA_ID = re.compile(r"^[a-z0-9][a-z0-9._-]{0,39}/[a-z0-9][a-z0-9.:_-]{0,79}$")
UNSUPPORTED = {"local model", "custom model"}


def normalise_provider(name: str) -> str:
    return name.strip().lower()


def resolve_model(provider: str, variant: str) -> str:
    key = normalise_provider(provider)
    if key in UNSUPPORTED:
        raise ProviderError("UNSUPPORTED_PROVIDER", f"Provider '{provider}' is not supported by this runtime yet")
    if key not in MODEL_IDS:
        raise ProviderError("UNSUPPORTED_PROVIDER", f"Unknown model provider '{provider}'")
    mapped = MODEL_IDS[key].get(variant.strip().lower())
    if mapped:
        return mapped
    native = variant.strip()
    # Groq uses both forms: 'openai/gpt-oss-120b' and 'allam-2-7b'.
    slash = key in ("nvidia", "openrouter", "groq") and NVIDIA_ID.match(native)
    plain = key not in ("nvidia", "openrouter") and NATIVE_ID.match(native)
    if slash or plain:
        return native
    raise ProviderError("MODEL_NOT_AVAILABLE", f"Model '{variant}' is not available for {LABELS[key]}")


def server_key(provider: str, settings: Settings) -> str:
    return {
        "openai": settings.openai_api_key,
        "anthropic": settings.anthropic_api_key,
        "gemini": settings.gemini_api_key,
        "nvidia": settings.nvidia_api_key,
        "groq": settings.groq_api_key,
        "openrouter": settings.openrouter_api_key,
    }.get(normalise_provider(provider), "")


def get_provider(provider: str, settings: Settings, api_key: str | None = None) -> Provider:
    """Builds an adapter. `api_key` is a user-managed credential; otherwise the
    server-managed key is used. Mock mode never calls a provider."""
    key = normalise_provider(provider)
    if settings.engine_provider_mode == "mock":
        if not settings.mock_allowed:
            raise ProviderError("MOCK_PROVIDER_FORBIDDEN", "The mock provider is disabled in production")
        return MockProvider()
    if key not in PROVIDERS:
        raise ProviderError("UNSUPPORTED_PROVIDER", f"Provider '{provider}' is not supported by this runtime yet")
    secret = api_key or server_key(key, settings)
    if not secret:
        raise ProviderError("PROVIDER_NOT_CONFIGURED", f"{LABELS[key]} is not configured on this server",
                            fallback_safe=True)
    timeout = settings.engine_provider_timeout_s
    cls = {"openai": OpenAIProvider, "anthropic": AnthropicProvider, "gemini": GeminiProvider,
           "nvidia": NvidiaProvider, "groq": GroqProvider, "openrouter": OpenRouterProvider}[key]
    return cls(secret, timeout)
