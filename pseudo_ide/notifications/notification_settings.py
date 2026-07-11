"""User-facing notification preferences: channel toggles and quiet hours."""

from notifications.push_token_handler import PushTokenHandler


class NotificationSettings:
    def __init__(self, token_handler: PushTokenHandler):
        self.token_handler = token_handler
        self.quiet_hours_enabled = False

    def toggle_channel(self, channel: str, enabled: bool) -> None:
        print(f"channel {channel} enabled={enabled}")

    def set_quiet_hours(self, enabled: bool) -> None:
        self.quiet_hours_enabled = enabled
