"""MetaTrader 5 Execution Module.

Handles trade execution through MT5 platform,
with mock mode for testing.
"""
import os
import logging
from typing import Dict, List, Optional
import uuid

logger = logging.getLogger(__name__)

# Try to import MetaTrader5 (only works on Windows)
try:
    import MetaTrader5 as mt5
    MT5_AVAILABLE = True
except ImportError:
    MT5_AVAILABLE = False
    mt5 = None


# Simple MT5 execution function
def execute_mt5(signal: dict):
    """Execute trade directly on MT5.
    
    Args:
        signal: Trade signal dict with symbol, lot, direction
        
    Returns:
        MT5 order result or error string
    """
    if not MT5_AVAILABLE:
        return "MT5_NOT_AVAILABLE"
    
    if not mt5.initialize():
        return "MT5_NOT_READY"
    
    order_type = mt5.ORDER_TYPE_BUY if signal.get("direction") == "BUY" else mt5.ORDER_TYPE_SELL
    
    request = {
        "symbol": signal["symbol"],
        "type": order_type,
        "volume": signal.get("lot", 0.01),
        "price": signal.get("entry", 0),
        "sl": signal.get("stop_loss", 0),
        "tp": signal.get("take_profit", 0),
        "magic": 234000,
        "comment": "Dealpha Bot",
        "type_filling": mt5.ORDER_FILLING_IOC,
    }
    
    return mt5.order_send(request)


class MT5Executor:
    """MT5 trade execution handler."""
    
    def __init__(self, mode: str = "mock"):
        """Initialize MT5 Executor.
        
        Args:
            mode: Execution mode ('mock', 'live')
        """
        self.mode = mode
        self.server = os.environ.get("MT5_SERVER", "")
        self.company = os.environ.get("MT5_COMPANY", "")
        self.login = os.environ.get("MT5_LOGIN", "")
        self.password = os.environ.get("MT5_PASSWORD", "")
        self.investor = os.environ.get("MT5_INVESTOR", "")
        
        self.positions: List[Dict] = []
        self.mock_balance = 10000.0
    
    def get_config(self) -> Dict:
        """Get MT5 configuration info.
        
        Returns:
            Config dict (with sensitive info masked)
        """
        return {
            "mode": self.mode,
            "server": self.server,
            "company": self.company,
            "login": self.login,
            "password_set": bool(self.password),
            "investor_set": bool(self.investor)
        }
    
    def is_connected(self) -> bool:
        """Check if connected to MT5.
        
        Returns:
            True if connected, False otherwise
        """
        if self.mode == "mock":
            return True
        # Live MT5 connection check would go here
        # Note: Real MT5 requires Windows environment
        return bool(self.server and self.login and self.password)
    
    def check_spread(self, symbol: str, max_pips: float = 3.0) -> bool:
        """Check if current spread is acceptable.
        
        Args:
            symbol: Trading symbol
            max_pips: Maximum spread in pips
            
        Returns:
            True if spread is acceptable
        """
        if self.mode == "mock":
            return True
        # Real spread check would go here
        return True
    
    def execute_trade(
        self,
        symbol: str,
        lot_size: float,
        direction: str,
        stop_loss: float,
        take_profit: float,
        price: float
    ) -> Dict:
        """Execute a trade on MT5.
        
        Args:
            symbol: Trading symbol
            lot_size: Position size
            direction: Trade direction (BUY/SELL)
            stop_loss: Stop loss price
            take_profit: Take profit price
            price: Entry price
            
        Returns:
            Execution result dict
        """
        if self.mode == "mock":
            trade_id = str(uuid.uuid4())
            position = {
                "id": trade_id,
                "symbol": symbol,
                "lot": lot_size,
                "direction": direction,
                "entry": price,
                "sl": stop_loss,
                "tp": take_profit,
                "pnl": 0
            }
            self.positions.append(position)
            logger.info(f"Mock trade executed: {trade_id}")
            return {"success": True, "trade_id": trade_id, "mode": "mock"}
        
        # Live MT5 execution would go here
        return {"success": False, "error": "Live MT5 requires Windows environment"}
    
    def close_trade(self, trade_id: str) -> Dict:
        """Close a trade by ID.
        
        Args:
            trade_id: Trade ID to close
            
        Returns:
            Close result dict
        """
        if self.mode == "mock":
            self.positions = [p for p in self.positions if p["id"] != trade_id]
            return {"success": True, "mode": "mock"}
        
        return {"success": False, "error": "Live MT5 requires Windows environment"}
    
    def modify_trade(
        self,
        trade_id: str,
        stop_loss: Optional[float] = None,
        take_profit: Optional[float] = None
    ) -> Dict:
        """Modify an existing trade's SL/TP.
        
        Args:
            trade_id: Trade ID to modify
            stop_loss: New stop loss (optional)
            take_profit: New take profit (optional)
            
        Returns:
            Modification result dict
        """
        if self.mode == "mock":
            for position in self.positions:
                if position["id"] == trade_id:
                    if stop_loss is not None:
                        position["sl"] = stop_loss
                    if take_profit is not None:
                        position["tp"] = take_profit
                    return {"success": True, "mode": "mock"}
            return {"success": False, "error": "Position not found"}
        
        return {"success": False, "error": "Live MT5 requires Windows environment"}
    
    def get_positions(self) -> List[Dict]:
        """Get all open positions.
        
        Returns:
            List of open positions
        """
        return self.positions
    
    def get_account_info(self) -> Dict:
        """Get MT5 account information.
        
        Returns:
            Account info dict
        """
        if self.mode == "mock":
            return {
                "balance": self.mock_balance,
                "equity": self.mock_balance,
                "margin": 0,
                "free_margin": self.mock_balance,
                "leverage": 100,
                "positions_count": len(self.positions)
            }
        
        return {"error": "Not connected to MT5"}
