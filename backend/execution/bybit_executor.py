"""Bybit Exchange Executor.

Handles spot and futures (perpetual) trading on Bybit exchange.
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

# Bybit API endpoints
BYBIT_URL = "https://api.bybit.com"
BYBIT_TESTNET_URL = "https://api-testnet.bybit.com"


class BybitExecutor:
    """Execute trades on Bybit (Spot & Perpetuals)."""
    
    MAJOR_PAIRS = [
        "BTCUSDT", "ETHUSDT", "BNBUSDT", "XRPUSDT", "ADAUSDT",
        "SOLUSDT", "DOGEUSDT", "DOTUSDT", "MATICUSDT", "LTCUSDT"
    ]
    
    def __init__(self, api_key: str = None, api_secret: str = None, testnet: bool = False):
        """Initialize Bybit executor.
        
        Args:
            api_key: Bybit API key
            api_secret: Bybit API secret
            testnet: Use testnet (paper trading)
        """
        self.api_key = api_key
        self.api_secret = api_secret
        self.testnet = testnet
        self.base_url = BYBIT_TESTNET_URL if testnet else BYBIT_URL
    
    def _sign(self, params: dict, timestamp: int) -> str:
        """Create HMAC SHA256 signature for Bybit V5 API."""
        param_str = str(timestamp) + self.api_key + "5000" + self._params_to_string(params)
        signature = hmac.new(
            self.api_secret.encode(),
            param_str.encode(),
            hashlib.sha256
        ).hexdigest()
        return signature
    
    def _params_to_string(self, params: dict) -> str:
        """Convert params to query string."""
        if not params:
            return ""
        return "&".join([f"{k}={v}" for k, v in sorted(params.items())])
    
    def _headers(self, params: dict = None) -> dict:
        """Get request headers with signature."""
        timestamp = int(time.time() * 1000)
        return {
            "X-BAPI-API-KEY": self.api_key,
            "X-BAPI-TIMESTAMP": str(timestamp),
            "X-BAPI-RECV-WINDOW": "5000",
            "X-BAPI-SIGN": self._sign(params or {}, timestamp),
            "Content-Type": "application/json"
        }
    
    def get_price(self, symbol: str, category: str = "spot") -> Optional[float]:
        """Get current price for symbol.
        
        Args:
            symbol: Trading pair (e.g., BTCUSDT)
            category: "spot" or "linear" (perpetual)
            
        Returns:
            Current price or None
        """
        try:
            response = requests.get(
                f"{self.base_url}/v5/market/tickers",
                params={"category": category, "symbol": symbol}
            )
            if response.status_code == 200:
                data = response.json()
                if data.get("result", {}).get("list"):
                    return float(data["result"]["list"][0]["lastPrice"])
        except Exception as e:
            logger.error(f"Error getting price: {e}")
        return None
    
    def spot_order(self, symbol: str, side: str, quantity: float,
                   order_type: str = "Market") -> Dict:
        """Place spot order.
        
        Args:
            symbol: Trading pair (e.g., BTCUSDT)
            side: Buy or Sell
            quantity: Amount to trade
            order_type: Market or Limit
            
        Returns:
            Order result
        """
        if not self.api_key or not self.api_secret:
            return {"error": "API_KEYS_NOT_SET"}
        
        params = {
            "category": "spot",
            "symbol": symbol,
            "side": side.capitalize(),
            "orderType": order_type,
            "qty": str(quantity)
        }
        
        try:
            response = requests.post(
                f"{self.base_url}/v5/order/create",
                headers=self._headers(params),
                json=params
            )
            return response.json()
        except Exception as e:
            logger.error(f"Spot order error: {e}")
            return {"error": str(e)}
    
    def perpetual_order(self, symbol: str, side: str, quantity: float,
                        leverage: int = 10, order_type: str = "Market") -> Dict:
        """Place perpetual futures order.
        
        Args:
            symbol: Trading pair (e.g., BTCUSDT)
            side: Buy or Sell
            quantity: Amount to trade
            leverage: Leverage multiplier
            order_type: Market or Limit
            
        Returns:
            Order result
        """
        if not self.api_key or not self.api_secret:
            return {"error": "API_KEYS_NOT_SET"}
        
        # Set leverage first
        leverage_params = {
            "category": "linear",
            "symbol": symbol,
            "buyLeverage": str(leverage),
            "sellLeverage": str(leverage)
        }
        
        try:
            requests.post(
                f"{self.base_url}/v5/position/set-leverage",
                headers=self._headers(leverage_params),
                json=leverage_params
            )
        except Exception as e:
            logger.warning(f"Leverage set warning: {e}")
        
        # Place order
        params = {
            "category": "linear",
            "symbol": symbol,
            "side": side.capitalize(),
            "orderType": order_type,
            "qty": str(quantity)
        }
        
        try:
            response = requests.post(
                f"{self.base_url}/v5/order/create",
                headers=self._headers(params),
                json=params
            )
            return response.json()
        except Exception as e:
            logger.error(f"Perpetual order error: {e}")
            return {"error": str(e)}
    
    def get_balance(self, coin: str = "USDT", account_type: str = "UNIFIED") -> Dict:
        """Get account balance.
        
        Args:
            coin: Coin to check (default USDT)
            account_type: UNIFIED or SPOT
            
        Returns:
            Balance info
        """
        if not self.api_key or not self.api_secret:
            return {"error": "API_KEYS_NOT_SET"}
        
        params = {"accountType": account_type, "coin": coin}
        
        try:
            response = requests.get(
                f"{self.base_url}/v5/account/wallet-balance",
                headers=self._headers(params),
                params=params
            )
            data = response.json()
            if data.get("result", {}).get("list"):
                for account in data["result"]["list"]:
                    for c in account.get("coin", []):
                        if c["coin"] == coin:
                            return {
                                "coin": coin,
                                "available": float(c.get("availableToWithdraw", 0)),
                                "total": float(c.get("walletBalance", 0))
                            }
        except Exception as e:
            logger.error(f"Balance error: {e}")
        return {"error": "Coin not found"}
    
    def execute_signal(self, signal: Dict, mode: str = "spot") -> Dict:
        """Execute trading signal.
        
        Args:
            signal: Trade signal with symbol, direction, quantity
            mode: "spot" or "perpetual"
            
        Returns:
            Execution result
        """
        symbol = signal.get("symbol", "BTCUSDT")
        direction = signal.get("direction", "BUY")
        quantity = signal.get("quantity", 0.001)
        leverage = signal.get("leverage", 10)
        
        if mode == "perpetual":
            return self.perpetual_order(symbol, direction, quantity, leverage)
        else:
            return self.spot_order(symbol, direction, quantity)


# Simple function for quick execution
def execute_bybit(signal: dict, api_key: str, api_secret: str,
                  mode: str = "spot", testnet: bool = True) -> dict:
    """Quick Bybit trade execution.
    
    Args:
        signal: Trade signal
        api_key: Bybit API key
        api_secret: Bybit API secret
        mode: "spot" or "perpetual"
        testnet: Use testnet for paper trading
        
    Returns:
        Execution result
    """
    executor = BybitExecutor(api_key, api_secret, testnet)
    return executor.execute_signal(signal, mode)
