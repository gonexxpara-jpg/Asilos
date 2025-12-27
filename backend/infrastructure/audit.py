"""Audit Logger Module.

Provides comprehensive audit logging for:
- User actions
- Trade activities
- Admin operations
- Security events
"""
import logging
from typing import Dict, List, Optional
from datetime import datetime, timezone
import uuid
import json

logger = logging.getLogger(__name__)

# Import for trade pipeline
try:
    from core.decision_engine import DecisionEngine
    from .kafka_bus import publish
except ImportError:
    DecisionEngine = None
    publish = lambda topic, data: False


# Simple audit function
def audit(action: str, actor: str, data: dict) -> None:
    """Log an audit event.
    
    Args:
        action: Action performed (e.g., "LOGIN", "TRADE_OPEN")
        actor: Who performed the action (user_id or system)
        data: Additional event data
    """
    print(f"[AUDIT] {actor} -> {action}: {data}")


# Trade pipeline function
def trade_pipeline(signal: dict) -> bool:
    """Process trade signal through decision pipeline.
    
    Args:
        signal: Trade signal to process
        
    Returns:
        True if trade approved, False if rejected
    """
    if DecisionEngine is None:
        audit("TRADE_ERROR", "system", {"error": "DecisionEngine not available"})
        return False
    
    decision_engine = DecisionEngine()
    
    if not decision_engine.approve(signal):
        publish("TRADE_REJECTED", signal)
        audit("TRADE_REJECTED", "system", signal)
        return False
    
    publish("TRADE_APPROVED", signal)
    audit("TRADE_APPROVED", "system", signal)
    return True


class AuditLogger:
    """Audit logging system."""
    
    EVENT_TYPES = [
        "auth.login",
        "auth.logout",
        "auth.failed",
        "auth.password_change",
        "user.created",
        "user.updated",
        "user.deleted",
        "trade.opened",
        "trade.closed",
        "trade.modified",
        "withdrawal.requested",
        "withdrawal.approved",
        "withdrawal.rejected",
        "deposit.received",
        "admin.action",
        "system.error",
        "security.alert"
    ]
    
    def __init__(self, db=None):
        """Initialize Audit Logger.
        
        Args:
            db: Database connection for persistent storage
        """
        self.db = db
        self._logs: List[Dict] = []  # In-memory log buffer
    
    async def log(
        self,
        event_type: str,
        user_id: Optional[str] = None,
        action: str = "",
        details: Dict = None,
        ip_address: str = None,
        success: bool = True
    ):
        """Log an audit event.
        
        Args:
            event_type: Type of event
            user_id: User ID (if applicable)
            action: Description of action
            details: Additional event details
            ip_address: Source IP address
            success: Whether action succeeded
        """
        log_entry = {
            "id": str(uuid.uuid4()),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "event_type": event_type,
            "user_id": user_id,
            "action": action,
            "details": details or {},
            "ip_address": ip_address,
            "success": success
        }
        
        # Store in memory
        self._logs.append(log_entry)
        if len(self._logs) > 10000:
            self._logs = self._logs[-10000:]
        
        # Store in database if available
        if self.db:
            try:
                await self.db.audit_logs.insert_one(log_entry)
            except Exception as e:
                logger.error(f"Failed to store audit log: {e}")
        
        # Also log to standard logger
        log_level = logging.INFO if success else logging.WARNING
        logger.log(log_level, f"AUDIT: {event_type} - {action} - User: {user_id}")
    
    async def log_auth_event(
        self,
        user_id: str,
        event: str,
        ip_address: str = None,
        success: bool = True
    ):
        """Log authentication event.
        
        Args:
            user_id: User ID
            event: Auth event type
            ip_address: Source IP
            success: Whether auth succeeded
        """
        event_type = f"auth.{event}" if not event.startswith("auth.") else event
        await self.log(
            event_type=event_type,
            user_id=user_id,
            action=f"Authentication: {event}",
            ip_address=ip_address,
            success=success
        )
    
    async def log_trade_event(
        self,
        user_id: str,
        trade_id: str,
        event: str,
        trade_details: Dict = None
    ):
        """Log trade event.
        
        Args:
            user_id: User ID
            trade_id: Trade ID
            event: Trade event type
            trade_details: Trade information
        """
        event_type = f"trade.{event}" if not event.startswith("trade.") else event
        await self.log(
            event_type=event_type,
            user_id=user_id,
            action=f"Trade {event}: {trade_id}",
            details={"trade_id": trade_id, **(trade_details or {})}
        )
    
    async def log_admin_action(
        self,
        admin_id: str,
        action: str,
        target_type: str,
        target_id: str,
        details: Dict = None
    ):
        """Log admin action.
        
        Args:
            admin_id: Admin user ID
            action: Action performed
            target_type: Type of target (user, trade, etc.)
            target_id: Target ID
            details: Additional details
        """
        await self.log(
            event_type="admin.action",
            user_id=admin_id,
            action=f"Admin: {action} on {target_type}",
            details={
                "target_type": target_type,
                "target_id": target_id,
                **(details or {})
            }
        )
    
    async def log_security_alert(
        self,
        alert_type: str,
        user_id: str = None,
        details: Dict = None,
        ip_address: str = None
    ):
        """Log security alert.
        
        Args:
            alert_type: Type of security alert
            user_id: Related user ID
            details: Alert details
            ip_address: Source IP
        """
        await self.log(
            event_type="security.alert",
            user_id=user_id,
            action=f"Security Alert: {alert_type}",
            details={"alert_type": alert_type, **(details or {})},
            ip_address=ip_address,
            success=False
        )
    
    async def get_logs(
        self,
        user_id: str = None,
        event_type: str = None,
        start_date: datetime = None,
        end_date: datetime = None,
        limit: int = 100
    ) -> List[Dict]:
        """Query audit logs.
        
        Args:
            user_id: Filter by user
            event_type: Filter by event type
            start_date: Filter from date
            end_date: Filter to date
            limit: Maximum results
            
        Returns:
            List of matching log entries
        """
        if self.db:
            query = {}
            if user_id:
                query["user_id"] = user_id
            if event_type:
                query["event_type"] = {"$regex": f"^{event_type}"}
            if start_date:
                query.setdefault("timestamp", {})["$gte"] = start_date.isoformat()
            if end_date:
                query.setdefault("timestamp", {})["$lte"] = end_date.isoformat()
            
            logs = await self.db.audit_logs.find(
                query,
                {"_id": 0}
            ).sort("timestamp", -1).limit(limit).to_list(limit)
            
            return logs
        
        # Filter in-memory logs
        filtered = self._logs
        if user_id:
            filtered = [log for log in filtered if log["user_id"] == user_id]
        if event_type:
            filtered = [log for log in filtered if log["event_type"].startswith(event_type)]
        
        return filtered[-limit:][::-1]
    
    def export_logs(self, logs: List[Dict]) -> str:
        """Export logs as JSON string.
        
        Args:
            logs: Logs to export
            
        Returns:
            JSON string
        """
        return json.dumps(logs, indent=2)
