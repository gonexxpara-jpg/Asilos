"""Withdrawal Management Module.

Handles withdrawal requests including:
- Request submission
- Admin approval workflow
- Fee calculations
- Processing status tracking
"""
import logging
from typing import Dict, List, Optional
import uuid
from datetime import datetime, timezone

logger = logging.getLogger(__name__)


# Simple withdrawal check function
def can_withdraw(amount: float, profit: float, locked: bool) -> bool:
    """Check if withdrawal is allowed.
    
    Args:
        amount: Amount to withdraw
        profit: Available profit balance
        locked: Whether funds are locked
        
    Returns:
        True if withdrawal is allowed, False otherwise
    """
    if locked:
        return False
    return amount <= profit


class WithdrawalManager:
    """Withdrawal request management system."""
    
    STATUS_PENDING = "pending"
    STATUS_APPROVED = "approved"
    STATUS_REJECTED = "rejected"
    STATUS_COMPLETED = "completed"
    
    def __init__(
        self,
        db=None,
        min_withdrawal: float = 10.0,
        fee_percent: float = 1.0,
        fee_fixed: float = 1.0,
        auto_approve_below: float = 100.0
    ):
        """Initialize Withdrawal Manager.
        
        Args:
            db: Database connection
            min_withdrawal: Minimum withdrawal amount
            fee_percent: Fee as percentage of amount
            fee_fixed: Fixed fee amount
            auto_approve_below: Auto-approve withdrawals below this amount
        """
        self.db = db
        self.min_withdrawal = min_withdrawal
        self.fee_percent = fee_percent
        self.fee_fixed = fee_fixed
        self.auto_approve_below = auto_approve_below
    
    def calculate_fee(self, amount: float) -> Dict:
        """Calculate withdrawal fee.
        
        Args:
            amount: Withdrawal amount
            
        Returns:
            Fee breakdown dict
        """
        percent_fee = amount * (self.fee_percent / 100)
        total_fee = percent_fee + self.fee_fixed
        net_amount = amount - total_fee
        
        return {
            "gross_amount": amount,
            "percent_fee": round(percent_fee, 2),
            "fixed_fee": self.fee_fixed,
            "total_fee": round(total_fee, 2),
            "net_amount": round(net_amount, 2)
        }
    
    async def create_request(
        self,
        user_id: str,
        amount: float,
        wallet_address: str,
        network: str = "TRC20",
        currency: str = "USDT"
    ) -> Dict:
        """Create a new withdrawal request.
        
        Args:
            user_id: User ID
            amount: Withdrawal amount
            wallet_address: Destination wallet
            network: Network type
            currency: Currency type
            
        Returns:
            Request creation result
        """
        # Validate amount
        if amount < self.min_withdrawal:
            return {
                "success": False,
                "error": f"Minimum withdrawal is ${self.min_withdrawal}"
            }
        
        # Calculate fees
        fee_info = self.calculate_fee(amount)
        
        # Check balance if database is available
        if self.db:
            user = await self.db.users.find_one({"id": user_id})
            if not user:
                return {"success": False, "error": "User not found"}
            
            if user.get("balance", 0) < amount:
                return {"success": False, "error": "Insufficient balance"}
        
        # Create request
        request_id = str(uuid.uuid4())
        timestamp = datetime.now(timezone.utc)
        
        request = {
            "id": request_id,
            "user_id": user_id,
            "amount": amount,
            "currency": currency,
            "wallet_address": wallet_address,
            "network": network,
            "fee": fee_info["total_fee"],
            "net_amount": fee_info["net_amount"],
            "status": self.STATUS_PENDING,
            "created_at": timestamp.isoformat(),
            "processed_at": None,
            "admin_note": None,
            "tx_hash": None
        }
        
        # Auto-approve small withdrawals
        if amount <= self.auto_approve_below:
            request["status"] = self.STATUS_APPROVED
            request["admin_note"] = "Auto-approved (below threshold)"
        
        if self.db:
            await self.db.withdrawals.insert_one(request)
            
            # Deduct from balance
            await self.db.users.update_one(
                {"id": user_id},
                {"$inc": {"balance": -amount}}
            )
        
        logger.info(f"Withdrawal request created: {request_id} - ${amount}")
        return {
            "success": True,
            "request": request,
            "fee_breakdown": fee_info
        }
    
    async def approve_request(
        self,
        request_id: str,
        admin_note: Optional[str] = None
    ) -> Dict:
        """Approve a withdrawal request.
        
        Args:
            request_id: Request ID
            admin_note: Optional admin note
            
        Returns:
            Approval result
        """
        if not self.db:
            return {"success": False, "error": "Database not connected"}
        
        request = await self.db.withdrawals.find_one({"id": request_id})
        if not request:
            return {"success": False, "error": "Request not found"}
        
        if request["status"] != self.STATUS_PENDING:
            return {"success": False, "error": "Request already processed"}
        
        await self.db.withdrawals.update_one(
            {"id": request_id},
            {"$set": {
                "status": self.STATUS_APPROVED,
                "admin_note": admin_note,
                "processed_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        logger.info(f"Withdrawal approved: {request_id}")
        return {"success": True}
    
    async def reject_request(
        self,
        request_id: str,
        reason: str
    ) -> Dict:
        """Reject a withdrawal request.
        
        Args:
            request_id: Request ID
            reason: Rejection reason
            
        Returns:
            Rejection result
        """
        if not self.db:
            return {"success": False, "error": "Database not connected"}
        
        request = await self.db.withdrawals.find_one({"id": request_id})
        if not request:
            return {"success": False, "error": "Request not found"}
        
        if request["status"] != self.STATUS_PENDING:
            return {"success": False, "error": "Request already processed"}
        
        # Refund the amount
        await self.db.users.update_one(
            {"id": request["user_id"]},
            {"$inc": {"balance": request["amount"]}}
        )
        
        await self.db.withdrawals.update_one(
            {"id": request_id},
            {"$set": {
                "status": self.STATUS_REJECTED,
                "admin_note": reason,
                "processed_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        logger.info(f"Withdrawal rejected: {request_id} - {reason}")
        return {"success": True}
    
    async def complete_request(
        self,
        request_id: str,
        tx_hash: str
    ) -> Dict:
        """Mark a withdrawal as completed with transaction hash.
        
        Args:
            request_id: Request ID
            tx_hash: Blockchain transaction hash
            
        Returns:
            Completion result
        """
        if not self.db:
            return {"success": False, "error": "Database not connected"}
        
        await self.db.withdrawals.update_one(
            {"id": request_id},
            {"$set": {
                "status": self.STATUS_COMPLETED,
                "tx_hash": tx_hash,
                "processed_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        logger.info(f"Withdrawal completed: {request_id} - {tx_hash}")
        return {"success": True}
    
    async def get_requests(
        self,
        status: Optional[str] = None,
        user_id: Optional[str] = None,
        limit: int = 50
    ) -> List[Dict]:
        """Get withdrawal requests.
        
        Args:
            status: Filter by status
            user_id: Filter by user
            limit: Maximum results
            
        Returns:
            List of requests
        """
        if not self.db:
            return []
        
        query = {}
        if status:
            query["status"] = status
        if user_id:
            query["user_id"] = user_id
        
        requests = await self.db.withdrawals.find(
            query,
            {"_id": 0}
        ).sort("created_at", -1).limit(limit).to_list(limit)
        
        return requests
