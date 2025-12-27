"""Risk Management Engine.

Handles all risk-related calculations including position sizing,
drawdown management, and profit protection.
"""
from typing import Dict


# Quick RR validation function
def rr_ok(entry: float, sl: float, tp: float) -> bool:
    """Quick check if risk-reward ratio is >= 3."""
    risk = abs(entry - sl)
    reward = abs(tp - entry)
    if risk == 0:
        return False
    return reward / risk >= 3


class RiskEngine:
    """Risk management and position sizing engine."""
    
    def __init__(
        self,
        max_drawdown: float = 3.0,
        default_risk_percent: float = 1.0,
        pip_value: float = 10.0
    ):
        """Initialize Risk Engine.
        
        Args:
            max_drawdown: Maximum drawdown percentage allowed
            default_risk_percent: Default risk per trade as percentage of balance
            pip_value: Value per pip for position sizing
        """
        self.max_drawdown = max_drawdown
        self.default_risk_percent = default_risk_percent
        self.pip_value = pip_value
    
    def calculate_position_size(
        self,
        balance: float,
        risk_percent: float,
        stop_pips: float
    ) -> float:
        """Calculate position size based on risk parameters.
        
        Args:
            balance: Account balance
            risk_percent: Risk per trade as percentage
            stop_pips: Stop loss distance in pips
            
        Returns:
            Lot size for the trade
        """
        if stop_pips <= 0:
            return 0.01  # Minimum lot size
        
        risk_amount = balance * (risk_percent / 100)
        lot_size = risk_amount / (stop_pips * self.pip_value)
        return round(max(0.01, lot_size), 2)
    
    def check_drawdown(
        self,
        start_balance: float,
        current_balance: float
    ) -> Dict:
        """Check if drawdown is within limits.
        
        Args:
            start_balance: Initial account balance
            current_balance: Current account balance
            
        Returns:
            Dict with drawdown info and whether trading is allowed
        """
        if start_balance <= 0:
            return {
                "allowed": False,
                "drawdown_percent": 0,
                "reason": "Invalid start balance"
            }
        
        drawdown_percent = (start_balance - current_balance) / start_balance * 100
        
        return {
            "allowed": drawdown_percent < self.max_drawdown,
            "drawdown_percent": round(drawdown_percent, 2),
            "max_allowed": self.max_drawdown,
            "reason": None if drawdown_percent < self.max_drawdown else "Max drawdown exceeded"
        }
    
    def should_move_to_breakeven(
        self,
        entry: float,
        stop_loss: float,
        current_price: float
    ) -> bool:
        """Determine if stop loss should be moved to break-even.
        
        Args:
            entry: Entry price
            stop_loss: Current stop loss price
            current_price: Current market price
            
        Returns:
            True if should move to BE, False otherwise
        """
        return abs(current_price - entry) >= abs(entry - stop_loss)
    
    def calculate_trailing_stop(
        self,
        current_price: float,
        current_sl: float,
        trail_distance: float,
        direction: str
    ) -> float:
        """Calculate new trailing stop level.
        
        Args:
            current_price: Current market price
            current_sl: Current stop loss price
            trail_distance: Trailing distance in price
            direction: Trade direction ('BUY' or 'SELL')
            
        Returns:
            New stop loss price
        """
        if direction == "BUY":
            new_sl = current_price - trail_distance
            return max(current_sl, new_sl)  # Only move up
        else:
            new_sl = current_price + trail_distance
            return min(current_sl, new_sl)  # Only move down
    
    def calculate_risk_reward(
        self,
        entry: float,
        stop_loss: float,
        take_profit: float
    ) -> float:
        """Calculate risk-reward ratio for a trade.
        
        Args:
            entry: Entry price
            stop_loss: Stop loss price
            take_profit: Take profit price
            
        Returns:
            Risk-reward ratio
        """
        risk = abs(entry - stop_loss)
        reward = abs(take_profit - entry)
        
        if risk == 0:
            return 0
        
        return round(reward / risk, 2)
