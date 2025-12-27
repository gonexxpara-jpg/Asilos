"""Market Screener Module.

Scans multiple symbols for trading opportunities based on 
configured criteria and analysis engines.
"""
from typing import List, Dict, Optional
import asyncio
import logging

from .data_feed import DataFeed

logger = logging.getLogger(__name__)


class MarketScreener:
    """Multi-symbol market screener."""
    
    DEFAULT_SYMBOLS = ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"]
    
    def __init__(
        self,
        symbols: List[str] = None,
        data_source: str = "mock",
        ai_threshold: int = 70
    ):
        """Initialize Market Screener.
        
        Args:
            symbols: List of symbols to scan
            data_source: Data source for market data
            ai_threshold: Minimum AI score for signals
        """
        self.symbols = symbols or self.DEFAULT_SYMBOLS
        self.data_source = data_source
        self.ai_threshold = ai_threshold
        
        self.data_feed = DataFeed()
        self._decision_engine = None
    
    def scan(self, htf_candles: Dict[str, List]) -> List[str]:
        """Simple HTF scan - returns symbols in uptrend.
        
        Args:
            htf_candles: Dict of symbol -> candle list
            
        Returns:
            List of symbols where current close > 50-period close
        """
        return [
            s for s in htf_candles
            if len(htf_candles[s]) >= 50 and 
               htf_candles[s][-1]["close"] > htf_candles[s][-50]["close"]
        ]
    
    @property
    def decision_engine(self):
        """Lazy import of DecisionEngine to avoid circular imports."""
        if self._decision_engine is None:
            from core.decision_engine import DecisionEngine
            self._decision_engine = DecisionEngine(ai_threshold=self.ai_threshold)
        return self._decision_engine
    
    async def scan_symbol(
        self,
        symbol: str,
        account: Dict,
        hour: int
    ) -> Dict:
        """Scan a single symbol for trading opportunities.
        
        Args:
            symbol: Symbol to scan
            account: Account info dict
            hour: Current hour in UTC
            
        Returns:
            Scan result dict with signal info
        """
        try:
            # Fetch market data
            candles = await self.data_feed.fetch(
                symbol,
                source=self.data_source,
                count=50
            )
            
            if not candles or len(candles) < 10:
                return {
                    "symbol": symbol,
                    "status": "error",
                    "error": "Insufficient data"
                }
            
            # Generate signal
            signal = self.decision_engine.generate_signal(
                candles, account, symbol, hour
            )
            
            if not signal:
                return {
                    "symbol": symbol,
                    "status": "no_signal",
                    "ai_score": 0
                }
            
            if signal.get("blocked"):
                return {
                    "symbol": symbol,
                    "status": "blocked",
                    "reason": signal.get("reason"),
                    "ai_score": signal.get("ai_score", 0)
                }
            
            return {
                "symbol": symbol,
                "status": "signal",
                "signal": signal,
                "ai_score": signal.get("ai_score", 0),
                "direction": signal.get("direction"),
                "structure": signal.get("structure"),
                "confirmation": signal.get("confirmation"),
                "crt": signal.get("crt"),
                "tbs": signal.get("tbs"),
                "meets_threshold": signal.get("ai_score", 0) >= self.ai_threshold
            }
            
        except Exception as e:
            logger.error(f"Error scanning {symbol}: {e}")
            return {
                "symbol": symbol,
                "status": "error",
                "error": str(e)
            }
    
    async def scan_all(
        self,
        account: Dict,
        hour: int
    ) -> Dict:
        """Scan all configured symbols.
        
        Args:
            account: Account info dict
            hour: Current hour in UTC
            
        Returns:
            Complete scan results
        """
        results = []
        signals_found = 0
        
        # Scan each symbol
        tasks = [
            self.scan_symbol(symbol, account, hour)
            for symbol in self.symbols
        ]
        
        scan_results = await asyncio.gather(*tasks)
        
        for result in scan_results:
            results.append(result)
            if result.get("status") == "signal" and result.get("meets_threshold"):
                signals_found += 1
        
        return {
            "symbols_scanned": len(self.symbols),
            "signals_found": signals_found,
            "results": results
        }
    
    def get_top_signals(
        self,
        scan_results: Dict,
        limit: int = 5
    ) -> List[Dict]:
        """Get top signals from scan results.
        
        Args:
            scan_results: Results from scan_all
            limit: Maximum number of signals to return
            
        Returns:
            List of top signals sorted by AI score
        """
        signals = [
            r for r in scan_results.get("results", [])
            if r.get("status") == "signal" and r.get("meets_threshold")
        ]
        
        # Sort by AI score descending
        signals.sort(key=lambda x: x.get("ai_score", 0), reverse=True)
        
        return signals[:limit]
