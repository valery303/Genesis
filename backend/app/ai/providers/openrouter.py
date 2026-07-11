from __future__ import annotations

import json
import re

import httpx

from ...core import config
from ..errors import AIError


_OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"


def is_configured() -> bool:
    return bool(config.OPENROUTER_API_KEY)


def _strip_code_fence(text: str) -> str:
    stripped = text.strip()
    match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", stripped, re.DOTALL)
    return match.group(1) if match else stripped


def _call(messages: list[dict], *, json_mode: bool, temperature: float) -> str:
    if not is_configured():
        raise AIError("OPENROUTER_API_KEY is not configured")

    body: dict = {
        "model": config.OPENROUTER_MODEL,
        "messages": messages,
        "temperature": temperature,
    }
    if json_mode:
        body["response_format"] = {"type": "json_object"}

    try:
        response = httpx.post(
            _OPENROUTER_URL,
            headers={
                "Authorization": f"Bearer {config.OPENROUTER_API_KEY}",
                "HTTP-Referer": "https://kodik.ru",
                "X-Title": "AI Planner for Developers",
            },
            json=body,
            timeout=config.OPENROUTER_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        raise AIError(f"OpenRouter API error {exc.response.status_code}: {exc.response.text[:300]}") from exc
    except httpx.HTTPError as exc:
        raise AIError(f"OpenRouter API request failed: {exc}") from exc

    payload = response.json()
    try:
        return payload["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as exc:
        raise AIError(f"Unexpected OpenRouter response shape: {payload}") from exc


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
