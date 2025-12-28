"""Crypto Auto-Trading Engine with SMC Integration.

Implements automatic trading for crypto pairs using:
- Full SMC analysis (BOS, Order Blocks, FVG, Liquidity)
- CRT displacement detection
- TBS confirmation
- Strict money management
- Auto-execution on signal approval
"""
import logging
import asyncio
from typing import Dict, List, Optional
from datetime import datetime, timezone
import uuid
import random

from core.smc_engine import SMCEngine, SMCScanner
from core.crt_engine import CRTEngine
from core.tbs_engine import TBSEngine
from core.ai_engine import AIEngine
from core.risk_engine import RiskEngine

logger = logging.getLogger(__name__)


# Extended crypto pairs - all major pairs
ALL_CRYPTO_PAIRS = [
    # Top 20 by market cap
    "BTCUSDT", "ETHUSDT", "BNBUSDT", "XRPUSDT", "ADAUSDT",
    "SOLUSDT", "DOGEUSDT", "DOTUSDT", "MATICUSDT", "LTCUSDT",
    "SHIBUSDT", "TRXUSDT", "AVAXUSDT", "LINKUSDT", "ATOMUSDT",
    "XLMUSDT", "XMRUSDT", "ETCUSDT", "BCHUSDT", "APTUSDT",
    # DeFi tokens
    "UNIUSDT", "AAVEUSDT", "MKRUSDT", "COMPUSDT", "SUSHIUSDT",
    # Layer 2
    "ARBUSDT", "OPUSDT",
    # Meme coins
    "PEPEUSDT", "FLOKIUSDT", "BONKUSDT"
]


class CryptoRiskManager:
    """Strict money management for crypto trading."""
    
    def __init__(
        self,
        max_risk_per_trade: float = 1.0,  # 1% max risk per trade
        max_positions: int = 5,  # Max concurrent positions
        max_daily_loss: float = 3.0,  # 3% max daily drawdown
        max_total_exposure: float = 20.0,  # 20% max total exposure
        min_rr_ratio: float = 2.0  # Minimum risk-reward ratio
    ):
        self.max_risk_per_trade = max_risk_per_trade
        self.max_positions = max_positions
        self.max_daily_loss = max_daily_loss
        self.max_total_exposure = max_total_exposure
        self.min_rr_ratio = min_rr_ratio
        self.daily_pnl = 0.0
        self.start_of_day_balance = 0.0
        
    def calculate_position_size(
        self,
        balance: float,
        entry_price: float,
        stop_loss: float,
        leverage: int = 1
    ) -> float:
        """Calculate position size based on risk parameters.
        
        Args:
            balance: Account balance in USDT
            entry_price: Entry price
            stop_loss: Stop loss price
            leverage: Leverage multiplier
            
        Returns:
            Position size in base currency
        """
        risk_amount = balance * (self.max_risk_per_trade / 100)
        sl_distance = abs(entry_price - stop_loss)
        
        if sl_distance == 0:
            return 0.0
        
        # Position size = Risk Amount / SL Distance
        position_value = (risk_amount / sl_distance) * entry_price
        position_size = position_value / entry_price
        
        # Apply leverage
        position_size = position_size * leverage
        
        # Round to reasonable precision
        return round(position_size, 6)
    
    def can_open_trade(
        self,
        balance: float,
        current_positions: int,
        current_exposure: float,
        signal: Dict
    ) -> Dict:
        """Check if a new trade can be opened.
        
        Args:
            balance: Account balance
            current_positions: Number of open positions
            current_exposure: Current total exposure in USDT
            signal: Signal to evaluate
            
        Returns:
            Dict with allowed status and reason
        """
        # Check max positions
        if current_positions >= self.max_positions:
            return {
                "allowed": False,
                "reason": f"Max positions reached ({self.max_positions})"
            }
        
        # Check daily loss limit
        if balance > 0 and self.start_of_day_balance > 0:
            daily_drawdown = (self.start_of_day_balance - balance) / self.start_of_day_balance * 100
            if daily_drawdown >= self.max_daily_loss:
                return {
                    "allowed": False,
                    "reason": f"Daily loss limit reached ({self.max_daily_loss}%)"
                }
        
        # Check total exposure
        if balance > 0:
            exposure_percent = (current_exposure / balance) * 100
            if exposure_percent >= self.max_total_exposure:
                return {
                    "allowed": False,
                    "reason": f"Max exposure reached ({self.max_total_exposure}%)"
                }
        
        # Check R:R ratio
        rr = signal.get("risk_reward", 0)
        if rr < self.min_rr_ratio:
            return {
                "allowed": False,
                "reason": f"R:R ratio too low ({rr} < {self.min_rr_ratio})"
            }
        
        return {"allowed": True, "reason": None}
    
    def update_daily_pnl(self, pnl: float):
        """Update daily PnL tracker."""
        self.daily_pnl += pnl
    
    def reset_daily(self, balance: float):
        """Reset daily tracking."""
        self.daily_pnl = 0.0
        self.start_of_day_balance = balance


class CryptoSMCAnalyzer:
    """SMC Analysis engine for cryptocurrency."""
    
    def __init__(self, ai_threshold: int = 70):
        self.smc = SMCEngine()
        self.crt = CRTEngine()
        self.tbs = TBSEngine()
        self.ai = AIEngine()
        self.risk = RiskEngine()
        self.ai_threshold = ai_threshold
    
    def analyze_pair(self, symbol: str, candles: List[dict], current_price: float) -> Dict:
        """Perform full SMC analysis on a crypto pair.
        
        Args:
            symbol: Trading pair (e.g., BTCUSDT)
            candles: OHLCV candle data
            current_price: Current market price
            
        Returns:
            Complete analysis with signal if valid
        """
        if len(candles) < 20:
            return {"symbol": symbol, "valid": False, "reason": "Insufficient data"}
        
        # SMC Analysis
        smc_result = self.smc.analyze(candles)
        structure = smc_result["structure"]
        liquidity = smc_result["liquidity"]
        order_block = smc_result["order_block"]
        fvg = smc_result["fvg"]
        
        # CRT Displacement
        crt = self.crt.detect_displacement(candles)
        
        # TBS Confirmation
        tbs = self.tbs.confirm_structure(candles)
        
        # Determine direction
        direction = self._determine_direction(structure, liquidity)
        if not direction:
            return {
                "symbol": symbol,
                "valid": False,
                "reason": "No clear direction",
                "analysis": smc_result
            }
        
        # Calculate entry, SL, TP
        entry = current_price
        atr = self._calculate_atr(candles)
        
        if direction == "BUY":
            stop_loss = entry - (atr * 1.5)
            take_profit = entry + (atr * 3)
        else:
            stop_loss = entry + (atr * 1.5)
            take_profit = entry - (atr * 3)
        
        # Risk-Reward
        risk_reward = self.risk.calculate_risk_reward(entry, stop_loss, take_profit)
        
        # AI Score
        ai_score = self.ai.calculate_score(structure, liquidity, risk_reward, crt, tbs)
        
        # Build confirmation string
        confirmations = []
        if structure and "BOS" in structure:
            confirmations.append("BOS")
        if crt:
            confirmations.append("CRT")
        if tbs:
            confirmations.append("TBS")
        if liquidity:
            confirmations.append("LIQ")
        if order_block:
            confirmations.append("OB")
        if fvg:
            confirmations.append("FVG")
        
        confirmation_str = "+".join(confirmations) if confirmations else "SMC"
        
        return {
            "symbol": symbol,
            "valid": ai_score >= self.ai_threshold,
            "direction": direction,
            "entry": round(entry, 8),
            "stop_loss": round(stop_loss, 8),
            "take_profit": round(take_profit, 8),
            "risk_reward": round(risk_reward, 2),
            "ai_score": ai_score,
            "structure": structure,
            "liquidity": liquidity,
            "order_block": order_block,
            "fvg": fvg,
            "crt": crt,
            "tbs": tbs,
            "confirmation": confirmation_str,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    
    def _determine_direction(self, structure: str, liquidity: Optional[str]) -> Optional[str]:
        """Determine trade direction from SMC analysis."""
        if liquidity == "SELL_SIDE":
            return "BUY"
        elif liquidity == "BUY_SIDE":
            return "SELL"
        elif structure == "BOS_UP":
            return "BUY"
        elif structure == "BOS_DOWN":
            return "SELL"
        return None
    
    def _calculate_atr(self, candles: List[dict], period: int = 14) -> float:
        """Calculate Average True Range."""
        if len(candles) < period + 1:
            return abs(candles[-1]["high"] - candles[-1]["low"])
        
        tr_sum = 0
        for i in range(-period, 0):
            high = candles[i]["high"]
            low = candles[i]["low"]
            prev_close = candles[i-1]["close"]
            tr = max(high - low, abs(high - prev_close), abs(low - prev_close))
            tr_sum += tr
        
        return tr_sum / period


class CryptoAutoTrader:
    """Auto-trading engine for crypto with full SMC integration."""
    
    def __init__(
        self,
        db,
        ai_threshold: int = 70,
        scan_interval: int = 60,  # seconds
        risk_per_trade: float = 1.0,
        max_positions: int = 5
    ):
        self.db = db
        self.analyzer = CryptoSMCAnalyzer(ai_threshold)
        self.risk_manager = CryptoRiskManager(
            max_risk_per_trade=risk_per_trade,
            max_positions=max_positions
        )
        self.scan_interval = scan_interval
        self.ai_threshold = ai_threshold
        self.active = False
        self.user_id = None
        self.exchange = "binance"
        self.trade_type = "spot"
        self.leverage = 10
        self.pairs = ALL_CRYPTO_PAIRS
        self.signals = []
        self.last_scan = None
        self.trades_executed = 0
        self.running_task = None
        
    def get_status(self) -> Dict:
        """Get current auto-trader status."""
        return {
            "active": self.active,
            "user_id": self.user_id,
            "exchange": self.exchange,
            "trade_type": self.trade_type,
            "leverage": self.leverage,
            "ai_threshold": self.ai_threshold,
            "scan_interval": self.scan_interval,
            "pairs_count": len(self.pairs),
            "signals_count": len(self.signals),
            "trades_executed": self.trades_executed,
            "last_scan": self.last_scan.isoformat() if self.last_scan else None,
            "risk_settings": {
                "max_risk_per_trade": self.risk_manager.max_risk_per_trade,
                "max_positions": self.risk_manager.max_positions,
                "max_daily_loss": self.risk_manager.max_daily_loss,
                "min_rr_ratio": self.risk_manager.min_rr_ratio
            }
        }
    
    async def start(
        self,
        user_id: str,
        exchange: str = "binance",
        trade_type: str = "spot",
        leverage: int = 10,
        pairs: List[str] = None
    ):
        """Start the auto-trader."""
        self.user_id = user_id
        self.exchange = exchange
        self.trade_type = trade_type
        self.leverage = leverage
        if pairs:
            self.pairs = pairs
        self.active = True
        logger.info(f"Crypto Auto-Trader started for user {user_id}")
        
    async def stop(self):
        """Stop the auto-trader."""
        self.active = False
        logger.info("Crypto Auto-Trader stopped")
        
    async def scan_markets(self) -> List[Dict]:
        """Scan all pairs for SMC signals."""
        signals = []
        self.last_scan = datetime.now(timezone.utc)
        
        for symbol in self.pairs:
            try:
                # Generate mock candles for analysis (in production, fetch from exchange)
                candles = self._generate_mock_candles(symbol)
                current_price = candles[-1]["close"]
                
                # Analyze with SMC
                analysis = self.analyzer.analyze_pair(symbol, candles, current_price)
                
                if analysis.get("valid"):
                    signal = {
                        "id": str(uuid.uuid4()),
                        **analysis,
                        "type": "crypto",
                        "exchange": self.exchange
                    }
                    signals.append(signal)
                    
            except Exception as e:
                logger.error(f"Error analyzing {symbol}: {e}")
                continue
        
        self.signals = signals
        return signals
    
    async def execute_signal(self, signal: Dict, user_balance: float) -> Dict:
        """Execute a trading signal.
        
        Args:
            signal: Signal to execute
            user_balance: User's available balance
            
        Returns:
            Execution result
        """
        # Get current positions count
        positions = await self.db.crypto_trades.count_documents({
            "user_id": self.user_id,
            "status": "open"
        })
        
        # Get current exposure
        exposure = 0.0
        open_trades = await self.db.crypto_trades.find({
            "user_id": self.user_id,
            "status": "open"
        }).to_list(100)
        for trade in open_trades:
            exposure += trade.get("value", 0)
        
        # Check if trade is allowed
        risk_check = self.risk_manager.can_open_trade(
            user_balance, positions, exposure, signal
        )
        
        if not risk_check["allowed"]:
            return {
                "success": False,
                "reason": risk_check["reason"],
                "signal": signal
            }
        
        # Calculate position size
        position_size = self.risk_manager.calculate_position_size(
            user_balance,
            signal["entry"],
            signal["stop_loss"],
            self.leverage if self.trade_type == "futures" else 1
        )
        
        # Create trade record
        trade = {
            "id": str(uuid.uuid4()),
            "user_id": self.user_id,
            "signal_id": signal["id"],
            "symbol": signal["symbol"],
            "direction": signal["direction"],
            "entry_price": signal["entry"],
            "stop_loss": signal["stop_loss"],
            "take_profit": signal["take_profit"],
            "quantity": position_size,
            "value": position_size * signal["entry"],
            "leverage": self.leverage if self.trade_type == "futures" else 1,
            "trade_type": self.trade_type,
            "exchange": self.exchange,
            "ai_score": signal["ai_score"],
            "confirmation": signal.get("confirmation", "SMC"),
            "risk_reward": signal["risk_reward"],
            "status": "open",
            "pnl": 0.0,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "auto_trade": True
        }
        
        # Save to database
        await self.db.crypto_trades.insert_one(trade)
        self.trades_executed += 1
        
        return {
            "success": True,
            "trade": {k: v for k, v in trade.items() if k != "_id"},
            "signal": signal
        }
    
    def _generate_mock_candles(self, symbol: str, count: int = 100) -> List[dict]:
        """Generate mock candle data for analysis.
        
        In production, this would fetch real data from the exchange API.
        """
        base_prices = {
            "BTCUSDT": 42000,
            "ETHUSDT": 2200,
            "BNBUSDT": 310,
            "XRPUSDT": 0.62,
            "ADAUSDT": 0.58,
            "SOLUSDT": 98,
            "DOGEUSDT": 0.09,
            "DOTUSDT": 7.5,
            "MATICUSDT": 0.85,
            "LTCUSDT": 72,
        }
        
        base = base_prices.get(symbol, 100)
        candles = []
        price = base
        
        for i in range(count):
            volatility = base * 0.02  # 2% volatility
            change = random.uniform(-volatility, volatility)
            
            open_price = price
            close_price = price + change
            high_price = max(open_price, close_price) + abs(random.uniform(0, volatility * 0.5))
            low_price = min(open_price, close_price) - abs(random.uniform(0, volatility * 0.5))
            
            candles.append({
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "open": open_price,
                "high": high_price,
                "low": low_price,
                "close": close_price,
                "volume": random.uniform(100, 10000)
            })
            
            price = close_price
        
        return candles


# Global instance
crypto_auto_trader = None

def get_crypto_auto_trader(db) -> CryptoAutoTrader:
    """Get or create the crypto auto-trader instance."""
    global crypto_auto_trader
    if crypto_auto_trader is None:
        crypto_auto_trader = CryptoAutoTrader(db)
    return crypto_auto_trader
