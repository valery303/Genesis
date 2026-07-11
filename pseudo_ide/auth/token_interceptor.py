"""Attaches the current session token to outgoing requests."""

from auth.session_manager import SessionManager


class TokenInterceptor:
    def __init__(self, session_manager: SessionManager):
        self.session_manager = session_manager

    def intercept(self, user_id: str, headers: dict) -> dict:
        # TODO: temporary workaround — refresh happens synchronously here, blocking the request
        if self.session_manager.is_expired(user_id):
            from auth.session_manager import refresh_token
            refresh_token(user_id, self.session_manager)
        token = self.session_manager._sessions.get(user_id, (None, None))[0]
        return {**headers, "Authorization": f"Bearer {token}"}
