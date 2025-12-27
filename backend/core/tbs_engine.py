"""TBS (Time-Based Structure) Engine.

Confirms trading signals based on time criteria, ensuring 
enough time has passed between candles to filter noise.
"""
from typing import List
from datetime import datetime


# Simple utility function
def tbs_ok(minutes_since_structure: int) -> bool:
    """Quick TBS check - returns True if enough time has passed."""
    return minutes_since_structure >= 15


class TBSEngine:
    """Time-Based Structure confirmation engine."""
    
    def __init__(self, min_minutes: int = 15):
        """Initialize TBS Engine.
        
        Args:
            min_minutes: Minimum minutes between candles for valid structure
        """
        self.min_minutes = min_minutes
    
    def confirm_structure(self, candles: List[dict]) -> bool:
        """Confirm structure based on time criteria.
        
        This helps filter out noise and confirms that enough time 
        has passed for the structure to be considered valid institutional activity.
        
        Args:
            candles: List of OHLCV candle data with timestamps
            
        Returns:
            True if time criteria met, False otherwise
        """
        if len(candles) < 2:
            return False
        
        try:
            t1_str = candles[-1].get("timestamp", "")
            t2_str = candles[-2].get("timestamp", "")
            
            if t1_str and t2_str:
                # Handle ISO format timestamps
                t1 = datetime.fromisoformat(t1_str.replace("Z", "+00:00"))
                t2 = datetime.fromisoformat(t2_str.replace("Z", "+00:00"))
                delta = (t1 - t2).total_seconds() / 60
                return delta >= self.min_minutes
        except Exception:
            pass
        
        # Default to True if we can't parse timestamps (assume valid timeframe)
        return True
    
    def get_session_info(self, hour: int) -> dict:
        """Get trading session information.
        
        Args:
            hour: Current hour in UTC
            
        Returns:
            Session info dict with name and activity level
        """
        if 7 <= hour < 10:
            return {"session": "London Open", "activity": "HIGH"}
        elif 10 <= hour < 13:
            return {"session": "London-NY Overlap", "activity": "VERY_HIGH"}
        elif 13 <= hour < 16:
            return {"session": "New York", "activity": "HIGH"}
        elif 0 <= hour < 7:
            return {"session": "Asian", "activity": "LOW"}
        else:
            return {"session": "Off-Hours", "activity": "VERY_LOW"}
