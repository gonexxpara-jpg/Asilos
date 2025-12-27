"""Pool Executor Module.

Handles execution for pooled/copy trading where multiple
users share trading allocations.
"""
import logging
from typing import Dict, List, Optional
import uuid
from datetime import datetime, timezone

logger = logging.getLogger(__name__)


# Simple pool strategy function
def pool_strategy(signal: dict, daily_percent: float) -> dict:
    """Evaluate signal for pool trading strategy.
    
    Args:
        signal: Trade signal dict
        daily_percent: Daily return percentage for pool
        
    Returns:
        Strategy decision with status and percent
    """
    if not signal:
        return {"status": "NO_SIGNAL"}
    return {
        "status": "APPROVED",
        "percent": daily_percent
    }


class PoolExecutor:
    """Pool trading execution handler."""
    
    def __init__(self):
        """Initialize Pool Executor."""
        self.pools: Dict[str, Dict] = {}
        self.pool_trades: Dict[str, List[Dict]] = {}
    
    def create_pool(
        self,
        name: str,
        master_id: str,
        allocation_type: str = "proportional"
    ) -> Dict:
        """Create a new trading pool.
        
        Args:
            name: Pool name
            master_id: Master trader ID
            allocation_type: How to allocate trades ('proportional', 'fixed')
            
        Returns:
            Created pool info
        """
        pool_id = str(uuid.uuid4())
        pool = {
            "id": pool_id,
            "name": name,
            "master_id": master_id,
            "allocation_type": allocation_type,
            "members": [],
            "total_capital": 0.0,
            "active": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        self.pools[pool_id] = pool
        self.pool_trades[pool_id] = []
        
        logger.info(f"Pool created: {pool_id} - {name}")
        return pool
    
    def join_pool(
        self,
        pool_id: str,
        user_id: str,
        capital: float
    ) -> Dict:
        """Add a user to a trading pool.
        
        Args:
            pool_id: Pool to join
            user_id: User joining
            capital: Capital allocation
            
        Returns:
            Join result
        """
        pool = self.pools.get(pool_id)
        if not pool:
            return {"success": False, "error": "Pool not found"}
        
        member = {
            "user_id": user_id,
            "capital": capital,
            "joined_at": datetime.now(timezone.utc).isoformat()
        }
        
        pool["members"].append(member)
        pool["total_capital"] += capital
        
        logger.info(f"User {user_id} joined pool {pool_id} with ${capital}")
        return {"success": True, "pool": pool}
    
    def leave_pool(self, pool_id: str, user_id: str) -> Dict:
        """Remove a user from a pool.
        
        Args:
            pool_id: Pool ID
            user_id: User leaving
            
        Returns:
            Leave result
        """
        pool = self.pools.get(pool_id)
        if not pool:
            return {"success": False, "error": "Pool not found"}
        
        member = None
        for m in pool["members"]:
            if m["user_id"] == user_id:
                member = m
                break
        
        if not member:
            return {"success": False, "error": "User not in pool"}
        
        pool["members"].remove(member)
        pool["total_capital"] -= member["capital"]
        
        logger.info(f"User {user_id} left pool {pool_id}")
        return {"success": True}
    
    async def execute(self, trade: Dict) -> Dict:
        """Execute a pool trade.
        
        Allocates the trade proportionally to pool members.
        
        Args:
            trade: Trade details
            
        Returns:
            Execution result
        """
        pool_id = trade.get("pool_id")
        pool = self.pools.get(pool_id)
        
        if not pool:
            return {"success": False, "error": "Pool not found"}
        
        if not pool["active"]:
            return {"success": False, "error": "Pool is not active"}
        
        # Calculate allocations
        allocations = []
        for member in pool["members"]:
            ratio = member["capital"] / pool["total_capital"] if pool["total_capital"] > 0 else 0
            allocated_lots = trade["lot_size"] * ratio
            
            allocations.append({
                "user_id": member["user_id"],
                "lots": round(allocated_lots, 2),
                "ratio": round(ratio, 4)
            })
        
        # Record pool trade
        pool_trade = {
            "trade_id": trade["id"],
            "symbol": trade["symbol"],
            "direction": trade["direction"],
            "total_lots": trade["lot_size"],
            "allocations": allocations,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        self.pool_trades[pool_id].append(pool_trade)
        
        logger.info(f"Pool trade executed: {trade['id']} in pool {pool_id}")
        return {
            "success": True,
            "trade_id": trade["id"],
            "allocations": allocations
        }
    
    def get_pool(self, pool_id: str) -> Optional[Dict]:
        """Get pool information.
        
        Args:
            pool_id: Pool ID
            
        Returns:
            Pool info or None
        """
        return self.pools.get(pool_id)
    
    def get_pool_trades(self, pool_id: str, limit: int = 50) -> List[Dict]:
        """Get trades for a pool.
        
        Args:
            pool_id: Pool ID
            limit: Maximum trades to return
            
        Returns:
            List of pool trades
        """
        trades = self.pool_trades.get(pool_id, [])
        return trades[-limit:][::-1]
    
    def get_user_pools(self, user_id: str) -> List[Dict]:
        """Get all pools a user is in.
        
        Args:
            user_id: User ID
            
        Returns:
            List of pools
        """
        user_pools = []
        for pool in self.pools.values():
            for member in pool["members"]:
                if member["user_id"] == user_id:
                    user_pools.append(pool)
                    break
        return user_pools
