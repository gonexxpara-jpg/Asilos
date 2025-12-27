"""Profit Guard Module.

Manages profit protection through:
- Trailing stops
- Break-even moves
- Daily profit/loss limits
- Partial close management
"""
import logging
from typing import Dict, List, Optional
from datetime import datetime, timezone, date

logger = logging.getLogger(__name__)


# Simple profit guard function
def profit_guard(position) -> str:
    """Quick profit guard check for a position.
    
    Args:
        position: Position object/dict with pnl and rr attributes
        
    Returns:
        Action string: "HOLD" or "TAKE_PROFIT"
    """
    pnl = getattr(position, 'pnl', None) or position.get('pnl', 0)
    rr = getattr(position, 'rr', None) or position.get('rr', 0)
    
    if pnl <= 0:
        return "HOLD"
    if rr > 0 and pnl >= rr:
        return "TAKE_PROFIT"
    return "HOLD"


class ProfitGuard:
    """Profit protection and management system."""
    
    def __init__(
        self,
        daily_profit_target: float = 500.0,
        daily_loss_limit: float = 200.0,
        be_trigger_pips: float = 20.0,
        trail_distance_pips: float = 15.0
    ):
        """Initialize Profit Guard.
        
        Args:
            daily_profit_target: Daily profit target in dollars
            daily_loss_limit: Daily loss limit in dollars
            be_trigger_pips: Pips in profit to trigger break-even
            trail_distance_pips: Trailing stop distance in pips
        """
        self.daily_profit_target = daily_profit_target
        self.daily_loss_limit = daily_loss_limit
        self.be_trigger_pips = be_trigger_pips
        self.trail_distance_pips = trail_distance_pips
        
        self.daily_pnl: Dict[str, Dict[date, float]] = {}  # user_id -> date -> pnl
        self.trades_locked: Dict[str, Dict] = {}  # trade_id -> lock info
    
    def record_pnl(self, user_id: str, pnl: float):
        """Record PnL for daily tracking.
        
        Args:
            user_id: User ID
            pnl: Profit/loss amount
        """
        today = date.today()
        
        if user_id not in self.daily_pnl:
            self.daily_pnl[user_id] = {}
        
        if today not in self.daily_pnl[user_id]:
            self.daily_pnl[user_id][today] = 0.0
        
        self.daily_pnl[user_id][today] += pnl
    
    def get_daily_pnl(self, user_id: str) -> float:
        """Get today's PnL for a user.
        
        Args:
            user_id: User ID
            
        Returns:
            Today's PnL
        """
        today = date.today()
        return self.daily_pnl.get(user_id, {}).get(today, 0.0)
    
    def can_trade(self, user_id: str) -> Dict:
        """Check if user can open new trades.
        
        Args:
            user_id: User ID
            
        Returns:
            Dict with 'allowed' bool and reason if not
        """
        daily = self.get_daily_pnl(user_id)
        
        # Check if profit target reached
        if daily >= self.daily_profit_target:
            return {
                "allowed": False,
                "reason": f"Daily profit target reached: ${daily:.2f}",
                "daily_pnl": daily
            }
        
        # Check if loss limit reached
        if daily <= -self.daily_loss_limit:
            return {
                "allowed": False,
                "reason": f"Daily loss limit reached: ${daily:.2f}",
                "daily_pnl": daily
            }
        
        return {
            "allowed": True,
            "daily_pnl": daily,
            "remaining_loss": self.daily_loss_limit + daily,
            "remaining_profit": self.daily_profit_target - daily
        }
    
    def calculate_be_level(
        self,
        entry: float,
        direction: str,
        buffer_pips: float = 2.0
    ) -> float:
        """Calculate break-even level with buffer.
        
        Args:
            entry: Entry price
            direction: Trade direction (BUY/SELL)
            buffer_pips: Buffer pips above/below entry
            
        Returns:
            Break-even price
        """
        pip_value = 0.0001  # Standard for most pairs
        buffer = buffer_pips * pip_value
        
        if direction == "BUY":
            return entry + buffer
        else:
            return entry - buffer
    
    def should_move_to_be(
        self,
        entry: float,
        current_price: float,
        direction: str
    ) -> bool:
        """Determine if stop should be moved to break-even.
        
        Args:
            entry: Entry price
            current_price: Current market price
            direction: Trade direction
            
        Returns:
            True if should move to BE
        """
        pip_value = 0.0001
        trigger = self.be_trigger_pips * pip_value
        
        if direction == "BUY":
            return current_price >= entry + trigger
        else:
            return current_price <= entry - trigger
    
    def calculate_trailing_stop(
        self,
        current_price: float,
        current_sl: float,
        direction: str
    ) -> Optional[float]:
        """Calculate new trailing stop level.
        
        Args:
            current_price: Current market price
            current_sl: Current stop loss
            direction: Trade direction
            
        Returns:
            New stop loss or None if no change needed
        """
        pip_value = 0.0001
        trail = self.trail_distance_pips * pip_value
        
        if direction == "BUY":
            new_sl = current_price - trail
            if new_sl > current_sl:
                return round(new_sl, 5)
        else:
            new_sl = current_price + trail
            if new_sl < current_sl:
                return round(new_sl, 5)
        
        return None
    
    def calculate_partial_close(
        self,
        entry: float,
        current_price: float,
        take_profit: float,
        direction: str,
        total_lots: float,
        partial_percent: float = 50.0
    ) -> Optional[Dict]:
        """Calculate partial close parameters.
        
        Args:
            entry: Entry price
            current_price: Current price
            take_profit: Original take profit
            direction: Trade direction
            total_lots: Total position size
            partial_percent: Percentage of position to close
            
        Returns:
            Partial close info or None
        """
        # Calculate progress to TP
        if direction == "BUY":
            total_distance = take_profit - entry
            current_profit = current_price - entry
        else:
            total_distance = entry - take_profit
            current_profit = entry - current_price
        
        if total_distance <= 0:
            return None
        
        progress = current_profit / total_distance
        
        # Trigger partial close at 50% to TP
        if progress >= 0.5:
            close_lots = round(total_lots * (partial_percent / 100), 2)
            return {
                "close_lots": close_lots,
                "remaining_lots": round(total_lots - close_lots, 2),
                "progress_percent": round(progress * 100, 1),
                "current_profit": round(current_profit, 5)
            }
        
        return None
    
    def get_status(self, user_id: str) -> Dict:
        """Get profit guard status for a user.
        
        Args:
            user_id: User ID
            
        Returns:
            Status dict
        """
        daily = self.get_daily_pnl(user_id)
        can_trade_info = self.can_trade(user_id)
        
        return {
            "daily_pnl": round(daily, 2),
            "daily_profit_target": self.daily_profit_target,
            "daily_loss_limit": self.daily_loss_limit,
            "can_trade": can_trade_info["allowed"],
            "be_trigger_pips": self.be_trigger_pips,
            "trail_distance_pips": self.trail_distance_pips
        }
