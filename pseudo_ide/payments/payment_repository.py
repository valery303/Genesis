"""Handles payment charges and retries against the payments API."""

import time

from auth.session_manager import SessionManager
from core.http_client import HttpClient


class PaymentRepository:
    def __init__(self, http_client: HttpClient, session_manager: SessionManager):
        self.http_client = http_client
        self.session_manager = session_manager

    def charge(self, user_id: str, amount_cents: int) -> bool:
        if self.session_manager.is_expired(user_id):
            raise PermissionError("session expired, cannot charge")
        try:
            self.http_client.post("/payments/charge", {"user_id": user_id, "amount": amount_cents})
            return True
        except ConnectionError:
            # TODO: retry logic duplicated here and in HttpClient — unify them
            return self.retry(user_id, amount_cents)

    def retry(self, user_id: str, amount_cents: int, attempts: int = 3) -> bool:
        for _ in range(attempts):
            time.sleep(1)
            try:
                self.http_client.post("/payments/charge", {"user_id": user_id, "amount": amount_cents})
                return True
            except ConnectionError:
                continue
        # TODO: no dead-letter queue — failed charges are silently dropped
        return False
