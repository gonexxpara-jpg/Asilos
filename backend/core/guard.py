"""Core Guard Module.

Enforces core domain security rules to prevent bypassing
the approval pipeline.
"""


class CoreGuard:
    """Guard to enforce core domain rules."""
    
    @staticmethod
    def enforce(signal):
        """Enforce that signal was properly approved.
        
        Args:
            signal: Trade signal dict
            
        Raises:
            Exception: If signal not approved (bypass attempt)
        """
        if not signal.get("approved"):
            raise Exception("CORE_BYPASS_ATTEMPT")
    
    @staticmethod
    def validate_source(signal, allowed_sources=None):
        """Validate signal source.
        
        Args:
            signal: Trade signal dict
            allowed_sources: List of allowed sources
            
        Raises:
            Exception: If source not allowed
        """
        allowed = allowed_sources or ["scanner", "manual", "copy"]
        if signal.get("source") not in allowed:
            raise Exception("INVALID_SIGNAL_SOURCE")
    
    @staticmethod
    def check_limits(user_id, daily_limit=10):
        """Check user trading limits.
        
        Args:
            user_id: User ID
            daily_limit: Max trades per day
            
        Returns:
            True if within limits
        """
        # Placeholder - would check DB in production
        return True
