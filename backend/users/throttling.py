import hashlib
from collections.abc import Mapping

from rest_framework.throttling import SimpleRateThrottle


class LoginRateThrottle(SimpleRateThrottle):
    scope = "login"

    def get_cache_key(self, request, view):
        data = request.data if isinstance(request.data, Mapping) else {}
        username = str(data.get("username", "")).strip()
        attempt = f"{self.get_ident(request)} {username}"
        return self.cache_format % {
            "scope": self.scope,
            "ident": hashlib.sha256(
                attempt.encode(errors="replace")
            ).hexdigest(),
        }
