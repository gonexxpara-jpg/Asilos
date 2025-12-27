"""Distributed Lock Module.

Provides locking mechanisms for:
- Preventing duplicate trades
- Resource coordination
- Critical section protection

Note: This is an in-memory implementation.
For production, use Redis-based distributed locks.
"""
import logging
import asyncio
from typing import Optional
from datetime import datetime, timedelta
import uuid

logger = logging.getLogger(__name__)


class DistributedLock:
    """Distributed locking mechanism."""
    
    def __init__(self):
        """Initialize lock manager."""
        self._locks: dict = {}  # lock_name -> {owner, expires_at}
        self._asyncio_locks: dict = {}  # For async context managers
    
    def acquire(
        self,
        name: str,
        owner: str = None,
        ttl: int = 30
    ) -> bool:
        """Acquire a lock.
        
        Args:
            name: Lock name
            owner: Lock owner identifier
            ttl: Lock TTL in seconds
            
        Returns:
            True if lock acquired, False otherwise
        """
        owner = owner or str(uuid.uuid4())
        now = datetime.now()
        
        # Check if lock exists and is not expired
        if name in self._locks:
            lock_info = self._locks[name]
            if lock_info["expires_at"] > now:
                if lock_info["owner"] == owner:
                    # Extend lock
                    self._locks[name]["expires_at"] = now + timedelta(seconds=ttl)
                    return True
                return False
        
        # Acquire lock
        self._locks[name] = {
            "owner": owner,
            "expires_at": now + timedelta(seconds=ttl)
        }
        logger.debug(f"Lock acquired: {name} by {owner}")
        return True
    
    def release(self, name: str, owner: str = None) -> bool:
        """Release a lock.
        
        Args:
            name: Lock name
            owner: Lock owner (must match for release)
            
        Returns:
            True if released, False otherwise
        """
        if name not in self._locks:
            return True
        
        if owner and self._locks[name]["owner"] != owner:
            return False
        
        del self._locks[name]
        logger.debug(f"Lock released: {name}")
        return True
    
    def is_locked(self, name: str) -> bool:
        """Check if a resource is locked.
        
        Args:
            name: Lock name
            
        Returns:
            True if locked, False otherwise
        """
        if name not in self._locks:
            return False
        
        if self._locks[name]["expires_at"] <= datetime.now():
            del self._locks[name]
            return False
        
        return True
    
    async def async_acquire(
        self,
        name: str,
        timeout: float = 5.0
    ) -> bool:
        """Async lock acquisition with timeout.
        
        Args:
            name: Lock name
            timeout: Maximum wait time
            
        Returns:
            True if acquired within timeout
        """
        start = datetime.now()
        owner = str(uuid.uuid4())
        
        while True:
            if self.acquire(name, owner):
                return True
            
            if (datetime.now() - start).total_seconds() >= timeout:
                return False
            
            await asyncio.sleep(0.1)
    
    def get_lock_context(self, name: str):
        """Get async context manager for a lock.
        
        Args:
            name: Lock name
            
        Returns:
            Lock context manager
        """
        return LockContext(self, name)


class LockContext:
    """Async context manager for locks."""
    
    def __init__(self, lock_manager: DistributedLock, name: str):
        self.manager = lock_manager
        self.name = name
        self.owner = str(uuid.uuid4())
    
    async def __aenter__(self):
        acquired = await self.manager.async_acquire(self.name)
        if not acquired:
            raise TimeoutError(f"Could not acquire lock: {self.name}")
        return self
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        self.manager.release(self.name, self.owner)
        return False


# Convenience decorators
def with_lock(lock_name: str, lock_manager: DistributedLock = None):
    """Decorator to acquire lock before function execution."""
    def decorator(func):
        async def wrapper(*args, **kwargs):
            manager = lock_manager or DistributedLock()
            async with manager.get_lock_context(lock_name):
                return await func(*args, **kwargs)
        return wrapper
    return decorator
