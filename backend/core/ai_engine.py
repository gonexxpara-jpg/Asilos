"""AI Engine for Signal Scoring.

Rule-based AI confirmation scoring system that evaluates 
trading signals based on multiple confluence factors.
"""
from typing import Optional, Dict


# Quick scoring function
def quick_score(features: dict) -> int:
    """Quick AI score calculation based on feature flags."""
    score = 0
    if features.get("smc"):
        score += 30
    if features.get("crt"):
        score += 25
    if features.get("tbs"):
        score += 20
    if features.get("rr", 0) >= 3:
        score += 25
    return score


class AIEngine:
    """AI-powered signal scoring engine."""
    
    def __init__(self, weights: Optional[Dict[str, int]] = None):
        """Initialize AI Engine with scoring weights.
        
        Args:
            weights: Custom scoring weights for different factors
        """
        self.weights = weights or {
            "structure_bos": 30,
            "structure_choch": 15,
            "liquidity": 25,
            "rr_high": 15,
            "rr_medium": 10,
            "rr_low": 5,
            "crt": 15,
            "crt_strong": 5,
            "tbs": 10
        }
    
    def calculate_score(
        self,
        structure: str,
        liquidity: Optional[str],
        rr: float,
        crt: Optional[Dict] = None,
        tbs: bool = False
    ) -> int:
        """Calculate AI confidence score for a trading signal.
        
        Args:
            structure: Market structure type (BOS_UP, BOS_DOWN, CHoCH, NEUTRAL)
            liquidity: Liquidity sweep type (BUY_SIDE, SELL_SIDE, None)
            rr: Risk-reward ratio
            crt: CRT displacement data
            tbs: Time-based structure confirmation
            
        Returns:
            AI confidence score from 0 to 100
        """
        score = 0
        
        # Structure confirmation (max 30 points)
        if structure in ["BOS_UP", "BOS_DOWN"]:
            score += self.weights["structure_bos"]
        elif structure == "CHoCH":
            score += self.weights["structure_choch"]
        
        # Liquidity sweep confirmation (25 points)
        if liquidity:
            score += self.weights["liquidity"]
        
        # Risk-Reward ratio (max 15 points)
        if rr >= 3:
            score += self.weights["rr_high"]
        elif rr >= 2:
            score += self.weights["rr_medium"]
        elif rr >= 1.5:
            score += self.weights["rr_low"]
        
        # CRT Displacement confirmation (max 20 points)
        if crt:
            score += self.weights["crt"]
            # Extra points for strong displacement
            if crt.get("multiplier", 0) >= 2:
                score += self.weights["crt_strong"]
        
        # Time-Based Structure confirmation (10 points)
        if tbs:
            score += self.weights["tbs"]
        
        return min(score, 100)  # Cap at 100
    
    def get_confidence_level(self, score: int) -> str:
        """Get confidence level description from score.
        
        Args:
            score: AI confidence score
            
        Returns:
            Confidence level string
        """
        if score >= 85:
            return "VERY_HIGH"
        elif score >= 70:
            return "HIGH"
        elif score >= 55:
            return "MEDIUM"
        elif score >= 40:
            return "LOW"
        else:
            return "VERY_LOW"
    
    def should_trade(self, score: int, threshold: int = 70) -> bool:
        """Determine if score meets trading threshold.
        
        Args:
            score: AI confidence score
            threshold: Minimum score to trade
            
        Returns:
            True if score meets threshold, False otherwise
        """
        return score >= threshold
