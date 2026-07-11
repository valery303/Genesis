from __future__ import annotations

import json
import re

import httpx

from ...core import config
from ..errors import AIError


def is_configured() -> bool:
    """Ollama needs no API key — just a reachable local server."""
    try:
        response = httpx.get(f"{config.OLLAMA_HOST}/api/tags", timeout=2)
        return response.status_code == 200
    except httpx.HTTPError:
        return False


def _strip_code_fence(text: str) -> str:
    stripped = text.strip()
    match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", stripped, re.DOTALL)
    return match.group(1) if match else stripped


def _call(messages: list[dict], *, json_mode: bool, temperature: float) -> str:
    body: dict = {
        "model": config.OLLAMA_MODEL,
        "messages": messages,
        "stream": False,
        "options": {"temperature": temperature},
    }
    if json_mode:
        body["format"] = "json"

    try:
        response = httpx.post(
            f"{config.OLLAMA_HOST}/api/chat",
            json=body,
            timeout=config.OLLAMA_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        raise AIError(f"Ollama error {exc.response.status_code}: {exc.response.text[:300]}") from exc
    except httpx.HTTPError as exc:
        raise AIError(
            f"Could not reach Ollama at {config.OLLAMA_HOST} — is `ollama serve` running "
            f"and is model '{config.OLLAMA_MODEL}' pulled? ({exc})"
        ) from exc

    payload = response.json()
    try:
        return payload["message"]["content"]
    except (KeyError, TypeError) as exc:
        raise AIError(f"Unexpected Ollama response shape: {payload}") from exc


def generate_json(system_prompt: str, user_prompt: str, *, temperature: float = 0.4) -> dict:
    text = _call(
        [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        json_mode=True,
        temperature=temperature,
    )
    try:
        return json.loads(_strip_code_fence(text))
    except json.JSONDecodeError as exc:
        raise AIError(f"Model returned invalid JSON: {text[:300]}") from exc


def generate_chat_reply(system_prompt: str, history: list[dict], message: str, *, temperature: float = 0.6) -> str:
    messages = [{"role": "system", "content": system_prompt}]
    messages += [{"role": turn["role"], "content": turn["text"]} for turn in history]
    messages.append({"role": "user", "content": message})
    return _call(messages, json_mode=False, temperature=temperature).strip()
