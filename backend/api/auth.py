"""Authentication Handler Module.

Handles all authentication-related operations:
- User registration
- Login/logout
- JWT token management
- Password management

Flow: Client → API → Auth → Core Domain → Execution → Finance
"""
import os
import logging
import time
from typing import Dict, Optional
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
import jwt as pyjwt
import uuid

logger = logging.getLogger(__name__)

# Simple token generation
SECRET = "ULTRA_SECURE_SECRET"

def generate_token(user_id, role, device_id):
    """Generate JWT token with user info.
    
    Args:
        user_id: User ID
        role: User role (user/admin)
        device_id: Device identifier
        
    Returns:
        JWT token string
    """
    return pyjwt.encode({
        "uid": user_id,
        "role": role,
        "device": device_id,
        "iat": time.time(),
        "exp": time.time() + 3600
    }, SECRET, algorithm="HS256")


def verify_token(token, device_id=None):
    """Verify JWT token.
    
    Args:
        token: JWT token string
        device_id: Expected device ID (optional)
        
    Returns:
        Decoded payload
        
    Raises:
        Exception: If device mismatch or invalid token
    """
    try:
        payload = pyjwt.decode(token, SECRET, algorithms=["HS256"])
        if device_id and payload["device"] != device_id:
            raise Exception("DEVICE_MISMATCH")
        return payload
    except pyjwt.ExpiredSignatureError:
        raise Exception("TOKEN_EXPIRED")
    except pyjwt.InvalidTokenError:
        raise Exception("INVALID_TOKEN")


class AuthHandler:
    """Authentication and authorization handler."""
    
    def __init__(
        self,
        secret_key: str = None,
        algorithm: str = "HS256",
        token_expire_hours: int = 24
    ):
        """Initialize Auth Handler.
        
        Args:
            secret_key: JWT secret key
            algorithm: JWT algorithm
            token_expire_hours: Token expiration in hours
        """
        self.secret_key = secret_key or os.environ.get("JWT_SECRET", "dealpha-secret-key-2024")
        self.algorithm = algorithm
        self.token_expire_hours = token_expire_hours
        
        self.pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
    
    def hash_password(self, password: str) -> str:
        """Hash a password.
        
        Args:
            password: Plain text password
            
        Returns:
            Hashed password
        """
        return self.pwd_context.hash(password)
    
    def verify_password(self, plain_password: str, hashed_password: str) -> bool:
        """Verify a password against hash.
        
        Args:
            plain_password: Plain text password
            hashed_password: Stored hash
            
        Returns:
            True if matches, False otherwise
        """
        try:
            return self.pwd_context.verify(plain_password, hashed_password)
        except Exception:
            return False
    
    def create_access_token(
        self,
        data: Dict,
        expires_delta: timedelta = None
    ) -> str:
        """Create JWT access token.
        
        Args:
            data: Token payload data
            expires_delta: Custom expiration time
            
        Returns:
            JWT token string
        """
        to_encode = data.copy()
        expire = datetime.now(timezone.utc) + (
            expires_delta or timedelta(hours=self.token_expire_hours)
        )
        to_encode.update({"exp": expire})
        return jwt.encode(to_encode, self.secret_key, algorithm=self.algorithm)
    
    def decode_token(self, token: str) -> Optional[Dict]:
        """Decode and validate JWT token.
        
        Args:
            token: JWT token string
            
        Returns:
            Token payload or None if invalid
        """
        try:
            payload = jwt.decode(token, self.secret_key, algorithms=[self.algorithm])
            return payload
        except JWTError as e:
            logger.warning(f"Token decode failed: {e}")
            return None
    
    def get_user_id_from_token(self, token: str) -> Optional[str]:
        """Extract user ID from token.
        
        Args:
            token: JWT token
            
        Returns:
            User ID or None
        """
        payload = self.decode_token(token)
        if payload:
            return payload.get("sub")
        return None
    
    def is_token_valid(self, token: str) -> bool:
        """Check if token is valid and not expired.
        
        Args:
            token: JWT token
            
        Returns:
            True if valid, False otherwise
        """
        payload = self.decode_token(token)
        if not payload:
            return False
        
        exp = payload.get("exp")
        if exp:
            exp_datetime = datetime.fromtimestamp(exp, tz=timezone.utc)
            if datetime.now(timezone.utc) > exp_datetime:
                return False
        
        return True
    
    def refresh_token(self, token: str) -> Optional[str]:
        """Refresh an existing token.
        
        Args:
            token: Current valid token
            
        Returns:
            New token or None if invalid
        """
        payload = self.decode_token(token)
        if not payload:
            return None
        
        # Remove old expiration
        payload.pop("exp", None)
        
        return self.create_access_token(payload)
    
    def validate_password_strength(self, password: str) -> Dict:
        """Validate password strength.
        
        Args:
            password: Password to validate
            
        Returns:
            Validation result
        """
        errors = []
        
        if len(password) < 8:
            errors.append("Password must be at least 8 characters")
        
        if not any(c.isupper() for c in password):
            errors.append("Password must contain uppercase letter")
        
        if not any(c.islower() for c in password):
            errors.append("Password must contain lowercase letter")
        
        if not any(c.isdigit() for c in password):
            errors.append("Password must contain a number")
        
        return {
            "valid": len(errors) == 0,
            "errors": errors
        }
    
    def generate_reset_token(self, user_id: str) -> str:
        """Generate password reset token.
        
        Args:
            user_id: User ID
            
        Returns:
            Reset token (short lived)
        """
        return self.create_access_token(
            {"sub": user_id, "type": "reset"},
            expires_delta=timedelta(hours=1)
        )
    
    def verify_reset_token(self, token: str) -> Optional[str]:
        """Verify password reset token.
        
        Args:
            token: Reset token
            
        Returns:
            User ID if valid, None otherwise
        """
        payload = self.decode_token(token)
        if payload and payload.get("type") == "reset":
            return payload.get("sub")
        return None
