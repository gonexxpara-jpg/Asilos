"""Smart Money Concepts (SMC) Trading Engine.

Implements core SMC analysis including:
- Market structure detection (BOS, CHoCH)
- Liquidity sweep detection
- Order block identification
- Fair Value Gap (FVG) detection
"""
from typing import List, Dict, Optional


class SMCEngine:
    """Smart Money Concepts analysis engine."""
    
    @staticmethod
    def detect_structure(candles: List[dict]) -> str:
        """Detect market structure - Break of Structure (BOS) or Change of Character (CHoCH).
        
        Args:
            candles: List of OHLCV candle data
            
        Returns:
            Structure type: 'BOS_UP', 'BOS_DOWN', 'CHoCH', or 'NEUTRAL'
        """
        if len(candles) < 4:
            return "NEUTRAL"
        
        if candles[-1]["high"] > candles[-3]["high"]:
            return "BOS_UP"
        if candles[-1]["low"] < candles[-3]["low"]:
            return "BOS_DOWN"
        return "CHoCH"
    
    @staticmethod
    def detect_liquidity_sweep(candles: List[dict]) -> Optional[str]:
        """Detect liquidity sweep pattern.
        
        A liquidity sweep occurs when price takes out a key high/low 
        then reverses, indicating institutional activity.
        
        Args:
            candles: List of OHLCV candle data
            
        Returns:
            'BUY_SIDE' if sweep above highs, 'SELL_SIDE' if sweep below lows, None otherwise
        """
        if len(candles) < 2:
            return None
        
        last = candles[-1]
        highs = max(c["high"] for c in candles[:-1])
        lows = min(c["low"] for c in candles[:-1])
        
        # Buy-side liquidity sweep: Price sweeps above highs then closes below
        if last["high"] > highs and last["close"] < last["high"]:
            return "BUY_SIDE"
        
        # Sell-side liquidity sweep: Price sweeps below lows then closes above
        if last["low"] < lows and last["close"] > last["low"]:
            return "SELL_SIDE"
        
        return None
    
    @staticmethod
    def detect_order_block(candles: List[dict]) -> Optional[Dict]:
        """Detect order blocks in price action.
        
        Order blocks are areas where institutions have placed large orders,
        often the last down-candle before an up-move or vice versa.
        
        Args:
            candles: List of OHLCV candle data
            
        Returns:
            Order block info dict with type, low, high or None
        """
        if len(candles) < 3:
            return None
        
        for c in reversed(candles[:-2]):
            # Bullish OB: Last bearish candle before rally
            if c["close"] > c["open"]:
                return {"type": "BULLISH", "low": c["low"], "high": c["high"]}
            # Bearish OB: Last bullish candle before drop
            if c["close"] < c["open"]:
                return {"type": "BEARISH", "low": c["low"], "high": c["high"]}
        
        return None
    
    @staticmethod
    def detect_fvg(candles: List[dict]) -> Optional[Dict]:
        """Detect Fair Value Gap (FVG) / Imbalance.
        
        FVG is a 3-candle pattern where there's a gap between 
        candle 1's high/low and candle 3's low/high.
        
        Args:
            candles: List of OHLCV candle data
            
        Returns:
            FVG info dict with type, top, bottom or None
        """
        if len(candles) < 3:
            return None
        
        a, _, c = candles[-3], candles[-2], candles[-1]
        
        # Bullish FVG: Gap between candle 1 high and candle 3 low
        if a["high"] < c["low"]:
            return {"type": "BULLISH", "top": c["low"], "bottom": a["high"]}
        
        # Bearish FVG: Gap between candle 1 low and candle 3 high
        if a["low"] > c["high"]:
            return {"type": "BEARISH", "top": a["low"], "bottom": c["high"]}
        
        return None
    
    def analyze(self, candles: List[dict]) -> Dict:
        """Perform full SMC analysis on candle data.
        
        Args:
            candles: List of OHLCV candle data
            
        Returns:
            Complete SMC analysis results
        """
        return {
            "structure": self.detect_structure(candles),
            "liquidity": self.detect_liquidity_sweep(candles),
            "order_block": self.detect_order_block(candles),
            "fvg": self.detect_fvg(candles)
        }


class SMCScanner:
    """Fast SMC validation scanner for quick signal checks."""
    
    def validate(self, candles: List[dict]) -> Dict:
        """Validate candles for all SMC patterns.
        
        Args:
            candles: List of OHLCV candle data
            
        Returns:
            Dict with all SMC validation results
        """
        if len(candles) < 20:
            return {
                "bos": False,
                "choch": False,
                "liquidity": 0,
                "ob": False,
                "fvg": False
            }
        
        return {
            "bos": self._bos(candles),
            "choch": self._choch(candles),
            "liquidity": self._liquidity(candles),
            "ob": self._order_block(candles),
            "fvg": self._fvg(candles)
        }

    def _bos(self, candles: List[dict]) -> bool:
        """Break of Structure - current high breaks previous high."""
        return candles[-1]["high"] > candles[-2]["high"]

    def _choch(self, candles: List[dict]) -> bool:
        """Change of Character - current low breaks 3-candle prior low."""
        return candles[-1]["low"] < candles[-3]["low"]

    def _liquidity(self, candles: List[dict]) -> float:
        """Get liquidity level - highest high in last 20 candles."""
        return max(c["high"] for c in candles[-20:])

    def _order_block(self, candles: List[dict]) -> bool:
        """Order Block - previous candle has body (not doji)."""
        return abs(candles[-2]["close"] - candles[-2]["open"]) > 0

    def _fvg(self, candles: List[dict]) -> bool:
        """Fair Value Gap - gap between candle 1 high and candle 3 low."""
        return candles[-3]["high"] < candles[-1]["low"]

