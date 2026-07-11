"""Loads and exposes the current user's profile data to the UI."""

from auth.session_manager import SessionManager


class ProfileViewModel:
    def __init__(self, session_manager: SessionManager):
        self.session_manager = session_manager
        self.profile = None

    def load_profile(self, user_id: str) -> dict:
        if self.session_manager.is_expired(user_id):
            raise PermissionError("session expired")
        self.profile = {"user_id": user_id, "display_name": "User"}
        return self.profile
