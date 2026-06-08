from __future__ import annotations

from fastapi import Request
from slowapi import Limiter


def _get_ip(request: Request) -> str:
    if request.client:
        return request.client.host
    return "127.0.0.1"


limiter = Limiter(key_func=_get_ip, default_limits=["60/minute"])
