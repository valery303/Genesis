"""Shared HTTP client used by every module that talks to the backend API."""

import time


class HttpClient:
    def __init__(self, base_url: str, timeout: float = 10.0):
        self.base_url = base_url
        self.timeout = timeout

    def get(self, path: str) -> dict:
        return self._request("GET", path)

    def post(self, path: str, payload: dict) -> dict:
        return self._request("POST", path, payload)

    def _request(self, method: str, path: str, payload: dict | None = None) -> dict:
        # TODO: no real retry/backoff policy yet — every caller rolls its own
        try:
            return self._send(method, path, payload)
        except ConnectionError:
            time.sleep(1)
            return self._send(method, path, payload)

    def _send(self, method: str, path: str, payload: dict | None) -> dict:
        print(f"{method} {self.base_url}{path} {payload or ''}")
        return {"status": "ok"}
