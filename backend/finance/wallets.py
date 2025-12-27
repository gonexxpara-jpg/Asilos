"""Wallet Management Module.

Handles user wallet operations including:
- Balance tracking
- Deposits and withdrawals
- Transaction history
- Multi-currency support
"""
import logging
from typing import Dict, List, Optional
import uuid
from datetime import datetime, timezone

logger = logging.getLogger(__name__)


# Simple Wallet class
class Wallet:
    """Simple wallet for balance and PnL tracking."""
    
    def __init__(self, balance: float = 0):
        """Initialize wallet with starting balance.
        
        Args:
            balance: Initial balance (default 0)
        """
        self.balance = balance
        self.pnl = 0
    
    def credit(self, amount: float):
        """Credit amount to wallet.
        
        Args:
            amount: Amount to add
        """
        self.balance += amount
        self.pnl += amount
    
    def debit(self, amount: float) -> bool:
        """Debit amount from wallet.
        
        Args:
            amount: Amount to subtract
            
        Returns:
            True if successful, False if insufficient balance
        """
        if amount > self.balance:
            return False
        self.balance -= amount
        return True
    
    def __repr__(self):
        return f"Wallet(balance={self.balance}, pnl={self.pnl})"


class WalletManager:
    """User wallet management system."""
    
    SUPPORTED_CURRENCIES = ["USD", "USDT", "BTC", "ETH"]
    
    def __init__(self, db=None):
        """Initialize Wallet Manager.
        
        Args:
            db: Database connection (optional for standalone use)
        """
        self.db = db
        self._wallets: Dict[str, Dict] = {}  # In-memory cache
    
    async def get_wallet(self, user_id: str) -> Dict:
        """Get user wallet information.
        
        Args:
            user_id: User ID
            
        Returns:
            Wallet info dict
        """
        if self.db:
            user = await self.db.users.find_one({"id": user_id}, {"_id": 0})
            if user:
                return {
                    "user_id": user_id,
                    "balance": user.get("balance", 0),
                    "profit": user.get("profit", 0),
                    "reward": user.get("reward", 0),
                    "withdrawal_wallet": user.get("withdrawal_wallet"),
                    "withdrawal_network": user.get("withdrawal_network", "TRC20")
                }
        
        return self._wallets.get(user_id, {
            "user_id": user_id,
            "balance": 0,
            "profit": 0,
            "reward": 0
        })
    
    async def update_balance(
        self,
        user_id: str,
        amount: float,
        operation: str,
        description: str = ""
    ) -> Dict:
        """Update user balance.
        
        Args:
            user_id: User ID
            amount: Amount to add (positive) or subtract (negative)
            operation: Operation type ('deposit', 'withdrawal', 'trade', 'reward')
            description: Transaction description
            
        Returns:
            Updated wallet info
        """
        tx_id = str(uuid.uuid4())
        timestamp = datetime.now(timezone.utc)
        
        if self.db:
            # Get current balance
            user = await self.db.users.find_one({"id": user_id})
            if not user:
                return {"success": False, "error": "User not found"}
            
            current_balance = user.get("balance", 0)
            new_balance = current_balance + amount
            
            if new_balance < 0:
                return {"success": False, "error": "Insufficient balance"}
            
            # Update balance
            update_fields = {"balance": new_balance}
            if operation == "trade":
                update_fields["profit"] = user.get("profit", 0) + amount
            elif operation == "reward":
                update_fields["reward"] = user.get("reward", 0) + amount
            
            await self.db.users.update_one(
                {"id": user_id},
                {"$set": update_fields}
            )
            
            # Record transaction
            await self.db.transactions.insert_one({
                "id": tx_id,
                "user_id": user_id,
                "type": operation,
                "amount": amount,
                "balance_after": new_balance,
                "description": description,
                "timestamp": timestamp.isoformat()
            })
            
            logger.info(f"Balance updated: {user_id} {operation} ${amount} -> ${new_balance}")
            return {
                "success": True,
                "transaction_id": tx_id,
                "new_balance": new_balance
            }
        
        # In-memory fallback
        if user_id not in self._wallets:
            self._wallets[user_id] = {"balance": 0, "profit": 0, "reward": 0}
        
        self._wallets[user_id]["balance"] += amount
        return {
            "success": True,
            "transaction_id": tx_id,
            "new_balance": self._wallets[user_id]["balance"]
        }
    
    async def get_transactions(
        self,
        user_id: str,
        limit: int = 50,
        tx_type: Optional[str] = None
    ) -> List[Dict]:
        """Get transaction history for a user.
        
        Args:
            user_id: User ID
            limit: Maximum transactions to return
            tx_type: Filter by transaction type
            
        Returns:
            List of transactions
        """
        if self.db:
            query = {"user_id": user_id}
            if tx_type:
                query["type"] = tx_type
            
            transactions = await self.db.transactions.find(
                query,
                {"_id": 0}
            ).sort("timestamp", -1).limit(limit).to_list(limit)
            
            return transactions
        
        return []
    
    async def set_withdrawal_address(
        self,
        user_id: str,
        address: str,
        network: str = "TRC20"
    ) -> Dict:
        """Set user's withdrawal wallet address.
        
        Args:
            user_id: User ID
            address: Wallet address
            network: Network type
            
        Returns:
            Update result
        """
        if self.db:
            await self.db.users.update_one(
                {"id": user_id},
                {"$set": {
                    "withdrawal_wallet": address,
                    "withdrawal_network": network
                }}
            )
            return {"success": True}
        
        return {"success": False, "error": "Database not connected"}
