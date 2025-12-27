"""Trade Decision Engine.

Orchestrates the entire trading decision process by combining
all analysis engines to generate trading signals.
"""
from typing import Dict, List, Optional
from .smc_engine import SMCEngine
from .crt_engine import CRTEngine
from .tbs_engine import TBSEngine
from .ai_engine import AIEngine
from .risk_engine import RiskEngine
from .killzone import KillZone
from .validators import Validators


class DecisionEngine:
    """Main trading decision engine."""
    
    def __init__(
        self,
        ai_threshold: int = 70,
        max_drawdown: float = 3.0,
        risk_percent: float = 1.0
    ):
        """Initialize Decision Engine with all sub-engines.
        
        Args:
            ai_threshold: Minimum AI score for trade execution
            max_drawdown: Maximum drawdown percentage
            risk_percent: Risk per trade as percentage
        """
        self.smc = SMCEngine()
        self.crt = CRTEngine()
        self.tbs = TBSEngine()
        self.ai = AIEngine()
        self.risk = RiskEngine(max_drawdown=max_drawdown)
        self.killzone = KillZone()
        self.validators = Validators()
        
        self.ai_threshold = ai_threshold
        self.risk_percent = risk_percent
    
    def approve(self, signal: Dict) -> bool:
        """Approve a trading signal based on all confirmation rules.
        
        All rules must pass for signal approval:
        - SMC confirmation (structure, liquidity, OB, FVG)
        - CRT displacement detected
        - TBS time confirmation
        - AI score >= 80
        - Risk:Reward >= 3
        - Spread <= 3 pips
        - Within kill zone
        
        Args:
            signal: Signal dict with all analysis data
            
        Returns:
            True if all rules pass, False otherwise
        """
        rules = [
            signal.get("smc"),
            signal.get("crt"),
            signal.get("tbs"),
            signal.get("ai_score", 0) >= 80,
            signal.get("rr", 0) >= 3,
            signal.get("spread", 999) <= 3,
            signal.get("killzone")
        ]
        return all(rules)
    
    def analyze(self, candles: List[dict], hour: int) -> Dict:
        """Perform complete market analysis.
        
        Args:
            candles: List of OHLCV candle data
            hour: Current hour in UTC
            
        Returns:
            Complete analysis results
        """
        # SMC Analysis
        smc_analysis = self.smc.analyze(candles)
        
        # CRT Displacement
        crt = self.crt.detect_displacement(candles)
        
        # TBS Confirmation
        tbs = self.tbs.confirm_structure(candles)
        
        # Kill Zone check
        kz_info = self.killzone.get_current_zone(hour)
        
        return {
            "smc": smc_analysis,
            "crt": crt,
            "tbs": tbs,
            "killzone": kz_info
        }
    
    def generate_signal(
        self,
        candles: List[dict],
        account: Dict,
        symbol: str,
        hour: int
    ) -> Optional[Dict]:
        """Generate a trading signal with all confirmations.
        
        Flow: SMC Scanner → CRT → TBS → AI Filter → Signal
        
        Args:
            candles: List of OHLCV candle data
            account: Account info dict with balance
            symbol: Trading symbol
            hour: Current hour in UTC
            
        Returns:
            Trade signal dict or blocking reason
        """
        # ENTRY BLOCKERS
        
        # 1. Kill Zone check
        if not self.killzone.is_kill_zone(hour):
            return {"blocked": True, "reason": "Outside kill zone", "hour": hour}
        
        # 2. Drawdown Guard
        start_balance = account.get("start_balance", account.get("balance", 10000))
        current_balance = account.get("balance", 10000)
        dd_check = self.risk.check_drawdown(start_balance, current_balance)
        if not dd_check["allowed"]:
            return {"blocked": True, "reason": "Max drawdown reached"}
        
        # ANALYSIS
        analysis = self.analyze(candles, hour)
        smc = analysis["smc"]
        crt = analysis["crt"]
        tbs = analysis["tbs"]
        
        structure = smc["structure"]
        liquidity = smc["liquidity"]
        ob = smc["order_block"]
        fvg = smc["fvg"]
        
        # Determine direction
        if liquidity == "SELL_SIDE":
            direction = "BUY"
        elif liquidity == "BUY_SIDE":
            direction = "SELL"
        elif structure == "BOS_UP":
            direction = "BUY"
        elif structure == "BOS_DOWN":
            direction = "SELL"
        else:
            return {"blocked": True, "reason": "No clear direction"}
        
        # Calculate entry/exit
        last_candle = candles[-1]
        entry = last_candle["close"]
        
        if direction == "BUY":
            stop_loss = last_candle["low"] - (last_candle["high"] - last_candle["low"]) * 0.5
            take_profit = entry + (entry - stop_loss) * 3
        else:
            stop_loss = last_candle["high"] + (last_candle["high"] - last_candle["low"]) * 0.5
            take_profit = entry - (stop_loss - entry) * 3
        
        # Calculate R:R
        rr = self.risk.calculate_risk_reward(entry, stop_loss, take_profit)
        
        # AI confirmation
        ai_score = self.ai.calculate_score(structure, liquidity, rr, crt, tbs)
        
        # Check threshold
        if ai_score < self.ai_threshold:
            return {"blocked": True, "reason": f"AI score too low: {ai_score}"}
        
        # Build confirmation string
        confirmations = []
        if crt:
            confirmations.append("CRT")
        if tbs:
            confirmations.append("TBS")
        if liquidity:
            confirmations.append("LIQ")
        if ob:
            confirmations.append("OB")
        if fvg:
            confirmations.append("FVG")
        
        confirmation_str = "+".join(confirmations) if confirmations else "SMC"
        
        # Calculate position size
        stop_pips = abs(entry - stop_loss) * 10000  # Approximate pips
        lot_size = self.risk.calculate_position_size(
            current_balance,
            self.risk_percent,
            stop_pips
        )
        
        return {
            "symbol": symbol,
            "direction": direction,
            "structure": structure,
            "liquidity": liquidity,
            "order_block": ob,
            "fvg": fvg,
            "crt": crt,
            "tbs": tbs,
            "entry": entry,
            "stop_loss": stop_loss,
            "take_profit": take_profit,
            "rr": rr,
            "ai_score": ai_score,
            "confirmation": confirmation_str,
            "lot_size": lot_size
        }
