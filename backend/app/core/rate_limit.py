"""Small in-process sliding-window rate limiter for sensitive endpoints.

Production note: when running multiple workers, replace this with a shared
Redis-backed limiter. This implementation is intentionally dependency-free.
"""

import threading
import time
from collections import defaultdict, deque

from app.core.errors import RateLimitError


class SlidingWindowRateLimiter:
    def __init__(self) -> None:
        self._events: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str, limit: int, window_seconds: int = 60) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._events[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                retry_after = max(1, int(window_seconds - (now - bucket[0])))
                raise RateLimitError(f"Too many requests. Retry in {retry_after} seconds.")
            bucket.append(now)

    def reset(self) -> None:
        with self._lock:
            self._events.clear()


rate_limiter = SlidingWindowRateLimiter()
