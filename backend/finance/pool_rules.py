"""Pool Rules Module.

Defines and enforces rules for trading pools including:
- Profit distribution
- Fee structures
- Entry/exit requirements
- Performance tracking
"""
import logging
from typing import Dict, List, Optional
from datetime import datetime, timezone

logger = logging.getLogger(__name__)


# Simple daily return rules
class DailyPoolRules:
    """Simple pool rules with daily percentage returns."""
    
    RULES = {
        "Monday": 2,
        "Tuesday": 5,
        "Wednesday": 3,
        "Thursday": 4,
        "Friday": 2,
        "Saturday": 1,
        "Sunday": 0
    }
    
    def percent(self, day: str) -> int:
        """Get daily return percentage.
        
        Args:
            day: Day name (e.g., "Monday")
            
        Returns:
            Daily return percentage
            
        Raises:
            Exception: If percentage exceeds 5% (admin abuse protection)
        """
        p = self.RULES.get(day, 0)
        if p > 5:
            raise Exception("ADMIN ABUSE")
        return p
    
    def weekly_total(self) -> int:
        """Get total weekly return percentage."""
        return sum(self.RULES.values())


class PoolRules:
    """Trading pool rules engine."""
    
    def __init__(
        self,
        min_capital: float = 100.0,
        max_capital: float = 100000.0,
        performance_fee: float = 20.0,
        management_fee: float = 2.0,
        lock_period_days: int = 30
    ):
        """Initialize Pool Rules.
        
        Args:
            min_capital: Minimum capital to join pool
            max_capital: Maximum capital per member
            performance_fee: Performance fee percentage (on profits)
            management_fee: Management fee percentage (annual)
            lock_period_days: Capital lock period in days
        """
        self.min_capital = min_capital
        self.max_capital = max_capital
        self.performance_fee = performance_fee
        self.management_fee = management_fee
        self.lock_period_days = lock_period_days
    
    def validate_join(
        self,
        capital: float,
        pool_info: Dict
    ) -> Dict:
        """Validate if a user can join a pool.
        
        Args:
            capital: Capital amount to contribute
            pool_info: Pool information
            
        Returns:
            Validation result
        """
        errors = []
        
        if capital < self.min_capital:
            errors.append(f"Minimum capital is ${self.min_capital}")
        
        if capital > self.max_capital:
            errors.append(f"Maximum capital is ${self.max_capital}")
        
        if not pool_info.get("active"):
            errors.append("Pool is not active")
        
        # Check pool capacity if defined
        max_members = pool_info.get("max_members")
        if max_members and len(pool_info.get("members", [])) >= max_members:
            errors.append("Pool is at maximum capacity")
        
        return {
            "valid": len(errors) == 0,
            "errors": errors
        }
    
    def validate_exit(
        self,
        member_info: Dict,
        pool_info: Dict
    ) -> Dict:
        """Validate if a member can exit a pool.
        
        Args:
            member_info: Member information
            pool_info: Pool information
            
        Returns:
            Validation result
        """
        errors = []
        
        # Check lock period
        joined_at = member_info.get("joined_at")
        if joined_at:
            try:
                join_date = datetime.fromisoformat(joined_at.replace("Z", "+00:00"))
                now = datetime.now(timezone.utc)
                days_in_pool = (now - join_date).days
                
                if days_in_pool < self.lock_period_days:
                    remaining = self.lock_period_days - days_in_pool
                    errors.append(f"Capital locked for {remaining} more days")
            except Exception:
                pass
        
        return {
            "valid": len(errors) == 0,
            "errors": errors,
            "early_exit_fee": self._calculate_early_exit_fee(member_info) if errors else 0
        }
    
    def _calculate_early_exit_fee(self, member_info: Dict) -> float:
        """Calculate early exit fee."""
        capital = member_info.get("capital", 0)
        return capital * 0.05  # 5% early exit fee
    
    def calculate_profit_distribution(
        self,
        total_profit: float,
        members: List[Dict],
        total_capital: float
    ) -> List[Dict]:
        """Calculate profit distribution among pool members.
        
        Args:
            total_profit: Total profit to distribute
            members: List of pool members
            total_capital: Total pool capital
            
        Returns:
            Distribution breakdown per member
        """
        if total_capital <= 0:
            return []
        
        # Deduct performance fee
        if total_profit > 0:
            performance_fee_amount = total_profit * (self.performance_fee / 100)
            net_profit = total_profit - performance_fee_amount
        else:
            performance_fee_amount = 0
            net_profit = total_profit
        
        distributions = []
        for member in members:
            ratio = member.get("capital", 0) / total_capital
            member_share = net_profit * ratio
            
            distributions.append({
                "user_id": member["user_id"],
                "capital": member.get("capital", 0),
                "ratio": round(ratio, 4),
                "gross_share": round(total_profit * ratio, 2),
                "fee_deducted": round(performance_fee_amount * ratio, 2),
                "net_share": round(member_share, 2)
            })
        
        return distributions
    
    def calculate_management_fee(
        self,
        capital: float,
        days: int
    ) -> float:
        """Calculate management fee for a period.
        
        Args:
            capital: Capital amount
            days: Number of days
            
        Returns:
            Management fee amount
        """
        daily_rate = self.management_fee / 365 / 100
        return round(capital * daily_rate * days, 2)
    
    def get_pool_stats(
        self,
        pool_info: Dict,
        trade_history: List[Dict]
    ) -> Dict:
        """Calculate pool performance statistics.
        
        Args:
            pool_info: Pool information
            trade_history: List of pool trades
            
        Returns:
            Pool statistics
        """
        total_trades = len(trade_history)
        winning_trades = len([t for t in trade_history if t.get("pnl", 0) > 0])
        losing_trades = len([t for t in trade_history if t.get("pnl", 0) < 0])
        total_pnl = sum(t.get("pnl", 0) for t in trade_history)
        
        return {
            "total_trades": total_trades,
            "winning_trades": winning_trades,
            "losing_trades": losing_trades,
            "win_rate": round(winning_trades / total_trades * 100, 1) if total_trades > 0 else 0,
            "total_pnl": round(total_pnl, 2),
            "total_capital": pool_info.get("total_capital", 0),
            "member_count": len(pool_info.get("members", [])),
            "roi": round(total_pnl / pool_info.get("total_capital", 1) * 100, 2) if pool_info.get("total_capital", 0) > 0 else 0
        }
