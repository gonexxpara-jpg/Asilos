"""Market Listener Module.

Real-time market data listener for continuous monitoring 
and alert generation.
"""
import asyncio
import logging
from typing import Callable, Dict, List, Optional
from datetime import datetime, timezone

from .data_feed import DataFeed
from .screener import MarketScreener

# Import crt_ok for listen method
try:
    from core.crt_engine import crt_ok
except ImportError:
    # Fallback if import fails
    def crt_ok(candles): return False

logger = logging.getLogger(__name__)


class MarketListener:
    """Real-time market listener and alert system."""
    
    def __init__(
        self,
        symbols: List[str],
        interval_seconds: int = 60,
        data_source: str = "mock"
    ):
        """Initialize Market Listener.
        
        Args:
            symbols: Symbols to monitor
            interval_seconds: Scan interval in seconds
            data_source: Data source for market data
        """
        self.symbols = symbols
        self.interval = interval_seconds
        self.data_source = data_source
        
        self.running = False
        self.callbacks: List[Callable] = []
        self.last_scan: Optional[datetime] = None
        self.scan_history: List[Dict] = []
        
        self.screener = MarketScreener(
            symbols=symbols,
            data_source=data_source
        )
    
    def listen(self, symbol: str, ltf_candles: List[Dict]) -> Optional[Dict]:
        """Listen for CRT entry on LTF candles.
        
        Args:
            symbol: Symbol to check
            ltf_candles: Lower timeframe candle data
            
        Returns:
            Entry signal dict if CRT detected, None otherwise
        """
        if crt_ok(ltf_candles):
            return {
                "symbol": symbol,
                "entry": ltf_candles[-1]["close"]
            }
        return None
    
    def on_signal(self, callback: Callable):
        """Register callback for new signals.
        
        Args:
            callback: Function to call when signal is detected
        """
        self.callbacks.append(callback)
    
    async def _notify_callbacks(self, signal: Dict):
        """Notify all registered callbacks of new signal."""
        for callback in self.callbacks:
            try:
                if asyncio.iscoroutinefunction(callback):
                    await callback(signal)
                else:
                    callback(signal)
            except Exception as e:
                logger.error(f"Callback error: {e}")
    
    async def scan_once(self, account: Dict) -> Dict:
        """Perform a single market scan.
        
        Args:
            account: Account info dict
            
        Returns:
            Scan results
        """
        hour = datetime.now(timezone.utc).hour
        results = await self.screener.scan_all(account, hour)
        
        self.last_scan = datetime.now(timezone.utc)
        results["timestamp"] = self.last_scan.isoformat()
        
        # Store in history (keep last 100)
        self.scan_history.append(results)
        if len(self.scan_history) > 100:
            self.scan_history = self.scan_history[-100:]
        
        # Notify callbacks for signals that meet threshold
        for result in results.get("results", []):
            if result.get("meets_threshold"):
                await self._notify_callbacks(result)
        
        return results
    
    async def start(self, account: Dict):
        """Start continuous market monitoring.
        
        Args:
            account: Account info dict
        """
        self.running = True
        logger.info(f"Market listener started for {len(self.symbols)} symbols")
        
        while self.running:
            try:
                await self.scan_once(account)
                await asyncio.sleep(self.interval)
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Listener error: {e}")
                await asyncio.sleep(5)  # Brief pause on error
        
        logger.info("Market listener stopped")
    
    def stop(self):
        """Stop the market listener."""
        self.running = False
    
    def get_status(self) -> Dict:
        """Get listener status.
        
        Returns:
            Status dict with listener state
        """
        return {
            "running": self.running,
            "symbols": self.symbols,
            "interval_seconds": self.interval,
            "data_source": self.data_source,
            "last_scan": self.last_scan.isoformat() if self.last_scan else None,
            "scan_count": len(self.scan_history),
            "callbacks_registered": len(self.callbacks)
        }
    
    def get_recent_scans(self, limit: int = 10) -> List[Dict]:
        """Get recent scan results.
        
        Args:
            limit: Maximum number of scans to return
            
        Returns:
            List of recent scan results
        """
        return self.scan_history[-limit:][::-1]
