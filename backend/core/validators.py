"""Trade and Signal Validators.

Validation utilities for trade parameters, signals, and market conditions.
"""
from typing import Dict, Optional
from datetime import datetime, timezone


class Validators:
    """Trade and signal validation utilities."""
    
    @staticmethod
    def validate_trade_params(
        symbol: str,
        direction: str,
        lot_size: float,
        entry: float,
        stop_loss: float,
        take_profit: float
    ) -> Dict:
        """Validate trade parameters.
        
        Args:
            symbol: Trading symbol
            direction: Trade direction (BUY/SELL)
            lot_size: Position size
            entry: Entry price
            stop_loss: Stop loss price
            take_profit: Take profit price
            
        Returns:
            Dict with 'valid' bool and 'errors' list
        """
        errors = []
        
        if not symbol or len(symbol) < 3:
            errors.append("Invalid symbol")
        
        if direction not in ["BUY", "SELL"]:
            errors.append("Invalid direction - must be BUY or SELL")
        
        if lot_size < 0.01 or lot_size > 100:
            errors.append("Invalid lot size - must be between 0.01 and 100")
        
        if entry <= 0:
            errors.append("Invalid entry price")
        
        if stop_loss <= 0:
            errors.append("Invalid stop loss price")
        
        if take_profit <= 0:
            errors.append("Invalid take profit price")
        
        # Validate SL/TP direction
        if direction == "BUY":
            if stop_loss >= entry:
                errors.append("Stop loss must be below entry for BUY")
            if take_profit <= entry:
                errors.append("Take profit must be above entry for BUY")
        elif direction == "SELL":
            if stop_loss <= entry:
                errors.append("Stop loss must be above entry for SELL")
            if take_profit >= entry:
                errors.append("Take profit must be below entry for SELL")
        
        return {
            "valid": len(errors) == 0,
            "errors": errors
        }
    
    @staticmethod
    def validate_signal(
        signal: Dict,
        min_ai_score: int = 70,
        min_rr: float = 1.5
    ) -> Dict:
        """Validate a trading signal.
        
        Args:
            signal: Signal data dict
            min_ai_score: Minimum required AI score
            min_rr: Minimum required risk-reward ratio
            
        Returns:
            Dict with 'valid' bool and 'reason' if invalid
        """
        if not signal:
            return {"valid": False, "reason": "Empty signal"}
        
        if signal.get("blocked"):
            return {"valid": False, "reason": signal.get("reason", "Signal blocked")}
        
        ai_score = signal.get("ai_score", 0)
        if ai_score < min_ai_score:
            return {"valid": False, "reason": f"AI score {ai_score} below threshold {min_ai_score}"}
        
        rr = signal.get("rr", 0)
        if rr < min_rr:
            return {"valid": False, "reason": f"Risk-reward {rr} below minimum {min_rr}"}
        
        return {"valid": True, "reason": None}
    
    @staticmethod
    def validate_spread(current_spread: float, max_spread_pips: float = 3.0) -> bool:
        """Validate if current spread is acceptable.
        
        Args:
            current_spread: Current spread in pips
            max_spread_pips: Maximum allowed spread
            
        Returns:
            True if spread is acceptable, False otherwise
        """
        return current_spread <= max_spread_pips
    
    @staticmethod
    def validate_market_hours(symbol: str, hour: int) -> bool:
        """Validate if market is open for the symbol.
        
        Args:
            symbol: Trading symbol
            hour: Current hour in UTC
            
        Returns:
            True if market is open, False otherwise
        """
        symbol_upper = symbol.upper()
        
        # Crypto markets are 24/7
        if any(crypto in symbol_upper for crypto in ["BTC", "ETH", "USDT"]):
            return True
        
        # Forex markets (Sunday 5 PM - Friday 5 PM EST)
        # For simplicity, allow most hours except weekend
        current_day = datetime.now(timezone.utc).weekday()
        if current_day == 5:  # Saturday
            return False
        if current_day == 6 and hour < 21:  # Sunday before market open
            return False
        
        return True
