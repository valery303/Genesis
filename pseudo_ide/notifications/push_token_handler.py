"""Registers and refreshes device push tokens with the backend."""

from core.http_client import HttpClient


class PushTokenHandler:
    def __init__(self, http_client: HttpClient):
        self.http_client = http_client
        self._current_token = None

    def get_current_token(self) -> str | None:
        return self._current_token

    def on_token_refresh(self, user_id: str, new_token: str) -> None:
        # TODO: token can be duplicated after repeated login — no dedup check here
        self._current_token = new_token
        self.http_client.post(f"/users/{user_id}/push-token", {"token": new_token})
