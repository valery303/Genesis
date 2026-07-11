"""Public entry point for authentication: login, logout, authenticated requests."""

from auth.session_manager import SessionManager
from auth.token_interceptor import TokenInterceptor


class AuthService:
    def __init__(self, session_manager: SessionManager, interceptor: TokenInterceptor):
        self.session_manager = session_manager
        self.interceptor = interceptor

    def login(self, user_id: str, token: str) -> None:
        self.session_manager.start_session(user_id, token)

    def logout(self, user_id: str) -> None:
        self.session_manager.clear(user_id)

    def authed_headers(self, user_id: str, headers: dict) -> dict:
        return self.interceptor.intercept(user_id, headers)
