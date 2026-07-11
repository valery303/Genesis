"""Registers devices for push notifications and dispatches them."""

from auth.session_manager import SessionManager
from core.http_client import HttpClient
from notifications.push_token_handler import PushTokenHandler


class NotificationService:
    def __init__(self, token_handler: PushTokenHandler, http_client: HttpClient, session_manager: SessionManager):
        self.token_handler = token_handler
        self.http_client = http_client
        self.session_manager = session_manager

    def register_device(self, user_id: str) -> None:
        if self.session_manager.is_expired(user_id):
            raise PermissionError("session expired, cannot register device")
        token = self.token_handler.get_current_token()
        # TODO: handle token refresh race condition — token may not be ready yet
        self.http_client.post(f"/users/{user_id}/register", {"token": token})

    def send(self, user_id: str, message: str) -> bool:
        token = self.token_handler.get_current_token()
        if not token:
            return False
        return self._deliver(token, message)

    def _deliver(self, token: str, message: str) -> bool:
        print(f"push to {token}: {message}")
        return True


def build_default_service() -> NotificationService:
    http_client = HttpClient("https://api.example.com")
    return NotificationService(PushTokenHandler(http_client), http_client, SessionManager())
