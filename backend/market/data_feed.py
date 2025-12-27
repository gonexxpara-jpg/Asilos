"""Market Data Feed Module.

Handles fetching market data from multiple sources:
- Yahoo Finance
- Twelve Data API
- Alpha Vantage
- Mock data for testing
"""
import os
import logging
from typing import List, Dict, Optional
from datetime import datetime, timezone, timedelta
import random
import httpx

logger = logging.getLogger(__name__)


class DataFeed:
    """Multi-source market data feed handler."""
    
    # Default base prices for mock data generation
    BASE_PRICES = {
        "EURUSD": 1.0850,
        "GBPUSD": 1.2650,
        "USDJPY": 149.50,
        "XAUUSD": 2350.00,
        "BTCUSD": 67500.00,
        "AAPL": 185.00,
        "MSFT": 420.00,
        "SPY": 520.00
    }
    
    def __init__(self):
        """Initialize data feed with API keys from environment."""
        self.twelve_data_key = os.environ.get("TWELVE_DATA_API_KEY", "")
        self.alpha_vantage_key = os.environ.get("ALPHA_VANTAGE_API_KEY", "")
    
    async def fetch(self, symbol: str, source: str = "mock", interval: str = "1h", count: int = 50) -> List[dict]:
        """Fetch market data from specified source.
        
        Args:
            symbol: Trading symbol
            source: Data source ('mock', 'yahoo', 'twelvedata', 'alphavantage')
            interval: Time interval for candles
            count: Number of candles to fetch
            
        Returns:
            List of OHLCV candle dicts
        """
        if source == "yahoo":
            return await self.fetch_yahoo(symbol, interval, count)
        elif source == "twelvedata":
            return await self.fetch_twelve_data(symbol, interval, count)
        elif source == "alphavantage":
            return await self.fetch_alpha_vantage(symbol, interval)
        else:
            return self.generate_mock(symbol, count)
    
    async def fetch_yahoo(self, symbol: str, interval: str = "1h", count: int = 50) -> List[dict]:
        """Fetch data from Yahoo Finance.
        
        Args:
            symbol: Trading symbol
            interval: Time interval
            count: Number of candles
            
        Returns:
            List of OHLCV candle dicts
        """
        try:
            import yfinance as yf
            ticker = yf.Ticker(symbol)
            df = ticker.history(period="5d", interval=interval)
            
            candles = []
            for idx, row in df.iterrows():
                candles.append({
                    "timestamp": idx.isoformat(),
                    "open": float(row["Open"]),
                    "high": float(row["High"]),
                    "low": float(row["Low"]),
                    "close": float(row["Close"]),
                    "volume": float(row["Volume"])
                })
            return candles[-count:] if len(candles) > count else candles
        except Exception as e:
            logger.error(f"Yahoo Finance error: {e}")
            return []
    
    async def fetch_twelve_data(self, symbol: str, interval: str = "1h", count: int = 50) -> List[dict]:
        """Fetch data from Twelve Data API.
        
        Args:
            symbol: Trading symbol
            interval: Time interval
            count: Number of candles
            
        Returns:
            List of OHLCV candle dicts
        """
        if not self.twelve_data_key:
            logger.warning("Twelve Data API key not configured")
            return []
        
        try:
            async with httpx.AsyncClient() as client:
                url = "https://api.twelvedata.com/time_series"
                params = {
                    "symbol": symbol,
                    "interval": interval,
                    "outputsize": count,
                    "apikey": self.twelve_data_key
                }
                response = await client.get(url, params=params)
                data = response.json()
                
                if "values" not in data:
                    return []
                
                candles = []
                for item in reversed(data["values"]):
                    candles.append({
                        "timestamp": item["datetime"],
                        "open": float(item["open"]),
                        "high": float(item["high"]),
                        "low": float(item["low"]),
                        "close": float(item["close"]),
                        "volume": float(item.get("volume", 0))
                    })
                return candles
        except Exception as e:
            logger.error(f"Twelve Data error: {e}")
            return []
    
    async def fetch_alpha_vantage(self, symbol: str, interval: str = "60min") -> List[dict]:
        """Fetch data from Alpha Vantage API.
        
        Args:
            symbol: Trading symbol
            interval: Time interval
            
        Returns:
            List of OHLCV candle dicts
        """
        if not self.alpha_vantage_key:
            logger.warning("Alpha Vantage API key not configured")
            return []
        
        try:
            async with httpx.AsyncClient() as client:
                url = "https://www.alphavantage.co/query"
                params = {
                    "function": "TIME_SERIES_INTRADAY",
                    "symbol": symbol,
                    "interval": interval,
                    "apikey": self.alpha_vantage_key
                }
                response = await client.get(url, params=params)
                data = response.json()
                
                time_series_key = f"Time Series ({interval})"
                if time_series_key not in data:
                    return []
                
                candles = []
                for timestamp, values in sorted(data[time_series_key].items()):
                    candles.append({
                        "timestamp": timestamp,
                        "open": float(values["1. open"]),
                        "high": float(values["2. high"]),
                        "low": float(values["3. low"]),
                        "close": float(values["4. close"]),
                        "volume": float(values["5. volume"])
                    })
                return candles
        except Exception as e:
            logger.error(f"Alpha Vantage error: {e}")
            return []
    
    def generate_mock(self, symbol: str, count: int = 50) -> List[dict]:
        """Generate mock candle data for testing.
        
        Creates realistic candle data with occasional strong signals
        including displacement candles and liquidity sweeps.
        
        Args:
            symbol: Trading symbol
            count: Number of candles to generate
            
        Returns:
            List of mock OHLCV candle dicts
        """
        base = self.BASE_PRICES.get(symbol.upper(), 100.0)
        candles = []
        current_time = datetime.now(timezone.utc) - timedelta(hours=count)
        
        # Determine trend direction
        trend = random.choice(["up", "down", "neutral", "up", "down"])
        trend_strength = random.uniform(0.001, 0.003)
        
        for i in range(count):
            volatility = base * 0.002
            
            # Apply trend
            if trend == "up":
                base += base * trend_strength
            elif trend == "down":
                base -= base * trend_strength
            
            open_price = base + random.uniform(-volatility, volatility)
            
            # Create occasional displacement candles (CRT)
            is_displacement = i > count - 5 and random.random() < 0.4
            if is_displacement:
                if trend == "up":
                    close_price = open_price + volatility * 3
                elif trend == "down":
                    close_price = open_price - volatility * 3
                else:
                    close_price = open_price + random.uniform(-volatility * 2, volatility * 2)
            else:
                close_price = open_price + random.uniform(-volatility * 2, volatility * 2)
            
            high_price = max(open_price, close_price) + random.uniform(0, volatility)
            low_price = min(open_price, close_price) - random.uniform(0, volatility)
            
            # Create liquidity sweeps in last few candles
            is_sweep = i > count - 3 and random.random() < 0.5
            if is_sweep:
                if trend == "up":
                    low_price = low_price - volatility * 2
                    close_price = max(close_price, open_price + volatility)
                elif trend == "down":
                    high_price = high_price + volatility * 2
                    close_price = min(close_price, open_price - volatility)
            
            candles.append({
                "timestamp": (current_time + timedelta(hours=i)).isoformat(),
                "open": round(open_price, 5),
                "high": round(high_price, 5),
                "low": round(low_price, 5),
                "close": round(close_price, 5),
                "volume": random.randint(1000, 100000)
            })
            base = close_price
        
        return candles
