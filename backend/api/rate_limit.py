"""Rate Limiter Module.

Provides rate limiting functionality to protect API endpoints:
- Request rate limiting
- Endpoint-specific limits
- User-based throttling
- IP-based throttling
"""
import logging
import time
from typing import Dict, Optional
from datetime import datetime, timedelta
from functools import wraps

logger = logging.getLogger(__name__)

# Try to import redis
try:
    import redis
    r = redis.Redis()
    REDIS_AVAILABLE = True
except ImportError:
    REDIS_AVAILABLE = False
    r = None


# Simple rate limit function
def rate_limit(key, limit=60):
    """Rate limit by key using sliding window.
    
    Args:
        key: Rate limit key (e.g., user_id, ip)
        limit: Max requests per minute (default 60)
        
    Raises:
        Exception: If rate limit exceeded
    """
    if not REDIS_AVAILABLE or not r:
        return  # Skip if Redis not available
    
    now = int(time.time())
    bucket = f"rate:{key}:{now//60}"
    
    count = r.incr(bucket)
    r.expire(bucket, 60)
    
    if count > limit:
        raise Exception("RATE_LIMIT_EXCEEDED")


class RateLimiter:
    """API rate limiter."""
    
    # Default rate limits (requests per minute)
    DEFAULT_LIMITS = {
        "default": 60,
        "auth": 10,
        "trading": 30,
        "data": 100,
        "admin": 120
    }
    
    def __init__(self, custom_limits: Dict[str, int] = None):
        """Initialize Rate Limiter.
        
        Args:
            custom_limits: Custom endpoint limits
        """
        self.limits = {**self.DEFAULT_LIMITS, **(custom_limits or {})}
        self._requests: Dict[str, list] = {}  # key -> list of timestamps
    
    def _get_key(self, identifier: str, endpoint: str) -> str:
        """Generate rate limit key."""
        return f"{identifier}:{endpoint}"
    
    def _clean_old_requests(self, key: str, window: int = 60):
        """Remove requests outside the time window."""
        if key not in self._requests:
            return
        
        cutoff = datetime.now() - timedelta(seconds=window)
        self._requests[key] = [
            ts for ts in self._requests[key]
            if ts > cutoff
        ]
    
    def check(
        self,
        identifier: str,
        endpoint: str = "default",
        window: int = 60
    ) -> Dict:
        """Check if request is allowed under rate limit.
        
        Args:
            identifier: User ID, IP address, or API key
            endpoint: Endpoint category
            window: Time window in seconds
            
        Returns:
            Rate limit status
        """
        key = self._get_key(identifier, endpoint)
        limit = self.limits.get(endpoint, self.limits["default"])
        
        # Clean old requests
        self._clean_old_requests(key, window)
        
        # Initialize if needed
        if key not in self._requests:
            self._requests[key] = []
        
        current_count = len(self._requests[key])
        
        if current_count >= limit:
            # Calculate reset time
            if self._requests[key]:
                oldest = min(self._requests[key])
                reset_at = oldest + timedelta(seconds=window)
            else:
                reset_at = datetime.now() + timedelta(seconds=window)
            
            return {
                "allowed": False,
                "limit": limit,
                "remaining": 0,
                "reset_at": reset_at.isoformat(),
                "retry_after": max(0, (reset_at - datetime.now()).total_seconds())
            }
        
        # Request allowed, record it
        self._requests[key].append(datetime.now())
        
        return {
            "allowed": True,
            "limit": limit,
            "remaining": limit - current_count - 1,
            "reset_at": None
        }
    
    def get_usage(
        self,
        identifier: str,
        endpoint: str = "default"
    ) -> Dict:
        """Get current rate limit usage.
        
        Args:
            identifier: User ID or IP
            endpoint: Endpoint category
            
        Returns:
            Usage statistics
        """
        key = self._get_key(identifier, endpoint)
        self._clean_old_requests(key)
        
        limit = self.limits.get(endpoint, self.limits["default"])
        current = len(self._requests.get(key, []))
        
        return {
            "limit": limit,
            "used": current,
            "remaining": max(0, limit - current),
            "percentage": round(current / limit * 100, 1) if limit > 0 else 0
        }
    
    def reset(self, identifier: str, endpoint: str = None):
        """Reset rate limit for an identifier.
        
        Args:
            identifier: User ID or IP
            endpoint: Specific endpoint (or all if None)
        """
        if endpoint:
            key = self._get_key(identifier, endpoint)
            self._requests.pop(key, None)
        else:
            # Reset all endpoints for this identifier
            keys_to_remove = [
                k for k in self._requests
                if k.startswith(f"{identifier}:")
            ]
            for key in keys_to_remove:
                del self._requests[key]
    
    def set_limit(self, endpoint: str, limit: int):
        """Set custom limit for an endpoint.
        
        Args:
            endpoint: Endpoint category
            limit: Requests per minute
        """
        self.limits[endpoint] = limit
    
    def get_headers(self, check_result: Dict) -> Dict:
        """Get rate limit headers for response.
        
        Args:
            check_result: Result from check()
            
        Returns:
            Headers dict
        """
        headers = {
            "X-RateLimit-Limit": str(check_result["limit"]),
            "X-RateLimit-Remaining": str(check_result["remaining"])
        }
        
        if check_result.get("reset_at"):
            headers["X-RateLimit-Reset"] = check_result["reset_at"]
        
        if check_result.get("retry_after"):
            headers["Retry-After"] = str(int(check_result["retry_after"]))
        
        return headers


# Rate limiting decorator
def rate_limit(endpoint: str = "default", limiter: RateLimiter = None):
    """Decorator to apply rate limiting to endpoints.
    
    Usage:
        @rate_limit("trading")
        async def trade_endpoint(...):
            ...
    """
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            # Get user identifier from kwargs or args
            user_id = kwargs.get("user_id") or kwargs.get("user", {}).get("id")
            identifier = user_id or "anonymous"
            
            _limiter = limiter or RateLimiter()
            result = _limiter.check(identifier, endpoint)
            
            if not result["allowed"]:
                return {
                    "success": False,
                    "error": "Rate limit exceeded",
                    "retry_after": result["retry_after"]
                }
            
            return await func(*args, **kwargs)
        return wrapper
    return decorator
