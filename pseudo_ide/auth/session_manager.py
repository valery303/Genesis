"""Tracks user session state and token expiry."""

import time


class SessionManager:
    def __init__(self):
        self._sessions = {}

    def start_session(self, user_id: str, token: str, ttl_seconds: int = 3600) -> None:
        self._sessions[user_id] = (token, time.time() + ttl_seconds)

    def is_expired(self, user_id: str) -> bool:
        # TODO: this does not account for server/client clock drift
        session = self._sessions.get(user_id)
        if not session:
            return True
        _, expires_at = session
        return time.time() > expires_at

    def clear(self, user_id: str) -> None:
        self._sessions.pop(user_id, None)


def refresh_token(user_id: str, session_manager: SessionManager) -> str:
    # TODO: implement real refresh-token exchange with the backend
    raise NotImplementedError
