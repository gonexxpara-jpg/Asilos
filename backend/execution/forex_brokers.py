"""
FXOpen and IC Markets Broker Integration Module
Provides execution capabilities for forex and CFD trading
"""

import httpx
import hmac
import hashlib
import time
import json
from typing import Optional, Dict, Any, List
from datetime import datetime, timezone
import logging

logger = logging.getLogger(__name__)

# ============ FXOPEN API INTEGRATION ============

class FXOpenExecutor:
    """FXOpen REST API executor for forex trading"""
    
    BASE_URL = "https://ttlivewebapi.fxopen.net:8443/api/v2"
    DEMO_URL = "https://ttdemowebapi.fxopen.net:8443/api/v2"
    
    def __init__(self, account_id: str, api_key: str, api_secret: str, testnet: bool = True):
        self.account_id = account_id
        self.api_key = api_key
        self.api_secret = api_secret
        self.base_url = self.DEMO_URL if testnet else self.BASE_URL
        self.testnet = testnet
    
    def _generate_signature(self, timestamp: str, method: str, path: str, body: str = "") -> str:
        """Generate HMAC-SHA256 signature for FXOpen API"""
        message = f"{timestamp}{method}{path}{body}"
        signature = hmac.new(
            self.api_secret.encode('utf-8'),
            message.encode('utf-8'),
            hashlib.sha256
        ).hexdigest()
        return signature
    
    def _get_headers(self, method: str, path: str, body: str = "") -> Dict[str, str]:
        """Get request headers with authentication"""
        timestamp = str(int(time.time() * 1000))
        signature = self._generate_signature(timestamp, method, path, body)
        
        return {
            "Content-Type": "application/json",
            "X-API-Key": self.api_key,
            "X-Timestamp": timestamp,
            "X-Signature": signature
        }
    
    async def get_account_info(self) -> Dict[str, Any]:
        """Get account balance and info"""
        path = f"/accounts/{self.account_id}"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}{path}",
                    headers=self._get_headers("GET", path),
                    timeout=30.0
                )
                response.raise_for_status()
                return response.json()
        except Exception as e:
            logger.error(f"FXOpen get_account_info error: {e}")
            return {"error": str(e), "success": False}
    
    async def get_positions(self) -> List[Dict[str, Any]]:
        """Get open positions"""
        path = f"/accounts/{self.account_id}/positions"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}{path}",
                    headers=self._get_headers("GET", path),
                    timeout=30.0
                )
                response.raise_for_status()
                return response.json().get("positions", [])
        except Exception as e:
            logger.error(f"FXOpen get_positions error: {e}")
            return []
    
    async def place_order(
        self,
        symbol: str,
        side: str,  # "buy" or "sell"
        quantity: float,
        order_type: str = "market",  # market, limit, stop
        price: Optional[float] = None,
        stop_loss: Optional[float] = None,
        take_profit: Optional[float] = None
    ) -> Dict[str, Any]:
        """Place a trade order"""
        path = f"/accounts/{self.account_id}/orders"
        
        order_data = {
            "symbol": symbol,
            "side": side.lower(),
            "type": order_type,
            "quantity": quantity
        }
        
        if price and order_type != "market":
            order_data["price"] = price
        if stop_loss:
            order_data["stopLoss"] = stop_loss
        if take_profit:
            order_data["takeProfit"] = take_profit
        
        body = json.dumps(order_data)
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"{self.base_url}{path}",
                    headers=self._get_headers("POST", path, body),
                    content=body,
                    timeout=30.0
                )
                response.raise_for_status()
                return {"success": True, **response.json()}
        except Exception as e:
            logger.error(f"FXOpen place_order error: {e}")
            return {"success": False, "error": str(e)}
    
    async def get_quote(self, symbol: str) -> Dict[str, Any]:
        """Get real-time quote for a symbol"""
        path = f"/quotes/{symbol}"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}{path}",
                    headers=self._get_headers("GET", path),
                    timeout=10.0
                )
                response.raise_for_status()
                data = response.json()
                return {
                    "bid": data.get("bid"),
                    "ask": data.get("ask"),
                    "timestamp": data.get("timestamp")
                }
        except Exception as e:
            logger.warning(f"FXOpen get_quote error for {symbol}: {e}")
            return {}
    
    async def get_candles(self, symbol: str, timeframe: str = "H1", count: int = 100) -> List[Dict]:
        """Get historical candle data"""
        path = f"/quotes/{symbol}/history"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}{path}",
                    headers=self._get_headers("GET", path),
                    params={"period": timeframe, "count": count},
                    timeout=30.0
                )
                response.raise_for_status()
                data = response.json()
                bars = data.get("bars", [])
                return [
                    {
                        "open": bar.get("open"),
                        "high": bar.get("high"),
                        "low": bar.get("low"),
                        "close": bar.get("close"),
                        "volume": bar.get("volume", 0)
                    }
                    for bar in bars
                ]
        except Exception as e:
            logger.warning(f"FXOpen get_candles error for {symbol}: {e}")
            return []
    
    async def close_position(self, position_id: str) -> Dict[str, Any]:
        """Close an open position"""
        path = f"/accounts/{self.account_id}/positions/{position_id}"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.delete(
                    f"{self.base_url}{path}",
                    headers=self._get_headers("DELETE", path),
                    timeout=30.0
                )
                response.raise_for_status()
                return {"success": True, **response.json()}
        except Exception as e:
            logger.error(f"FXOpen close_position error: {e}")
            return {"success": False, "error": str(e)}
    
    async def get_symbols(self) -> List[str]:
        """Get available trading symbols from FXOpen"""
        path = "/symbols"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}{path}",
                    headers=self._get_headers("GET", path),
                    timeout=30.0
                )
                response.raise_for_status()
                symbols = [s["symbol"] for s in response.json().get("symbols", [])]
                logger.info(f"FXOpen: Fetched {len(symbols)} symbols")
                return symbols
        except Exception as e:
            logger.error(f"FXOpen get_symbols error: {e}")
            # Return default tradeable pairs if API fails
            return [
                "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD",
                "EURGBP", "EURJPY", "GBPJPY", "AUDJPY", "EURAUD", "EURCHF",
                "XAUUSD", "XAGUSD"
            ]
    
    async def test_connection(self) -> Dict[str, Any]:
        """Test broker connection and return account info"""
        try:
            account = await self.get_account_info()
            symbols = await self.get_symbols()
            
            if account.get("error"):
                return {
                    "connected": False,
                    "error": account.get("error"),
                    "broker": "fxopen",
                    "testnet": self.testnet
                }
            
            return {
                "connected": True,
                "broker": "fxopen",
                "testnet": self.testnet,
                "account_id": self.account_id,
                "balance": account.get("balance"),
                "equity": account.get("equity"),
                "margin_free": account.get("marginFree"),
                "available_symbols": len(symbols),
                "symbols_sample": symbols[:10] if symbols else []
            }
        except Exception as e:
            return {
                "connected": False,
                "error": str(e),
                "broker": "fxopen",
                "testnet": self.testnet
            }
    
    async def get_tradeable_pairs(self) -> List[Dict[str, Any]]:
        """Get list of tradeable pairs with details"""
        path = "/symbols"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}{path}",
                    headers=self._get_headers("GET", path),
                    timeout=30.0
                )
                response.raise_for_status()
                data = response.json()
                
                pairs = []
                for s in data.get("symbols", []):
                    pairs.append({
                        "symbol": s.get("symbol"),
                        "description": s.get("description", ""),
                        "digits": s.get("digits", 5),
                        "contract_size": s.get("contractSize", 100000),
                        "min_volume": s.get("minVolume", 0.01),
                        "max_volume": s.get("maxVolume", 100),
                        "volume_step": s.get("volumeStep", 0.01),
                        "tradeable": True
                    })
                
                logger.info(f"FXOpen: Found {len(pairs)} tradeable pairs")
                return pairs
        except Exception as e:
            logger.error(f"FXOpen get_tradeable_pairs error: {e}")
            return []


# ============ IC MARKETS API INTEGRATION ============

class ICMarketsExecutor:
    """IC Markets cTrader Open API executor"""
    
    # cTrader Open API endpoints
    BASE_URL = "https://api.ct.icmarkets.com"
    DEMO_URL = "https://api.ct.icmarkets-demo.com"
    
    def __init__(self, account_id: str, api_key: str, api_secret: str, server: str = None, testnet: bool = True):
        self.account_id = account_id
        self.api_key = api_key
        self.api_secret = api_secret
        self.server = server
        self.base_url = self.DEMO_URL if testnet else self.BASE_URL
        self.testnet = testnet
        self.access_token = None
    
    async def _authenticate(self) -> bool:
        """Authenticate and get access token"""
        auth_url = f"{self.base_url}/oauth2/token"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    auth_url,
                    data={
                        "grant_type": "client_credentials",
                        "client_id": self.api_key,
                        "client_secret": self.api_secret
                    },
                    timeout=30.0
                )
                response.raise_for_status()
                data = response.json()
                self.access_token = data.get("access_token")
                return True
        except Exception as e:
            logger.error(f"ICMarkets authentication error: {e}")
            return False
    
    def _get_headers(self) -> Dict[str, str]:
        """Get request headers with authentication"""
        return {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.access_token}"
        }
    
    async def get_account_info(self) -> Dict[str, Any]:
        """Get account balance and info"""
        if not self.access_token:
            await self._authenticate()
        
        path = f"/v2/accounts/{self.account_id}"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}{path}",
                    headers=self._get_headers(),
                    timeout=30.0
                )
                response.raise_for_status()
                return response.json()
        except Exception as e:
            logger.error(f"ICMarkets get_account_info error: {e}")
            return {"error": str(e), "success": False}
    
    async def get_positions(self) -> List[Dict[str, Any]]:
        """Get open positions"""
        if not self.access_token:
            await self._authenticate()
        
        path = f"/v2/accounts/{self.account_id}/positions"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}{path}",
                    headers=self._get_headers(),
                    timeout=30.0
                )
                response.raise_for_status()
                return response.json().get("positions", [])
        except Exception as e:
            logger.error(f"ICMarkets get_positions error: {e}")
            return []
    
    async def place_order(
        self,
        symbol: str,
        side: str,  # "buy" or "sell"
        volume: float,
        order_type: str = "market",
        price: Optional[float] = None,
        stop_loss: Optional[float] = None,
        take_profit: Optional[float] = None
    ) -> Dict[str, Any]:
        """Place a trade order"""
        if not self.access_token:
            await self._authenticate()
        
        path = f"/v2/accounts/{self.account_id}/orders"
        
        order_data = {
            "symbolId": symbol,
            "tradeSide": side.upper(),
            "orderType": order_type.upper(),
            "volume": int(volume * 100),  # Convert to cTrader volume units
        }
        
        if price and order_type != "market":
            order_data["price"] = price
        if stop_loss:
            order_data["stopLoss"] = stop_loss
        if take_profit:
            order_data["takeProfit"] = take_profit
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"{self.base_url}{path}",
                    headers=self._get_headers(),
                    json=order_data,
                    timeout=30.0
                )
                response.raise_for_status()
                return {"success": True, **response.json()}
        except Exception as e:
            logger.error(f"ICMarkets place_order error: {e}")
            return {"success": False, "error": str(e)}
    
    async def get_quote(self, symbol: str) -> Dict[str, Any]:
        """Get real-time quote for a symbol"""
        if not self.access_token:
            await self._authenticate()
        
        path = f"/v2/symbols/{symbol}/quote"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}{path}",
                    headers=self._get_headers(),
                    timeout=10.0
                )
                response.raise_for_status()
                data = response.json()
                return {
                    "bid": data.get("bid"),
                    "ask": data.get("ask"),
                    "timestamp": data.get("timestamp")
                }
        except Exception as e:
            logger.warning(f"ICMarkets get_quote error for {symbol}: {e}")
            return {}
    
    async def get_candles(self, symbol: str, timeframe: str = "H1", count: int = 100) -> List[Dict]:
        """Get historical candle data"""
        if not self.access_token:
            await self._authenticate()
        
        path = f"/v2/symbols/{symbol}/history"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}{path}",
                    headers=self._get_headers(),
                    params={"timeframe": timeframe, "count": count},
                    timeout=30.0
                )
                response.raise_for_status()
                data = response.json()
                bars = data.get("bars", [])
                return [
                    {
                        "open": bar.get("open"),
                        "high": bar.get("high"),
                        "low": bar.get("low"),
                        "close": bar.get("close"),
                        "volume": bar.get("volume", 0)
                    }
                    for bar in bars
                ]
        except Exception as e:
            logger.warning(f"ICMarkets get_candles error for {symbol}: {e}")
            return []
    
    async def close_position(self, position_id: str) -> Dict[str, Any]:
        """Close an open position"""
        if not self.access_token:
            await self._authenticate()
        
        path = f"/v2/accounts/{self.account_id}/positions/{position_id}/close"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"{self.base_url}{path}",
                    headers=self._get_headers(),
                    timeout=30.0
                )
                response.raise_for_status()
                return {"success": True, **response.json()}
        except Exception as e:
            logger.error(f"ICMarkets close_position error: {e}")
            return {"success": False, "error": str(e)}
    
    async def get_symbols(self) -> List[str]:
        """Get available trading symbols from IC Markets"""
        if not self.access_token:
            await self._authenticate()
        
        path = "/v2/symbols"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}{path}",
                    headers=self._get_headers(),
                    timeout=30.0
                )
                response.raise_for_status()
                symbols = [s["symbolName"] for s in response.json().get("symbols", [])]
                logger.info(f"ICMarkets: Fetched {len(symbols)} symbols")
                return symbols
        except Exception as e:
            logger.error(f"ICMarkets get_symbols error: {e}")
            # Return default tradeable pairs if API fails
            return [
                "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD",
                "EURGBP", "EURJPY", "GBPJPY", "AUDJPY", "EURAUD", "EURCHF",
                "XAUUSD", "XAGUSD"
            ]
    
    async def test_connection(self) -> Dict[str, Any]:
        """Test broker connection and return account info"""
        try:
            if not self.access_token:
                auth_result = await self._authenticate()
                if not auth_result:
                    return {
                        "connected": False,
                        "error": "Authentication failed",
                        "broker": "icmarkets",
                        "testnet": self.testnet
                    }
            
            account = await self.get_account_info()
            symbols = await self.get_symbols()
            
            if account.get("error"):
                return {
                    "connected": False,
                    "error": account.get("error"),
                    "broker": "icmarkets",
                    "testnet": self.testnet
                }
            
            return {
                "connected": True,
                "broker": "icmarkets",
                "testnet": self.testnet,
                "account_id": self.account_id,
                "balance": account.get("balance"),
                "equity": account.get("equity"),
                "margin_free": account.get("freeMargin"),
                "available_symbols": len(symbols),
                "symbols_sample": symbols[:10] if symbols else []
            }
        except Exception as e:
            return {
                "connected": False,
                "error": str(e),
                "broker": "icmarkets",
                "testnet": self.testnet
            }
    
    async def get_tradeable_pairs(self) -> List[Dict[str, Any]]:
        """Get list of tradeable pairs with details"""
        if not self.access_token:
            await self._authenticate()
        
        path = "/v2/symbols"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}{path}",
                    headers=self._get_headers(),
                    timeout=30.0
                )
                response.raise_for_status()
                data = response.json()
                
                pairs = []
                for s in data.get("symbols", []):
                    pairs.append({
                        "symbol": s.get("symbolName"),
                        "description": s.get("description", ""),
                        "digits": s.get("digits", 5),
                        "contract_size": s.get("lotSize", 100000),
                        "min_volume": s.get("minVolume", 0.01),
                        "max_volume": s.get("maxVolume", 100),
                        "volume_step": s.get("stepVolume", 0.01),
                        "tradeable": s.get("tradingEnabled", True)
                    })
                
                logger.info(f"ICMarkets: Found {len(pairs)} tradeable pairs")
                return pairs
        except Exception as e:
            logger.error(f"ICMarkets get_tradeable_pairs error: {e}")
            return []


# ============ UNIFIED BROKER FACTORY ============

class BrokerFactory:
    """Factory to create broker executors"""
    
    @staticmethod
    def create_executor(
        broker: str,
        account_id: str,
        api_key: str,
        api_secret: str,
        server: str = None,
        testnet: bool = True
    ):
        """Create appropriate broker executor"""
        broker = broker.lower()
        
        if broker == "fxopen":
            return FXOpenExecutor(account_id, api_key, api_secret, testnet)
        elif broker == "icmarkets":
            return ICMarketsExecutor(account_id, api_key, api_secret, server, testnet)
        else:
            raise ValueError(f"Unsupported broker: {broker}")


# ============ FOREX PAIRS ============

FOREX_PAIRS = [
    "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD",
    "EURGBP", "EURJPY", "GBPJPY", "AUDJPY", "EURAUD", "EURCHF", "AUDNZD",
    "XAUUSD", "XAGUSD",  # Precious metals
    "US30", "US500", "USTEC",  # Indices
]

# Symbol mapping between brokers
SYMBOL_MAP = {
    "fxopen": {
        "XAUUSD": "GOLD",
        "US30": "DJ30",
        "US500": "SP500",
        "USTEC": "NAS100"
    },
    "icmarkets": {
        "XAUUSD": "XAUUSD",
        "US30": "US30",
        "US500": "US500",
        "USTEC": "USTEC"
    }
}

def map_symbol(symbol: str, broker: str) -> str:
    """Map standard symbol to broker-specific symbol"""
    broker_map = SYMBOL_MAP.get(broker.lower(), {})
    return broker_map.get(symbol, symbol)
