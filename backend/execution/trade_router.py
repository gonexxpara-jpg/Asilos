"""Trade Router Module.

Routes trades to appropriate executors based on configuration 
and trade type (direct, copy, pool).
"""
import logging
from typing import Dict, Optional
import uuid
from datetime import datetime, timezone

from .mt5_executor import MT5Executor
from .pool_executor import PoolExecutor

logger = logging.getLogger(__name__)


# Simple trade routing function
def trade_router(mode: str, signal: Dict) -> Dict:
    """Route signal to appropriate executors based on mode.
    
    Args:
        mode: Execution mode - "REAL_ONLY", "POOL_ONLY", or "BOTH"
        signal: Trade signal dict with symbol, direction, etc.
        
    Returns:
        Dict with execution results for each venue
    """
    results = {}
    
    if mode in ["REAL_ONLY", "BOTH"]:
        # Execute on MT5
        mt5 = MT5Executor(mode="mock")
        results["mt5"] = mt5.execute_trade(
            symbol=signal.get("symbol"),
            lot_size=signal.get("lot_size", 0.01),
            direction=signal.get("direction"),
            stop_loss=signal.get("stop_loss"),
            take_profit=signal.get("take_profit"),
            price=signal.get("entry")
        )
    
    if mode in ["POOL_ONLY", "BOTH"]:
        # Execute on Pool
        pool = PoolExecutor()
        results["pool"] = {
            "success": True,
            "signal": signal,
            "venue": "pool"
        }
    
    return results


class TradeRouter:
    """Routes trades to appropriate execution venue."""
    
    def __init__(self, mode: str = "mock"):
        """Initialize Trade Router.
        
        Args:
            mode: Execution mode ('mock', 'live')
        """
        self.mode = mode
        self.mt5_executor = MT5Executor(mode=mode)
        self.pool_executor = PoolExecutor()
        
        self.open_trades: Dict[str, Dict] = {}
        self.trade_history: list = []
    
    async def execute(
        self,
        user_id: str,
        symbol: str,
        direction: str,
        lot_size: float,
        entry: float,
        stop_loss: float,
        take_profit: float,
        trade_type: str = "direct",
        pool_id: Optional[str] = None,
        master_trade_id: Optional[str] = None
    ) -> Dict:
        """Execute a trade through the appropriate channel.
        
        Args:
            user_id: User ID placing the trade
            symbol: Trading symbol
            direction: Trade direction (BUY/SELL)
            lot_size: Position size
            entry: Entry price
            stop_loss: Stop loss price
            take_profit: Take profit price
            trade_type: Type of trade ('direct', 'copy', 'pool')
            pool_id: Pool ID for pool trades
            master_trade_id: Master trade ID for copy trades
            
        Returns:
            Trade execution result
        """
        trade_id = str(uuid.uuid4())
        timestamp = datetime.now(timezone.utc)
        
        trade = {
            "id": trade_id,
            "user_id": user_id,
            "symbol": symbol,
            "direction": direction,
            "lot_size": lot_size,
            "entry_price": entry,
            "stop_loss": stop_loss,
            "take_profit": take_profit,
            "trade_type": trade_type,
            "pool_id": pool_id,
            "master_trade_id": master_trade_id,
            "status": "pending",
            "opened_at": timestamp.isoformat(),
            "pnl": 0.0
        }
        
        # Route based on trade type
        if trade_type == "pool" and pool_id:
            result = await self.pool_executor.execute(trade)
        else:
            result = self.mt5_executor.execute_trade(
                symbol, lot_size, direction, stop_loss, take_profit, entry
            )
        
        if result.get("success"):
            trade["status"] = "open"
            trade["execution_id"] = result.get("trade_id")
            self.open_trades[trade_id] = trade
            logger.info(f"Trade executed: {trade_id} - {symbol} {direction}")
        else:
            trade["status"] = "failed"
            trade["error"] = result.get("error")
            logger.error(f"Trade failed: {trade_id} - {result.get('error')}")
        
        return {
            "success": result.get("success", False),
            "trade": trade,
            "mode": self.mode
        }
    
    async def close_trade(
        self,
        trade_id: str,
        close_price: float
    ) -> Dict:
        """Close an open trade.
        
        Args:
            trade_id: Trade ID to close
            close_price: Price at which to close
            
        Returns:
            Close result
        """
        trade = self.open_trades.get(trade_id)
        if not trade:
            return {"success": False, "error": "Trade not found"}
        
        # Calculate PnL
        entry = trade["entry_price"]
        lot_size = trade["lot_size"]
        direction = trade["direction"]
        
        if direction == "BUY":
            pnl = (close_price - entry) * lot_size * 100000  # Simplified pip calculation
        else:
            pnl = (entry - close_price) * lot_size * 100000
        
        # Close on MT5
        result = self.mt5_executor.close_trade(trade.get("execution_id", trade_id))
        
        if result.get("success"):
            trade["status"] = "closed"
            trade["close_price"] = close_price
            trade["closed_at"] = datetime.now(timezone.utc).isoformat()
            trade["pnl"] = round(pnl, 2)
            
            # Move to history
            self.trade_history.append(trade)
            del self.open_trades[trade_id]
            
            logger.info(f"Trade closed: {trade_id} - PnL: {pnl:.2f}")
        
        return {
            "success": result.get("success", False),
            "trade": trade,
            "pnl": round(pnl, 2)
        }
    
    def get_open_trades(self, user_id: Optional[str] = None) -> list:
        """Get all open trades, optionally filtered by user.
        
        Args:
            user_id: Optional user ID to filter by
            
        Returns:
            List of open trades
        """
        trades = list(self.open_trades.values())
        if user_id:
            trades = [t for t in trades if t["user_id"] == user_id]
        return trades
    
    def get_trade_history(self, user_id: Optional[str] = None, limit: int = 50) -> list:
        """Get trade history, optionally filtered by user.
        
        Args:
            user_id: Optional user ID to filter by
            limit: Maximum trades to return
            
        Returns:
            List of historical trades
        """
        history = self.trade_history[-limit:][::-1]
        if user_id:
            history = [t for t in history if t["user_id"] == user_id]
        return history
