"""Report Generator Module.

Generates various financial and trading reports including:
- Performance reports
- PnL summaries
- Trading statistics
- Tax reports
"""
import logging
from typing import Dict, List, Optional
from datetime import datetime, timezone, timedelta
from collections import defaultdict

logger = logging.getLogger(__name__)


class ReportGenerator:
    """Financial and trading report generator."""
    
    def __init__(self, db=None):
        """Initialize Report Generator.
        
        Args:
            db: Database connection
        """
        self.db = db
    
    async def generate_performance_report(
        self,
        user_id: str,
        start_date: datetime,
        end_date: datetime
    ) -> Dict:
        """Generate performance report for a user.
        
        Args:
            user_id: User ID
            start_date: Report start date
            end_date: Report end date
            
        Returns:
            Performance report dict
        """
        trades = []
        if self.db:
            trades = await self.db.trades.find({
                "user_id": user_id,
                "status": "closed",
                "closed_at": {
                    "$gte": start_date.isoformat(),
                    "$lte": end_date.isoformat()
                }
            }, {"_id": 0}).to_list(1000)
        
        # Calculate metrics
        total_trades = len(trades)
        winning = [t for t in trades if t.get("pnl", 0) > 0]
        losing = [t for t in trades if t.get("pnl", 0) < 0]
        
        total_profit = sum(t.get("pnl", 0) for t in winning)
        total_loss = sum(abs(t.get("pnl", 0)) for t in losing)
        net_pnl = total_profit - total_loss
        
        # Calculate by symbol
        by_symbol = defaultdict(lambda: {"trades": 0, "pnl": 0})
        for trade in trades:
            symbol = trade.get("symbol", "UNKNOWN")
            by_symbol[symbol]["trades"] += 1
            by_symbol[symbol]["pnl"] += trade.get("pnl", 0)
        
        return {
            "period": {
                "start": start_date.isoformat(),
                "end": end_date.isoformat()
            },
            "summary": {
                "total_trades": total_trades,
                "winning_trades": len(winning),
                "losing_trades": len(losing),
                "win_rate": round(len(winning) / total_trades * 100, 1) if total_trades > 0 else 0,
                "total_profit": round(total_profit, 2),
                "total_loss": round(total_loss, 2),
                "net_pnl": round(net_pnl, 2),
                "profit_factor": round(total_profit / total_loss, 2) if total_loss > 0 else 0
            },
            "by_symbol": {
                symbol: {
                    "trades": data["trades"],
                    "pnl": round(data["pnl"], 2)
                }
                for symbol, data in by_symbol.items()
            },
            "generated_at": datetime.now(timezone.utc).isoformat()
        }
    
    async def generate_daily_summary(
        self,
        user_id: str,
        date: datetime = None
    ) -> Dict:
        """Generate daily trading summary.
        
        Args:
            user_id: User ID
            date: Date for summary (defaults to today)
            
        Returns:
            Daily summary dict
        """
        if date is None:
            date = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        
        end_date = date + timedelta(days=1)
        
        trades = []
        if self.db:
            trades = await self.db.trades.find({
                "user_id": user_id,
                "opened_at": {
                    "$gte": date.isoformat(),
                    "$lt": end_date.isoformat()
                }
            }, {"_id": 0}).to_list(100)
        
        open_trades = [t for t in trades if t.get("status") == "open"]
        closed_trades = [t for t in trades if t.get("status") == "closed"]
        
        return {
            "date": date.date().isoformat(),
            "trades_opened": len(trades),
            "trades_closed": len(closed_trades),
            "trades_still_open": len(open_trades),
            "realized_pnl": round(sum(t.get("pnl", 0) for t in closed_trades), 2),
            "unrealized_pnl": round(sum(t.get("pnl", 0) for t in open_trades), 2)
        }
    
    async def generate_referral_report(
        self,
        user_id: str
    ) -> Dict:
        """Generate referral network report.
        
        Args:
            user_id: User ID
            
        Returns:
            Referral report dict
        """
        user = None
        if self.db:
            user = await self.db.users.find_one({"id": user_id}, {"_id": 0})
        
        if not user:
            return {"error": "User not found"}
        
        referral_code = user.get("referral_code")
        
        # Get direct referrals
        direct_referrals = []
        if self.db:
            direct_referrals = await self.db.users.find(
                {"referred_by": referral_code},
                {"_id": 0, "password_hash": 0}
            ).to_list(1000)
        
        # Calculate commissions
        total_commission = user.get("reward", 0)
        
        return {
            "user_id": user_id,
            "referral_code": referral_code,
            "direct_referrals": len(direct_referrals),
            "total_network_size": len(direct_referrals),  # Simplified - would need recursive count
            "total_commission_earned": round(total_commission, 2),
            "referral_list": [
                {
                    "username": r.get("username"),
                    "email": r.get("email"),
                    "joined_at": r.get("created_at")
                }
                for r in direct_referrals[:20]  # Limit to 20
            ]
        }
    
    async def generate_tax_report(
        self,
        user_id: str,
        year: int
    ) -> Dict:
        """Generate tax report for a year.
        
        Args:
            user_id: User ID
            year: Tax year
            
        Returns:
            Tax report dict
        """
        start_date = datetime(year, 1, 1, tzinfo=timezone.utc)
        end_date = datetime(year, 12, 31, 23, 59, 59, tzinfo=timezone.utc)
        
        trades = []
        withdrawals = []
        # deposits = []  # Reserved for future use
        
        if self.db:
            trades = await self.db.trades.find({
                "user_id": user_id,
                "status": "closed",
                "closed_at": {
                    "$gte": start_date.isoformat(),
                    "$lte": end_date.isoformat()
                }
            }, {"_id": 0}).to_list(10000)
            
            withdrawals = await self.db.withdrawals.find({
                "user_id": user_id,
                "status": "completed",
                "processed_at": {
                    "$gte": start_date.isoformat(),
                    "$lte": end_date.isoformat()
                }
            }, {"_id": 0}).to_list(1000)
        
        total_pnl = sum(t.get("pnl", 0) for t in trades)
        total_withdrawals = sum(w.get("amount", 0) for w in withdrawals)
        total_fees = sum(w.get("fee", 0) for w in withdrawals)
        
        return {
            "tax_year": year,
            "user_id": user_id,
            "trading": {
                "total_trades": len(trades),
                "total_pnl": round(total_pnl, 2),
                "gains": round(sum(t.get("pnl", 0) for t in trades if t.get("pnl", 0) > 0), 2),
                "losses": round(sum(abs(t.get("pnl", 0)) for t in trades if t.get("pnl", 0) < 0), 2)
            },
            "withdrawals": {
                "count": len(withdrawals),
                "total_amount": round(total_withdrawals, 2),
                "total_fees": round(total_fees, 2)
            },
            "disclaimer": "This report is for informational purposes only. Consult a tax professional for advice.",
            "generated_at": datetime.now(timezone.utc).isoformat()
        }
