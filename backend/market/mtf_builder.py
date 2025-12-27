"""Multi-Timeframe (MTF) Builder Module.

Builds and synchronizes data across multiple timeframes for 
comprehensive market analysis.
"""
from typing import List, Dict, Optional
from datetime import datetime


class MTFBuilder:
    """Multi-timeframe data builder and analyzer."""
    
    TIMEFRAMES = ["M1", "M5", "M15", "M30", "H1", "H4", "D1", "W1"]
    
    def __init__(self, primary_tf: str = "H1"):
        """Initialize MTF Builder.
        
        Args:
            primary_tf: Primary timeframe for analysis
        """
        self.primary_tf = primary_tf
        self.data_cache: Dict[str, Dict[str, List[dict]]] = {}  # symbol -> tf -> candles
    
    def load_data(self, symbol: str, timeframe: str, candles: List[dict]):
        """Load candle data for a specific symbol and timeframe.
        
        Args:
            symbol: Trading symbol
            timeframe: Timeframe identifier
            candles: List of OHLCV candle data
        """
        if symbol not in self.data_cache:
            self.data_cache[symbol] = {}
        self.data_cache[symbol][timeframe] = candles
    
    def get_data(self, symbol: str, timeframe: str) -> List[dict]:
        """Get cached data for symbol and timeframe.
        
        Args:
            symbol: Trading symbol
            timeframe: Timeframe identifier
            
        Returns:
            List of candle data or empty list
        """
        return self.data_cache.get(symbol, {}).get(timeframe, [])
    
    def aggregate_to_higher_tf(
        self,
        candles: List[dict],
        source_tf: str,
        target_tf: str
    ) -> List[dict]:
        """Aggregate candles from lower to higher timeframe.
        
        Args:
            candles: Source candle data
            source_tf: Source timeframe
            target_tf: Target timeframe
            
        Returns:
            Aggregated candle data
        """
        if not candles:
            return []
        
        # Calculate aggregation factor
        factor = self._get_aggregation_factor(source_tf, target_tf)
        if factor <= 1:
            return candles
        
        aggregated = []
        for i in range(0, len(candles), factor):
            chunk = candles[i:i+factor]
            if not chunk:
                continue
            
            aggregated.append({
                "timestamp": chunk[0]["timestamp"],
                "open": chunk[0]["open"],
                "high": max(c["high"] for c in chunk),
                "low": min(c["low"] for c in chunk),
                "close": chunk[-1]["close"],
                "volume": sum(c.get("volume", 0) for c in chunk)
            })
        
        return aggregated
    
    def _get_aggregation_factor(self, source_tf: str, target_tf: str) -> int:
        """Get the number of source candles per target candle."""
        tf_minutes = {
            "M1": 1, "M5": 5, "M15": 15, "M30": 30,
            "H1": 60, "H4": 240, "D1": 1440, "W1": 10080
        }
        source_mins = tf_minutes.get(source_tf, 60)
        target_mins = tf_minutes.get(target_tf, 60)
        return target_mins // source_mins if target_mins > source_mins else 1
    
    def get_htf_bias(self, symbol: str) -> Dict:
        """Determine higher timeframe bias.
        
        Analyzes H4 and D1 timeframes to determine overall market direction.
        
        Args:
            symbol: Trading symbol
            
        Returns:
            Dict with HTF bias information
        """
        h4_data = self.get_data(symbol, "H4")
        d1_data = self.get_data(symbol, "D1")
        
        bias = {"h4": "NEUTRAL", "d1": "NEUTRAL", "overall": "NEUTRAL"}
        
        if h4_data and len(h4_data) >= 5:
            # Simple trend detection: compare recent closes
            recent_h4 = h4_data[-5:]
            if recent_h4[-1]["close"] > recent_h4[0]["close"]:
                bias["h4"] = "BULLISH"
            elif recent_h4[-1]["close"] < recent_h4[0]["close"]:
                bias["h4"] = "BEARISH"
        
        if d1_data and len(d1_data) >= 3:
            recent_d1 = d1_data[-3:]
            if recent_d1[-1]["close"] > recent_d1[0]["close"]:
                bias["d1"] = "BULLISH"
            elif recent_d1[-1]["close"] < recent_d1[0]["close"]:
                bias["d1"] = "BEARISH"
        
        # Determine overall bias
        if bias["h4"] == bias["d1"]:
            bias["overall"] = bias["h4"]
        elif bias["d1"] != "NEUTRAL":
            bias["overall"] = bias["d1"]  # D1 takes priority
        else:
            bias["overall"] = bias["h4"]
        
        return bias
    
    def is_aligned(self, symbol: str, direction: str) -> bool:
        """Check if trade direction aligns with HTF bias.
        
        Args:
            symbol: Trading symbol
            direction: Proposed trade direction (BUY/SELL)
            
        Returns:
            True if aligned with HTF, False otherwise
        """
        bias = self.get_htf_bias(symbol)
        
        if direction == "BUY" and bias["overall"] == "BULLISH":
            return True
        if direction == "SELL" and bias["overall"] == "BEARISH":
            return True
        if bias["overall"] == "NEUTRAL":
            return True  # Allow trades in neutral market
        
        return False
