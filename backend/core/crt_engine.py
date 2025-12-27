"""CRT (Candle Range Theory) Displacement Engine.

Detects institutional displacement candles - large candles that 
indicate significant institutional activity and momentum.
"""
from typing import List, Dict, Optional


class CRTEngine:
    """CRT Displacement detection engine."""
    
    def __init__(self, lookback: int = 5, multiplier: float = 1.5):
        """Initialize CRT Engine.
        
        Args:
            lookback: Number of candles to look back for average range calculation
            multiplier: Range multiplier threshold for displacement detection
        """
        self.lookback = lookback
        self.multiplier = multiplier
    
    def detect_displacement(self, candles: List[dict]) -> Optional[Dict]:
        """Detect institutional displacement candle.
        
        A displacement candle has significantly larger range than 
        the average of recent candles, indicating strong institutional flow.
        
        Args:
            candles: List of OHLCV candle data
            
        Returns:
            Displacement info dict or None if no displacement detected
        """
        if len(candles) < self.lookback + 1:
            return None
        
        # Calculate average range of previous candles
        ranges = [abs(c["high"] - c["low"]) for c in candles[-self.lookback-1:-1]]
        avg_range = sum(ranges) / len(ranges) if ranges else 0
        
        if avg_range == 0:
            return None
        
        last = candles[-1]
        last_range = abs(last["high"] - last["low"])
        
        # Check if last candle range is significantly larger than average
        if last_range >= avg_range * self.multiplier:
            return {
                "direction": "BULLISH" if last["close"] > last["open"] else "BEARISH",
                "range": round(last_range, 5),
                "avg_range": round(avg_range, 5),
                "multiplier": round(last_range / avg_range, 2)
            }
        
        return None
    
    def is_valid_crt(self, candles: List[dict], min_multiplier: float = 2.0) -> bool:
        """Check if there's a strong CRT signal.
        
        Args:
            candles: List of OHLCV candle data
            min_multiplier: Minimum multiplier for strong CRT
            
        Returns:
            True if strong CRT detected, False otherwise
        """
        crt = self.detect_displacement(candles)
        return crt is not None and crt.get("multiplier", 0) >= min_multiplier


def crt_ok(candles: List[dict]) -> bool:
    """Fast CRT check - last candle body 1.5x larger than previous.
    
    Simple displacement detection comparing consecutive candle bodies.
    
    Args:
        candles: List of OHLCV candle data (min 2 candles)
        
    Returns:
        True if CRT displacement detected, False otherwise
    """
    if len(candles) < 2:
        return False
    
    return abs(candles[-1]["close"] - candles[-1]["open"]) > \
           abs(candles[-2]["close"] - candles[-2]["open"]) * 1.5
