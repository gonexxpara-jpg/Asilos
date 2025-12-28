"""Binance Exchange Executor.

Handles spot and futures trading on Binance exchange.
"""
import os
import logging
import hmac
import hashlib
import time
from typing import Dict, Optional
import requests
from datetime import datetime, timezone

logger = logging.getLogger(__name__)

# Binance API endpoints
BINANCE_SPOT_URL = "https://api.binance.com"
BINANCE_FUTURES_URL = "https://fapi.binance.com"


class BinanceExecutor:
    """Execute trades on Binance (Spot & Futures)."""
    
    MAJOR_PAIRS = [
        "BTCUSDT", "ETHUSDT", "BNBUSDT", "XRPUSDT", "ADAUSDT",
        "SOLUSDT", "DOGEUSDT", "DOTUSDT", "MATICUSDT", "LTCUSDT"
    ]
    
    def __init__(self, api_key: str = None, api_secret: str = None, testnet: bool = False):
        """Initialize Binance executor.
        
        Args:
            api_key: Binance API key
            api_secret: Binance API secret
            testnet: Use testnet (paper trading)
        """
        self.api_key = api_key
        self.api_secret = api_secret
        self.testnet = testnet
        
        if testnet:
            self.spot_url = "https://testnet.binance.vision"
            self.futures_url = "https://testnet.binancefuture.com"
        else:
            self.spot_url = BINANCE_SPOT_URL
            self.futures_url = BINANCE_FUTURES_URL
    
    def _sign(self, params: dict) -> str:
        """Create HMAC SHA256 signature."""
        query_string = "&".join([f"{k}={v}" for k, v in params.items()])
        signature = hmac.new(
            self.api_secret.encode(),
            query_string.encode(),
            hashlib.sha256
        ).hexdigest()
        return signature
    
    def _headers(self) -> dict:
        """Get request headers."""
        return {"X-MBX-APIKEY": self.api_key}
    
    def get_price(self, symbol: str) -> Optional[float]:
        """Get current price for symbol.
        
        Args:
            symbol: Trading pair (e.g., BTCUSDT)
            
        Returns:
            Current price or None
        """
        try:
            response = requests.get(
                f"{self.spot_url}/api/v3/ticker/price",
                params={"symbol": symbol}
            )
            if response.status_code == 200:
                return float(response.json()["price"])
        except Exception as e:
            logger.error(f"Error getting price: {e}")
        return None
    
    def spot_order(self, symbol: str, side: str, quantity: float, 
                   order_type: str = "MARKET") -> Dict:
        """Place spot order.
        
        Args:
            symbol: Trading pair (e.g., BTCUSDT)
            side: BUY or SELL
            quantity: Amount to trade
            order_type: MARKET or LIMIT
            
        Returns:
            Order result
        """
        if not self.api_key or not self.api_secret:
            return {"error": "API_KEYS_NOT_SET"}
        
        params = {
            "symbol": symbol,
            "side": side.upper(),
            "type": order_type,
            "quantity": quantity,
            "timestamp": int(time.time() * 1000)
        }
        params["signature"] = self._sign(params)
        
        try:
            response = requests.post(
                f"{self.spot_url}/api/v3/order",
                headers=self._headers(),
                params=params
            )
            return response.json()
        except Exception as e:
            logger.error(f"Spot order error: {e}")
            return {"error": str(e)}
    
    def futures_order(self, symbol: str, side: str, quantity: float,
                      leverage: int = 10, order_type: str = "MARKET") -> Dict:
        """Place futures order.
        
        Args:
            symbol: Trading pair (e.g., BTCUSDT)
            side: BUY or SELL
            quantity: Amount to trade
            leverage: Leverage multiplier
            order_type: MARKET or LIMIT
            
        Returns:
            Order result
        """
        if not self.api_key or not self.api_secret:
            return {"error": "API_KEYS_NOT_SET"}
        
        # Set leverage first
        leverage_params = {
            "symbol": symbol,
            "leverage": leverage,
            "timestamp": int(time.time() * 1000)
        }
        leverage_params["signature"] = self._sign(leverage_params)
        
        try:
            requests.post(
                f"{self.futures_url}/fapi/v1/leverage",
                headers=self._headers(),
                params=leverage_params
            )
        except Exception as e:
            logger.warning(f"Leverage set warning: {e}")
        
        # Place order
        params = {
            "symbol": symbol,
            "side": side.upper(),
            "type": order_type,
            "quantity": quantity,
            "timestamp": int(time.time() * 1000)
        }
        params["signature"] = self._sign(params)
        
        try:
            response = requests.post(
                f"{self.futures_url}/fapi/v1/order",
                headers=self._headers(),
                params=params
            )
            return response.json()
        except Exception as e:
            logger.error(f"Futures order error: {e}")
            return {"error": str(e)}
    
    def get_balance(self, asset: str = "USDT") -> Dict:
        """Get account balance.
        
        Args:
            asset: Asset to check (default USDT)
            
        Returns:
            Balance info
        """
        if not self.api_key or not self.api_secret:
            return {"error": "API_KEYS_NOT_SET"}
        
        params = {"timestamp": int(time.time() * 1000)}
        params["signature"] = self._sign(params)
        
        try:
            response = requests.get(
                f"{self.spot_url}/api/v3/account",
                headers=self._headers(),
                params=params
            )
            data = response.json()
            for balance in data.get("balances", []):
                if balance["asset"] == asset:
                    return {
                        "asset": asset,
                        "free": float(balance["free"]),
                        "locked": float(balance["locked"])
                    }
        except Exception as e:
            logger.error(f"Balance error: {e}")
        return {"error": "Asset not found"}
    
    def execute_signal(self, signal: Dict, mode: str = "spot") -> Dict:
        """Execute trading signal.
        
        Args:
            signal: Trade signal with symbol, direction, quantity
            mode: "spot" or "futures"
            
        Returns:
            Execution result
        """
        symbol = signal.get("symbol", "BTCUSDT")
        direction = signal.get("direction", "BUY")
        quantity = signal.get("quantity", 0.001)
        leverage = signal.get("leverage", 10)
        
        if mode == "futures":
            return self.futures_order(symbol, direction, quantity, leverage)
        else:
            return self.spot_order(symbol, direction, quantity)


# Simple function for quick execution
def execute_binance(signal: dict, api_key: str, api_secret: str, 
                    mode: str = "spot", testnet: bool = True) -> dict:
    """Quick Binance trade execution.
    
    Args:
        signal: Trade signal
        api_key: Binance API key
        api_secret: Binance API secret
        mode: "spot" or "futures"
        testnet: Use testnet for paper trading
        
    Returns:
        Execution result
    """
    executor = BinanceExecutor(api_key, api_secret, testnet)
    return executor.execute_signal(signal, mode)
