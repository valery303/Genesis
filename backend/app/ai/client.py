from __future__ import annotations

from ..core import config
from .errors import AIError
from .providers import ollama, openrouter


_PROVIDERS = {"ollama": ollama, "openrouter": openrouter}


def _provider():
    try:
        return _PROVIDERS[config.AI_PROVIDER]
    except KeyError:
        raise AIError(
            f"Unknown AI_PROVIDER '{config.AI_PROVIDER}' — expected one of {sorted(_PROVIDERS)}"
        ) from None


def is_configured() -> bool:
    return _provider().is_configured()


def generate_json(system_prompt: str, user_prompt: str, *, temperature: float = 0.4) -> dict:
    return _provider().generate_json(system_prompt, user_prompt, temperature=temperature)


def generate_chat_reply(system_prompt: str, history: list[dict], message: str, *, temperature: float = 0.6) -> str:
    return _provider().generate_chat_reply(system_prompt, history, message, temperature=temperature)
