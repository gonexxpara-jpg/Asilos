"""Crypto Trade Router.

Routes crypto trades to appropriate exchange (Binance/Bybit)
based on user configuration.
"""
import logging
from typing import Dict, Optional
from .binance_executor import BinanceExecutor, execute_binance
from .bybit_executor import BybitExecutor, execute_bybit

logger = logging.getLogger(__name__)

# Major crypto pairs for SMC analysis
CRYPTO_PAIRS = [
    "BTCUSDT", "ETHUSDT", "BNBUSDT", "XRPUSDT", "ADAUSDT",
    "SOLUSDT", "DOGEUSDT", "DOTUSDT", "MATICUSDT", "LTCUSDT"
]


def crypto_router(signal: dict, exchange: str, api_key: str, api_secret: str,
                  mode: str = "spot", testnet: bool = True) -> dict:
    """Route crypto signal to appropriate exchange.
    
    Args:
        signal: Trade signal with symbol, direction, quantity
        exchange: "binance" or "bybit"
        api_key: Exchange API key
        api_secret: Exchange API secret
        mode: "spot" or "futures"/"perpetual"
        testnet: Use testnet for paper trading
        
    Returns:
        Execution result
    """
    exchange = exchange.lower()
    
    if exchange == "binance":
        binance_mode = "futures" if mode in ["futures", "perpetual"] else "spot"
        return execute_binance(signal, api_key, api_secret, binance_mode, testnet)
    
    elif exchange == "bybit":
        bybit_mode = "perpetual" if mode in ["futures", "perpetual"] else "spot"
        return execute_bybit(signal, api_key, api_secret, bybit_mode, testnet)
    
    else:
        return {"error": f"Unknown exchange: {exchange}"}


class CryptoTrader:
    """Unified crypto trading interface for Binance and Bybit."""
    
    def __init__(self, exchange: str, api_key: str, api_secret: str, testnet: bool = True):
        """Initialize crypto trader.
        
        Args:
            exchange: "binance" or "bybit"
            api_key: Exchange API key
            api_secret: Exchange API secret
            testnet: Use testnet for paper trading
        """
        self.exchange = exchange.lower()
        self.api_key = api_key
        self.api_secret = api_secret
        self.testnet = testnet
        
        if self.exchange == "binance":
            self.executor = BinanceExecutor(api_key, api_secret, testnet)
        elif self.exchange == "bybit":
            self.executor = BybitExecutor(api_key, api_secret, testnet)
        else:
            raise ValueError(f"Unknown exchange: {exchange}")
    
    def get_price(self, symbol: str) -> Optional[float]:
        """Get current price for symbol."""
        return self.executor.get_price(symbol)
    
    def get_balance(self, asset: str = "USDT") -> Dict:
        """Get balance for asset."""
        return self.executor.get_balance(asset)
    
    def spot_trade(self, symbol: str, direction: str, quantity: float) -> Dict:
        """Execute spot trade.
        
        Args:
            symbol: Trading pair (e.g., BTCUSDT)
            direction: BUY or SELL
            quantity: Amount to trade
            
        Returns:
            Trade result
        """
        signal = {
            "symbol": symbol,
            "direction": direction,
            "quantity": quantity
        }
        return self.executor.execute_signal(signal, "spot")
    
    def futures_trade(self, symbol: str, direction: str, quantity: float, 
                      leverage: int = 10) -> Dict:
        """Execute futures/perpetual trade.
        
        Args:
            symbol: Trading pair (e.g., BTCUSDT)
            direction: BUY or SELL
            quantity: Amount to trade
            leverage: Leverage multiplier
            
        Returns:
            Trade result
        """
        signal = {
            "symbol": symbol,
            "direction": direction,
            "quantity": quantity,
            "leverage": leverage
        }
        mode = "futures" if self.exchange == "binance" else "perpetual"
        return self.executor.execute_signal(signal, mode)
    
    def execute_smc_signal(self, signal: Dict, trade_type: str = "spot") -> Dict:
        """Execute SMC trading signal.
        
        Args:
            signal: SMC signal from scanner
            trade_type: "spot" or "futures"
            
        Returns:
            Execution result with signal info
        """
        symbol = signal.get("symbol", "BTCUSDT")
        direction = signal.get("direction", "BUY")
        quantity = signal.get("quantity", 0.001)
        leverage = signal.get("leverage", 10)
        
        if trade_type == "futures":
            result = self.futures_trade(symbol, direction, quantity, leverage)
        else:
            result = self.spot_trade(symbol, direction, quantity)
        
        return {
            "signal": signal,
            "exchange": self.exchange,
            "trade_type": trade_type,
            "result": result,
            "testnet": self.testnet
        }


# SMC Crypto Scanner for major pairs
class CryptoSMCScanner:
    """SMC Scanner for cryptocurrency pairs."""
    
    PAIRS = CRYPTO_PAIRS
    
    def __init__(self, exchange: str = "binance", api_key: str = None, 
                 api_secret: str = None, testnet: bool = True):
        """Initialize crypto SMC scanner.
        
        Args:
            exchange: "binance" or "bybit"
            api_key: Exchange API key (optional for price data)
            api_secret: Exchange API secret
            testnet: Use testnet
        """
        self.exchange = exchange
        if api_key and api_secret:
            self.trader = CryptoTrader(exchange, api_key, api_secret, testnet)
        else:
            self.trader = None
        
        if exchange == "binance":
            self.executor = BinanceExecutor(api_key, api_secret, testnet)
        else:
            self.executor = BybitExecutor(api_key, api_secret, testnet)
    
    def get_prices(self) -> Dict[str, float]:
        """Get prices for all major pairs.
        
        Returns:
            Dict of symbol -> price
        """
        prices = {}
        for pair in self.PAIRS:
            price = self.executor.get_price(pair)
            if price:
                prices[pair] = price
        return prices
    
    def scan_for_signals(self) -> list:
        """Scan major pairs for SMC signals.
        
        Returns:
            List of potential signals
        """
        signals = []
        prices = self.get_prices()
        
        for pair, price in prices.items():
            # Basic momentum check (placeholder - integrate with actual SMC logic)
            signal = {
                "symbol": pair,
                "price": price,
                "exchange": self.exchange,
                "type": "crypto"
            }
            signals.append(signal)
        
        return signals
