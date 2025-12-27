"""API Gateway Module.

Central entry point for API routing and middleware:
- Request routing
- Response formatting
- Error handling
- Logging
"""
import logging
from typing import Dict, Any, Optional, Callable
from datetime import datetime, timezone
from functools import wraps

logger = logging.getLogger(__name__)


class APIGateway:
    """API Gateway and middleware handler."""
    
    def __init__(self):
        """Initialize API Gateway."""
        self.request_count = 0
        self.error_count = 0
        self.start_time = datetime.now(timezone.utc)
    
    def format_response(
        self,
        data: Any = None,
        success: bool = True,
        message: str = None,
        error: str = None,
        status_code: int = 200
    ) -> Dict:
        """Format standard API response.
        
        Args:
            data: Response data
            success: Success flag
            message: Success message
            error: Error message
            status_code: HTTP status code
            
        Returns:
            Formatted response dict
        """
        response = {
            "success": success,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        
        if data is not None:
            response["data"] = data
        
        if message:
            response["message"] = message
        
        if error:
            response["error"] = error
            response["success"] = False
        
        return response
    
    def format_error(
        self,
        error: str,
        code: str = None,
        details: Dict = None
    ) -> Dict:
        """Format error response.
        
        Args:
            error: Error message
            code: Error code
            details: Additional details
            
        Returns:
            Error response dict
        """
        self.error_count += 1
        
        response = {
            "success": False,
            "error": error,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        
        if code:
            response["code"] = code
        
        if details:
            response["details"] = details
        
        return response
    
    def format_paginated(
        self,
        items: list,
        total: int,
        page: int,
        page_size: int
    ) -> Dict:
        """Format paginated response.
        
        Args:
            items: Page items
            total: Total items count
            page: Current page number
            page_size: Items per page
            
        Returns:
            Paginated response dict
        """
        total_pages = (total + page_size - 1) // page_size
        
        return self.format_response(
            data={
                "items": items,
                "pagination": {
                    "total": total,
                    "page": page,
                    "page_size": page_size,
                    "total_pages": total_pages,
                    "has_next": page < total_pages,
                    "has_prev": page > 1
                }
            }
        )
    
    def log_request(
        self,
        method: str,
        path: str,
        user_id: str = None,
        ip_address: str = None
    ):
        """Log API request.
        
        Args:
            method: HTTP method
            path: Request path
            user_id: User ID if authenticated
            ip_address: Client IP
        """
        self.request_count += 1
        logger.info(
            f"API Request: {method} {path} | "
            f"User: {user_id or 'anonymous'} | "
            f"IP: {ip_address or 'unknown'}"
        )
    
    def get_stats(self) -> Dict:
        """Get gateway statistics.
        
        Returns:
            Statistics dict
        """
        uptime = (datetime.now(timezone.utc) - self.start_time).total_seconds()
        
        return {
            "uptime_seconds": round(uptime, 2),
            "total_requests": self.request_count,
            "total_errors": self.error_count,
            "error_rate": round(
                self.error_count / self.request_count * 100, 2
            ) if self.request_count > 0 else 0,
            "requests_per_minute": round(
                self.request_count / (uptime / 60), 2
            ) if uptime > 0 else 0
        }


# Response formatting decorators
def api_response(func: Callable):
    """Decorator to format function return as API response."""
    @wraps(func)
    async def wrapper(*args, **kwargs):
        gateway = APIGateway()
        try:
            result = await func(*args, **kwargs)
            if isinstance(result, dict) and "success" in result:
                return result
            return gateway.format_response(data=result)
        except Exception as e:
            logger.error(f"API Error in {func.__name__}: {e}")
            return gateway.format_error(str(e))
    return wrapper


def handle_exceptions(func: Callable):
    """Decorator to handle exceptions in API endpoints."""
    @wraps(func)
    async def wrapper(*args, **kwargs):
        try:
            return await func(*args, **kwargs)
        except ValueError as e:
            return {"success": False, "error": str(e), "code": "VALIDATION_ERROR"}
        except PermissionError as e:
            return {"success": False, "error": str(e), "code": "PERMISSION_DENIED"}
        except Exception as e:
            logger.exception(f"Unhandled error in {func.__name__}")
            return {"success": False, "error": "Internal server error", "code": "INTERNAL_ERROR"}
    return wrapper
