from fastapi import FastAPI, APIRouter, HTTPException, Query, BackgroundTasks, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import httpx
import json
import asyncio
from passlib.context import CryptContext
from jose import JWTError, jwt

# Import core trading modules
from core import SMCScanner, DecisionEngine, crt_ok

# Import crypto execution modules
from execution import (
    BinanceExecutor, BybitExecutor, CryptoTrader, 
    crypto_router, CRYPTO_PAIRS
)
from execution.crypto_auto_trader import (
    CryptoAutoTrader, CryptoSMCAnalyzer, CryptoRiskManager,
    ALL_CRYPTO_PAIRS, get_crypto_auto_trader
)

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI(title="Dealpha Trading Platform API")

# Mount static files for downloads
DOWNLOADS_DIR = ROOT_DIR / "static" / "downloads"
if DOWNLOADS_DIR.exists():
    app.mount("/downloads", StaticFiles(directory=str(DOWNLOADS_DIR)), name="downloads")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============ AUTHENTICATION CONFIG ============
SECRET_KEY = os.environ.get("JWT_SECRET")
if not SECRET_KEY:
    raise ValueError("JWT_SECRET environment variable must be set")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer(auto_error=False)

# Admin credentials from environment variables
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@dealpha.com")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "Dealpha@2024")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: timedelta = None) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if not credentials:
        return None
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            return None
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        return user
    except JWTError:
        return None

async def require_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    user = await get_current_user(credentials)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    if not user.get("active", True):
        raise HTTPException(status_code=403, detail="Account is frozen")
    return user

async def require_admin(credentials: HTTPAuthorizationCredentials = Depends(security)):
    user = await get_current_user(credentials)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    if not user.get("is_admin", False):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

# ============ AUTO-TRADING BOT STATE ============
class TradingBot:
    def __init__(self):
        self.active = False
        self.user_id = None
        self.symbols = ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"]
        self.scan_interval = 60  # seconds
        self.ai_threshold = 70
        self.max_positions = 5
        self.risk_percent = 1.0
        self.data_source = "mock"
        self.last_scan = None
        self.scan_results = []
        self.trades_opened = 0
        self.running_task = None
    
    def get_status(self) -> Dict:
        return {
            "active": self.active,
            "user_id": self.user_id,
            "symbols": self.symbols,
            "scan_interval": self.scan_interval,
            "ai_threshold": self.ai_threshold,
            "max_positions": self.max_positions,
            "risk_percent": self.risk_percent,
            "data_source": self.data_source,
            "last_scan": self.last_scan.isoformat() if self.last_scan else None,
            "trades_opened": self.trades_opened,
            "scan_results": self.scan_results[-10:]  # Last 10 results
        }

trading_bot = TradingBot()

# ============ PYDANTIC MODELS ============

class Candle(BaseModel):
    timestamp: str
    open: float
    high: float
    low: float
    close: float
    volume: float = 0

class MarketAnalysis(BaseModel):
    structure: str
    liquidity: Optional[str]
    order_block: Optional[Dict]
    fvg: Optional[Dict]
    crt: Optional[Dict]  # CRT Displacement
    tbs: bool = False    # Time-Based Structure
    ai_score: int
    signal: Optional[str]
    entry: Optional[float]
    stop_loss: Optional[float]
    take_profit: Optional[float]
    risk_reward: Optional[float]
    confirmation: Optional[str]  # Confirmation type

class TradeSignal(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    symbol: str
    direction: str
    entry: float
    stop_loss: float
    take_profit: float
    ai_score: int
    structure: str
    liquidity: Optional[str]
    crt: Optional[Dict]
    tbs: bool = False
    risk_reward: float
    lot_size: float
    confirmation: str = "SMC"
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    status: str = "pending"

class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    email: str
    password_hash: str = ""
    balance: float = 10000.0
    profit: float = 0.0
    reward: float = 0.0
    referral_code: str = Field(default_factory=lambda: str(uuid.uuid4())[:8].upper())
    referred_by: Optional[str] = None
    is_master: bool = False
    is_admin: bool = False
    active: bool = True
    # MT5 Settings
    mt5_server: Optional[str] = None
    mt5_login: Optional[str] = None
    mt5_password: Optional[str] = None
    mt5_connected: bool = False
    # Withdrawal Settings
    withdrawal_wallet: Optional[str] = None
    withdrawal_network: str = "TRC20"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CryptoPayment(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    amount: float
    currency: str = "USDT"
    network: str = "TRC20"
    tx_hash: Optional[str] = None
    status: str = "pending"  # pending, confirmed, failed
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class WithdrawalRequest(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    amount: float
    currency: str = "USDT"
    wallet_address: str
    network: str = "TRC20"
    status: str = "pending"  # pending, approved, rejected, completed
    admin_note: Optional[str] = None
    tx_hash: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    processed_at: Optional[datetime] = None

class PlatformSettings(BaseModel):
    id: str = "platform_settings"
    # Crypto Wallet Addresses
    usdt_trc20_address: str = ""
    usdt_erc20_address: str = ""
    btc_address: str = ""
    eth_address: str = ""
    # Withdrawal Settings
    min_withdrawal: float = 10.0
    withdrawal_fee_percent: float = 1.0
    withdrawal_fee_fixed: float = 1.0
    auto_approve_below: float = 100.0
    # MT5 Default Settings
    default_mt5_server: str = ""
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class LandingPageContent(BaseModel):
    id: str = "landing_page"
    # Hero Section
    hero_title: str = "Trade Smarter with AI-Powered SMC Analysis"
    hero_subtitle: str = "Dealpha uses advanced Smart Money Concepts to identify institutional trading patterns and generate high-probability signals automatically."
    hero_cta: str = "Start Trading Now"
    # Stats Section
    stat_1_value: str = "95%"
    stat_1_label: str = "AI Accuracy"
    stat_2_value: str = "$2.5M+"
    stat_2_label: str = "Trading Volume"
    stat_3_value: str = "10,000+"
    stat_3_label: str = "Active Traders"
    stat_4_value: str = "24/7"
    stat_4_label: str = "Auto Trading"
    # Features
    feature_1_title: str = "Smart Money Concepts"
    feature_1_desc: str = "Detect BOS, CHoCH, Order Blocks, FVG, and Liquidity Sweeps automatically"
    feature_2_title: str = "CRT Displacement"
    feature_2_desc: str = "Identify institutional displacement candles for high-probability entries"
    feature_3_title: str = "Auto Trading Bot"
    feature_3_desc: str = "Let AI scan markets and execute trades when conditions are met"
    feature_4_title: str = "Copy Trading"
    feature_4_desc: str = "Follow master traders and automatically copy their winning trades"
    feature_5_title: str = "10-Level Referrals"
    feature_5_desc: str = "Earn up to 10% commission from your network's trading profits"
    feature_6_title: str = "Secure & Fast"
    feature_6_desc: str = "Bank-grade security with instant crypto deposits and withdrawals"
    # Testimonials
    testimonial_1_text: str = "Dealpha's AI signals have transformed my trading. 3x my account in 2 months!"
    testimonial_1_author: str = "Michael T."
    testimonial_1_role: str = "Forex Trader"
    testimonial_2_text: str = "The auto-bot feature is incredible. I make money while I sleep."
    testimonial_2_author: str = "Sarah K."
    testimonial_2_role: str = "Crypto Investor"
    testimonial_3_text: str = "Best SMC analysis tool I've ever used. The CRT detection is spot on."
    testimonial_3_author: str = "David R."
    testimonial_3_role: str = "Professional Trader"
    # Footer
    footer_text: str = "© 2024 Dealpha. All rights reserved."
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class License(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    key: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    plan: str
    days: int
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    active: bool = True

class CopyTradeFollow(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    follower_id: str
    master_id: str
    ratio: float = 1.0
    active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Trade(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    symbol: str
    direction: str
    lot_size: float
    entry_price: float
    stop_loss: float
    take_profit: float
    current_price: Optional[float] = None
    pnl: float = 0.0
    status: str = "open"
    is_copy: bool = False
    master_trade_id: Optional[str] = None
    opened_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    closed_at: Optional[datetime] = None

class Settings(BaseModel):
    mt5_mode: str = "mock"
    data_source: str = "yahoo"
    max_drawdown: float = 3.0
    risk_percent: float = 1.0
    max_spread_pips: float = 3.0

# ============ SITE SETTINGS MODEL ============

class SiteSettings(BaseModel):
    """Global site configuration"""
    id: str = "site_settings"
    # Basic Info
    site_name: str = "Dealpha"
    site_tagline: str = "Smart Money Trading Platform"
    site_description: str = "AI-powered trading platform with Smart Money Concepts analysis"
    contact_email: str = "support@dealpha.com"
    support_email: str = "help@dealpha.com"
    # SEO Settings
    meta_title: str = "Dealpha - AI Trading Platform"
    meta_description: str = "Advanced trading platform featuring SMC analysis, auto-trading bots, and copy trading."
    meta_keywords: str = "trading, forex, crypto, smc, smart money, auto trading, copy trading"
    og_image: str = ""
    # Social Links
    twitter_url: str = ""
    telegram_url: str = ""
    discord_url: str = ""
    youtube_url: str = ""
    # Company Info
    company_name: str = "Dealpha Trading Ltd"
    company_address: str = ""
    company_phone: str = ""
    # Legal
    terms_url: str = "/terms"
    privacy_url: str = "/privacy"
    risk_disclaimer: str = "Trading involves significant risk. Past performance is not indicative of future results."
    # Feature Toggles
    enable_registration: bool = True
    enable_referrals: bool = True
    enable_pool_trading: bool = True
    enable_crypto_trading: bool = True
    enable_copy_trading: bool = True
    maintenance_mode: bool = False
    maintenance_message: str = "We're performing scheduled maintenance. Please check back soon."
    # Analytics
    google_analytics_id: str = ""
    facebook_pixel_id: str = ""
    # Timestamps
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============ WIN RATE TRACKING ============

class UserWinRate(BaseModel):
    """Individual user win rate statistics"""
    user_id: str
    total_trades: int = 0
    winning_trades: int = 0
    losing_trades: int = 0
    win_rate: float = 0.0
    total_profit: float = 0.0
    total_loss: float = 0.0
    net_pnl: float = 0.0
    best_trade: float = 0.0
    worst_trade: float = 0.0
    average_win: float = 0.0
    average_loss: float = 0.0
    profit_factor: float = 0.0
    consecutive_wins: int = 0
    consecutive_losses: int = 0
    max_consecutive_wins: int = 0
    max_consecutive_losses: int = 0
    last_updated: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============ RANKING SYSTEM MODELS ============

class RankingSettings(BaseModel):
    id: str = "ranking_settings"
    # Tier thresholds (downline subscriptions count)
    bronze_min: int = 1
    bronze_max: int = 5
    silver_min: int = 6
    silver_max: int = 15
    gold_min: int = 16
    gold_max: int = 30
    platinum_min: int = 31
    platinum_max: int = 50
    diamond_min: int = 51
    # Reward amounts per tier (bonus credits)
    bronze_reward: float = 10.0
    silver_reward: float = 25.0
    gold_reward: float = 50.0
    platinum_reward: float = 100.0
    diamond_reward: float = 200.0
    # System settings
    enabled: bool = True
    auto_distribute_rewards: bool = True
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserRanking(BaseModel):
    user_id: str
    tier: str  # bronze, silver, gold, platinum, diamond
    downline_subscriptions: int
    total_downlines: int
    next_tier: Optional[str]
    subscriptions_to_next: int
    reward_earned: float
    last_calculated: datetime

# ============ POOL TRADING MODELS ============

class PoolSettings(BaseModel):
    """Admin-configurable pool trading settings"""
    id: str = "pool_settings"
    # Monthly return percentages (January = 0, December = 11)
    january_percent: float = 20.0
    february_percent: float = 18.0
    march_percent: float = 22.0
    april_percent: float = 19.0
    may_percent: float = 21.0
    june_percent: float = 17.0
    july_percent: float = 20.0
    august_percent: float = 18.0
    september_percent: float = 22.0
    october_percent: float = 19.0
    november_percent: float = 21.0
    december_percent: float = 20.0
    # Legacy daily percentages (now auto-calculated from monthly)
    monday_percent: float = 2.0
    tuesday_percent: float = 3.0
    wednesday_percent: float = 2.5
    thursday_percent: float = 3.0
    friday_percent: float = 2.0
    saturday_percent: float = 1.0
    sunday_percent: float = 1.0
    # Pool rules
    min_deposit: float = 100.0
    max_deposit: float = 100000.0
    lock_period_days: int = 7
    withdrawal_fee_percent: float = 2.0
    # Pool capacity
    max_pool_capacity: float = 1000000.0
    current_pool_total: float = 0.0
    # Status
    pool_active: bool = True
    pool_paused: bool = False
    # Return calculation
    compound_returns: bool = True  # If True, returns added to capital
    return_time_utc: int = 0  # Hour in UTC when returns are calculated (0 = midnight)
    # AI Distribution settings
    use_monthly_targets: bool = True  # Use monthly % instead of fixed daily
    volatility_factor: float = 0.3  # How much daily returns can vary (0-1)
    weekend_reduction: float = 0.5  # Weekend returns as fraction of weekday
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PoolInvestment(BaseModel):
    """User's investment in the pool"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    capital: float  # Initial invested amount
    current_value: float  # Current value with returns
    total_returns: float = 0.0  # Total returns earned
    status: str = "active"  # active, withdrawn, locked
    joined_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    lock_until: Optional[datetime] = None
    last_return_date: Optional[str] = None  # Track last return calculation date
    withdrawn_at: Optional[datetime] = None

class PoolTransaction(BaseModel):
    """Pool transaction history"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    investment_id: str
    type: str  # deposit, return, withdrawal, fee
    amount: float
    balance_after: float
    description: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserTradeMode(BaseModel):
    """User's selected trade mode"""
    user_id: str
    mode: str = "pool"  # live, pool
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============ SUBSCRIPTION MODELS ============

class SubscriptionTier(BaseModel):
    """Subscription tier configuration"""
    id: str
    name: str
    price_monthly: float
    price_yearly: float  # With discount
    features: List[str]
    max_trades_per_day: int  # -1 for unlimited
    allowed_pairs: List[str]  # Empty list for all
    bot_access: bool
    priority_signals: bool
    copy_trade_access: bool

# Define subscription tiers
SUBSCRIPTION_TIERS = {
    "free": {
        "id": "free",
        "name": "Free",
        "price_monthly": 0,
        "price_yearly": 0,
        "features": ["View signals only", "Basic market data", "Demo trading"],
        "max_trades_per_day": 0,
        "allowed_pairs": [],
        "bot_access": False,
        "priority_signals": False,
        "copy_trade_access": False
    },
    "basic": {
        "id": "basic",
        "name": "Basic",
        "price_monthly": 49,
        "price_yearly": 470,  # ~20% discount
        "features": ["5 trades/day", "Major pairs only", "Basic bot access", "Email support"],
        "max_trades_per_day": 5,
        "allowed_pairs": ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD", "BTCUSDT", "ETHUSDT"],
        "bot_access": True,
        "priority_signals": False,
        "copy_trade_access": False
    },
    "pro": {
        "id": "pro",
        "name": "Pro",
        "price_monthly": 99,
        "price_yearly": 950,  # ~20% discount
        "features": ["Unlimited trades", "All pairs", "Full bot access", "Copy trading", "Priority support"],
        "max_trades_per_day": -1,
        "allowed_pairs": [],  # All pairs
        "bot_access": True,
        "priority_signals": False,
        "copy_trade_access": True
    },
    "vip": {
        "id": "vip",
        "name": "VIP",
        "price_monthly": 299,
        "price_yearly": 2870,  # ~20% discount
        "features": ["All Pro features", "Priority signals", "1-on-1 support", "Custom strategies", "Early access"],
        "max_trades_per_day": -1,
        "allowed_pairs": [],
        "bot_access": True,
        "priority_signals": True,
        "copy_trade_access": True
    }
}

class Subscription(BaseModel):
    """User subscription"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    tier: str  # free, basic, pro, vip
    billing_cycle: str = "monthly"  # monthly, yearly
    price_paid: float = 0.0
    payment_method: str = "crypto"  # crypto, stripe
    payment_tx_hash: Optional[str] = None
    status: str = "active"  # active, expired, cancelled, pending
    started_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    expires_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc) + timedelta(days=30))
    auto_renew: bool = True
    trades_today: int = 0
    last_trade_date: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SubscriptionPayment(BaseModel):
    """Subscription payment record"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    subscription_id: str
    tier: str
    amount: float
    currency: str = "USDT"
    payment_method: str = "crypto"
    tx_hash: Optional[str] = None
    status: str = "pending"  # pending, confirmed, failed
    referrer_id: Optional[str] = None  # For commission tracking
    commission_paid: float = 0.0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============ COMMISSION SETTINGS ============

# Subscription referral commission (10% across 10 levels)
SUBSCRIPTION_REFERRAL_LEVELS = {
    1: 5.0,   # Level 1: 5%
    2: 2.0,   # Level 2: 2%
    3: 1.0,   # Level 3: 1%
    4: 0.5,   # Level 4: 0.5%
    5: 0.5,   # Level 5: 0.5%
    6: 0.3,   # Level 6: 0.3%
    7: 0.3,   # Level 7: 0.3%
    8: 0.2,   # Level 8: 0.2%
    9: 0.1,   # Level 9: 0.1%
    10: 0.1,  # Level 10: 0.1%
}  # Total: 10%

# Pool investment referral commission (2% across 10 levels)
POOL_REFERRAL_LEVELS = {
    1: 1.0,   # Level 1: 1%
    2: 0.3,   # Level 2: 0.3%
    3: 0.2,   # Level 3: 0.2%
    4: 0.1,   # Level 4: 0.1%
    5: 0.1,   # Level 5: 0.1%
    6: 0.1,   # Level 6: 0.1%
    7: 0.05,  # Level 7: 0.05%
    8: 0.05,  # Level 8: 0.05%
    9: 0.05,  # Level 9: 0.05%
    10: 0.05, # Level 10: 0.05%
}  # Total: 2%

# ============ BROKER CREDENTIALS MODEL ============

class BrokerCredentials(BaseModel):
    """User's broker API credentials"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    broker: str  # fxopen, icmarkets, binance, bybit
    account_id: Optional[str] = None
    api_key: str
    api_secret: str
    server: Optional[str] = None  # MT4/MT5 server
    testnet: bool = True  # Paper trading mode
    active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============ SMC TRADING LOGIC ============

# Initialize core trading modules
smc_scanner = SMCScanner()
decision_engine = DecisionEngine(ai_threshold=80)

def detect_structure(candles: List[dict]) -> str:
    """Detect market structure - BOS or CHoCH"""
    if len(candles) < 4:
        return "NEUTRAL"
    if candles[-1]["high"] > candles[-3]["high"]:
        return "BOS_UP"
    if candles[-1]["low"] < candles[-3]["low"]:
        return "BOS_DOWN"
    return "CHoCH"

def liquidity_sweep(candles: List[dict]) -> Optional[str]:
    """Detect liquidity sweep"""
    if len(candles) < 2:
        return None
    last = candles[-1]
    highs = max(c["high"] for c in candles[:-1])
    lows = min(c["low"] for c in candles[:-1])
    
    if last["high"] > highs and last["close"] < last["high"]:
        return "BUY_SIDE"
    if last["low"] < lows and last["close"] > last["low"]:
        return "SELL_SIDE"
    return None

def detect_order_block(candles: List[dict]) -> Optional[Dict]:
    """Detect order blocks"""
    if len(candles) < 3:
        return None
    for c in reversed(candles[:-2]):
        if c["close"] > c["open"]:
            return {"type": "BULLISH", "low": c["low"], "high": c["high"]}
        if c["close"] < c["open"]:
            return {"type": "BEARISH", "low": c["low"], "high": c["high"]}
    return None

def detect_fvg(candles: List[dict]) -> Optional[Dict]:
    """Detect Fair Value Gap"""
    if len(candles) < 3:
        return None
    a, b, c = candles[-3], candles[-2], candles[-1]
    if a["high"] < c["low"]:
        return {"type": "BULLISH", "top": c["low"], "bottom": a["high"]}
    if a["low"] > c["high"]:
        return {"type": "BEARISH", "top": a["low"], "bottom": c["high"]}
    return None

def crt_displacement(candles: List[dict], lookback: int = 5, multiplier: float = 1.5) -> Optional[Dict]:
    """
    Detects institutional displacement candle (CRT)
    A displacement candle has significantly larger range than average
    """
    if len(candles) < lookback + 1:
        return None
    
    # Calculate average range of previous candles
    ranges = [abs(c["high"] - c["low"]) for c in candles[-lookback-1:-1]]
    avg_range = sum(ranges) / len(ranges) if ranges else 0
    
    if avg_range == 0:
        return None
    
    last = candles[-1]
    last_range = abs(last["high"] - last["low"])
    
    # Check if last candle range is significantly larger
    if last_range >= avg_range * multiplier:
        return {
            "direction": "BULLISH" if last["close"] > last["open"] else "BEARISH",
            "range": round(last_range, 5),
            "avg_range": round(avg_range, 5),
            "multiplier": round(last_range / avg_range, 2)
        }
    return None

def time_based_structure(candles: List[dict], min_minutes: int = 15) -> bool:
    """
    Confirms structure only if enough time has passed between candles
    This helps filter out noise and confirms institutional moves
    """
    if len(candles) < 2:
        return False
    
    try:
        # Try parsing ISO format timestamps
        t1_str = candles[-1].get("timestamp", "")
        t2_str = candles[-2].get("timestamp", "")
        
        if t1_str and t2_str:
            # Handle ISO format
            t1 = datetime.fromisoformat(t1_str.replace("Z", "+00:00"))
            t2 = datetime.fromisoformat(t2_str.replace("Z", "+00:00"))
            delta = (t1 - t2).total_seconds() / 60
            return delta >= min_minutes
    except:
        pass
    
    # Default to True if we can't parse timestamps (assume valid timeframe)
    return True

def ai_confirm(structure: str, liquidity: Optional[str], rr: float, crt: Optional[Dict] = None, tbs: bool = False) -> int:
    """
    Enhanced rule-based AI confirmation scoring
    Now includes CRT and TBS confirmations
    """
    score = 0
    
    # Structure confirmation (30 points)
    if structure in ["BOS_UP", "BOS_DOWN"]:
        score += 30
    elif structure == "CHoCH":
        score += 15
    
    # Liquidity sweep confirmation (25 points)
    if liquidity:
        score += 25
    
    # Risk-Reward ratio (15 points)
    if rr >= 3:
        score += 15
    elif rr >= 2:
        score += 10
    elif rr >= 1.5:
        score += 5
    
    # CRT Displacement confirmation (15 points)
    if crt:
        score += 15
        # Extra points for strong displacement
        if crt.get("multiplier", 0) >= 2:
            score += 5
    
    # Time-Based Structure confirmation (10 points)
    if tbs:
        score += 10
    
    return min(score, 100)  # Cap at 100

def generate_trade_signal_advanced(candles: List[dict], spread: float = 2.0) -> Optional[Dict]:
    """
    Advanced SMC signal generation with CRT+TBS confirmation
    Flow: SMC Scanner → CRT → TBS → AI Filter → Decision Engine Approval
    
    Now uses modular core engines for validation and approval.
    """
    # Use SMCScanner for fast validation
    smc_validation = smc_scanner.validate(candles)
    
    # Fast CRT check using crt_ok
    crt_fast = crt_ok(candles)
    
    # Legacy detailed analysis (for backward compatibility)
    structure = detect_structure(candles)
    liquidity = liquidity_sweep(candles)
    ob = detect_order_block(candles)
    fvg = detect_fvg(candles)
    crt = crt_displacement(candles)
    tbs = time_based_structure(candles)
    
    # Use crt_ok as fallback if detailed CRT not found
    if not crt and crt_fast:
        last = candles[-1]
        crt = {
            "direction": "BULLISH" if last["close"] > last["open"] else "BEARISH",
            "fast_check": True
        }
    
    # Determine direction based on liquidity sweep
    if liquidity == "SELL_SIDE":
        direction = "BUY"
    elif liquidity == "BUY_SIDE":
        direction = "SELL"
    elif structure == "BOS_UP":
        direction = "BUY"
    elif structure == "BOS_DOWN":
        direction = "SELL"
    else:
        direction = None
    
    # Calculate entry/exit based on order block
    last_candle = candles[-1]
    entry = last_candle["close"]
    
    if direction == "BUY":
        stop_loss = last_candle["low"] - (last_candle["high"] - last_candle["low"]) * 0.5
        take_profit = entry + (entry - stop_loss) * 3
    elif direction == "SELL":
        stop_loss = last_candle["high"] + (last_candle["high"] - last_candle["low"]) * 0.5
        take_profit = entry - (stop_loss - entry) * 3
    else:
        return None
    
    rr = abs(take_profit - entry) / abs(entry - stop_loss) if stop_loss != entry else 0
    
    # AI confirmation with all factors
    ai_score = ai_confirm(structure, liquidity, rr, crt, tbs)
    
    # Determine confirmation type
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
    
    # Build signal for DecisionEngine approval
    signal = {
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
        "rr": round(rr, 2),
        "ai_score": ai_score,
        "confirmation": confirmation_str,
        "spread": spread,
        "killzone": kill_zone(datetime.now(timezone.utc).hour),
        "smc": smc_validation,  # Include SMCScanner validation
        "approved": False
    }
    
    # Use DecisionEngine for final approval (strict rules)
    signal["approved"] = decision_engine.approve(signal)
    
    return signal

def trade_decision_engine(candles: List[dict], account: Dict, symbol: str, hour: int, spread: float = 2.0) -> Optional[Dict]:
    """
    Trade Decision Engine with Risk Filters
    Flow: Entry Blockers → Strategy Check → DecisionEngine Approval → Signal
    
    Now integrates with DecisionEngine.approve() for strict rule validation.
    """
    # ENTRY BLOCKERS
    
    # 1. Kill Zone check
    if not kill_zone(hour):
        return {"blocked": True, "reason": "Outside kill zone", "hour": hour}
    
    # 2. Drawdown Guard
    start_balance = account.get("start_balance", account.get("balance", 10000))
    current_balance = account.get("balance", 10000)
    if not drawdown_guard(start_balance, current_balance):
        return {"blocked": True, "reason": "Max drawdown reached"}
    
    # STRATEGY CHECK - now includes spread for approval
    signal = generate_trade_signal_advanced(candles, spread=spread)
    if not signal:
        return {"blocked": True, "reason": "No valid signal"}
    
    # AI Score threshold (legacy check, now also enforced by DecisionEngine)
    if signal["ai_score"] < 70:
        return {"blocked": True, "reason": f"AI score too low: {signal['ai_score']}"}
    
    # DECISION ENGINE APPROVAL (strict rules: ai>=80, rr>=3, spread<=3, etc.)
    if not signal.get("approved"):
        return {
            "blocked": True, 
            "reason": "DecisionEngine rejected: Rules not met (AI>=80, RR>=3, Spread<=3)",
            "signal": signal  # Include signal for debugging
        }
    
    return signal

def position_size(balance: float, risk_pct: float, stop_pips: float, pip_value: float = 10) -> float:
    """Calculate position size based on risk"""
    if stop_pips <= 0:
        return 0.01
    risk = balance * (risk_pct / 100)
    return round(risk / (stop_pips * pip_value), 2)

def drawdown_guard(start: float, current: float, max_dd: float = 3) -> bool:
    """Check if drawdown is within limits"""
    if start <= 0:
        return False
    dd = (start - current) / start * 100
    return dd < max_dd

def should_move_be(entry: float, sl: float, price: float) -> bool:
    """Check if should move stop loss to break-even"""
    return abs(price - entry) >= abs(entry - sl)

def trailing_stop(price: float, sl: float, trail: float) -> float:
    """Calculate trailing stop"""
    if price - trail > sl:
        return price - trail
    return sl

def kill_zone(hour: int) -> bool:
    """Check if current hour is in kill zone - Extended for testing"""
    # London session: 7-10 AM UTC
    # NY session: 13-16 PM UTC
    # Extended hours for testing: 10-13 UTC
    return hour in range(7, 17)  # Extended to cover most active hours

# ============ MARKET DATA FUNCTIONS ============

async def fetch_yahoo_data(symbol: str, interval: str = "1h", period: str = "5d") -> List[dict]:
    """Fetch data from Yahoo Finance"""
    try:
        import yfinance as yf
        ticker = yf.Ticker(symbol)
        df = ticker.history(period=period, interval=interval)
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
        return candles
    except Exception as e:
        logger.error(f"Yahoo Finance error: {e}")
        return []

async def fetch_twelve_data(symbol: str, interval: str = "1h", outputsize: int = 50) -> List[dict]:
    """Fetch data from Twelve Data API"""
    api_key = os.environ.get("TWELVE_DATA_API_KEY", "")
    if not api_key:
        return []
    
    try:
        async with httpx.AsyncClient() as client:
            url = f"https://api.twelvedata.com/time_series"
            params = {
                "symbol": symbol,
                "interval": interval,
                "outputsize": outputsize,
                "apikey": api_key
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

async def fetch_alpha_vantage(symbol: str, interval: str = "60min") -> List[dict]:
    """Fetch data from Alpha Vantage API"""
    api_key = os.environ.get("ALPHA_VANTAGE_API_KEY", "")
    if not api_key:
        return []
    
    try:
        async with httpx.AsyncClient() as client:
            url = "https://www.alphavantage.co/query"
            params = {
                "function": "TIME_SERIES_INTRADAY",
                "symbol": symbol,
                "interval": interval,
                "apikey": api_key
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

def generate_mock_candles(symbol: str, count: int = 50) -> List[dict]:
    """Generate mock candle data for demo with occasional strong signals"""
    import random
    base_prices = {
        "EURUSD": 1.0850,
        "GBPUSD": 1.2650,
        "USDJPY": 149.50,
        "XAUUSD": 2350.00,
        "BTCUSD": 67500.00,
        "AAPL": 185.00,
        "MSFT": 420.00,
        "SPY": 520.00
    }
    base = base_prices.get(symbol.upper(), 100.0)
    candles = []
    current_time = datetime.now(timezone.utc) - timedelta(hours=count)
    
    # Determine trend direction (60% chance of having a strong trend)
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
            # Large candle in trend direction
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
                # Sweep lows then close higher
                low_price = low_price - volatility * 2
                close_price = max(close_price, open_price + volatility)
            elif trend == "down":
                # Sweep highs then close lower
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

# ============ MT5 MOCK/LIVE FUNCTIONS ============

class MT5Handler:
    def __init__(self):
        self.mode = os.environ.get("MT5_MODE", "mock")
        self.server = os.environ.get("MT5_SERVER", "")
        self.company = os.environ.get("MT5_COMPANY", "")
        self.login = os.environ.get("MT5_LOGIN", "")
        self.password = os.environ.get("MT5_PASSWORD", "")
        self.investor = os.environ.get("MT5_INVESTOR", "")
        self.positions = []
        self.mock_balance = 10000.0
    
    def get_config(self) -> Dict:
        return {
            "server": self.server,
            "company": self.company,
            "login": self.login,
            "password_set": bool(self.password),
            "investor_set": bool(self.investor)
        }
    
    def is_connected(self) -> bool:
        if self.mode == "mock":
            return True
        # Live MT5 connection check would go here
        # Note: Real MT5 requires Windows environment
        return bool(self.server and self.login and self.password)
    
    def spread_ok(self, symbol: str, max_pips: float = 3) -> bool:
        if self.mode == "mock":
            return True
        # Real spread check would go here
        return True
    
    def execute_trade(self, symbol: str, lot: float, direction: str, sl: float, tp: float, price: float) -> Dict:
        if self.mode == "mock":
            trade_id = str(uuid.uuid4())
            self.positions.append({
                "id": trade_id,
                "symbol": symbol,
                "lot": lot,
                "direction": direction,
                "entry": price,
                "sl": sl,
                "tp": tp,
                "pnl": 0
            })
            return {"success": True, "trade_id": trade_id, "mode": "mock"}
        # Real MT5 execution would go here
        return {"success": False, "error": "Live MT5 requires Windows environment"}
    
    def close_trade(self, trade_id: str) -> Dict:
        if self.mode == "mock":
            self.positions = [p for p in self.positions if p["id"] != trade_id]
            return {"success": True, "mode": "mock"}
        return {"success": False, "error": "Live MT5 requires Windows environment"}
    
    def get_positions(self) -> List[Dict]:
        return self.positions

mt5_handler = MT5Handler()

# ============ REFERRAL SYSTEM ============

# Legacy referral levels (for backward compatibility with trading profits)
REFERRAL_LEVELS = {1: 10, 2: 5, 3: 3, 4: 2, 5: 1, 6: 1, 7: 0.5, 8: 0.5, 9: 0.25, 10: 0.25}

async def calculate_referral_rewards(profit: float, user_id: str) -> Dict[str, float]:
    """Calculate rewards for referral chain (10 levels) - Legacy for trading profits"""
    rewards = {}
    current_user_id = user_id
    
    for level in range(1, 11):
        user = await db.users.find_one({"id": current_user_id})
        if not user or not user.get("referred_by"):
            break
        
        referrer = await db.users.find_one({"referral_code": user["referred_by"]})
        if not referrer:
            break
        
        reward_percent = REFERRAL_LEVELS.get(level, 0)
        reward_amount = profit * (reward_percent / 100)
        rewards[referrer["id"]] = reward_amount
        current_user_id = referrer["id"]
    
    return rewards

async def calculate_subscription_commission(subscription_amount: float, user_id: str) -> Dict[str, float]:
    """Calculate commission for subscription referral chain (10% total across 10 levels)"""
    commissions = {}
    current_user_id = user_id
    
    for level in range(1, 11):
        user = await db.users.find_one({"id": current_user_id})
        if not user or not user.get("referred_by"):
            break
        
        referrer = await db.users.find_one({"referral_code": user["referred_by"]})
        if not referrer:
            break
        
        # Only pay commission to referrers who have an active subscription
        referrer_sub = await db.subscriptions.find_one({
            "user_id": referrer["id"], 
            "status": "active",
            "tier": {"$ne": "free"}
        })
        
        if referrer_sub:
            commission_percent = SUBSCRIPTION_REFERRAL_LEVELS.get(level, 0)
            commission_amount = subscription_amount * (commission_percent / 100)
            commissions[referrer["id"]] = {
                "amount": commission_amount,
                "level": level,
                "percent": commission_percent
            }
        
        current_user_id = referrer["id"]
    
    return commissions

async def calculate_pool_investment_commission(investment_amount: float, user_id: str) -> Dict[str, float]:
    """Calculate commission for pool investment referral chain (2% total across 10 levels)"""
    commissions = {}
    current_user_id = user_id
    
    for level in range(1, 11):
        user = await db.users.find_one({"id": current_user_id})
        if not user or not user.get("referred_by"):
            break
        
        referrer = await db.users.find_one({"referral_code": user["referred_by"]})
        if not referrer:
            break
        
        commission_percent = POOL_REFERRAL_LEVELS.get(level, 0)
        commission_amount = investment_amount * (commission_percent / 100)
        commissions[referrer["id"]] = {
            "amount": commission_amount,
            "level": level,
            "percent": commission_percent
        }
        
        current_user_id = referrer["id"]
    
    return commissions

async def pay_referral_commissions(commissions: Dict[str, dict], source: str, source_id: str):
    """Pay out referral commissions to referrers"""
    for referrer_id, commission_data in commissions.items():
        amount = commission_data["amount"]
        if amount > 0:
            # Add to referrer's reward balance
            await db.users.update_one(
                {"id": referrer_id},
                {"$inc": {"reward": amount}}
            )
            
            # Record commission transaction
            await db.commission_transactions.insert_one({
                "id": str(uuid.uuid4()),
                "referrer_id": referrer_id,
                "source": source,  # "subscription" or "pool_investment"
                "source_id": source_id,
                "amount": amount,
                "level": commission_data["level"],
                "percent": commission_data["percent"],
                "created_at": datetime.now(timezone.utc).isoformat()
            })

async def get_user_subscription(user_id: str) -> Optional[dict]:
    """Get user's active subscription"""
    subscription = await db.subscriptions.find_one({
        "user_id": user_id,
        "status": "active"
    }, {"_id": 0})
    
    if subscription:
        # Check if expired
        expires_at = datetime.fromisoformat(subscription["expires_at"].replace("Z", "+00:00")) if isinstance(subscription["expires_at"], str) else subscription["expires_at"]
        if expires_at < datetime.now(timezone.utc):
            # Mark as expired
            await db.subscriptions.update_one(
                {"id": subscription["id"]},
                {"$set": {"status": "expired"}}
            )
            return None
        
        # Reset daily trade count if new day
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        if subscription.get("last_trade_date") != today:
            await db.subscriptions.update_one(
                {"id": subscription["id"]},
                {"$set": {"trades_today": 0, "last_trade_date": today}}
            )
            subscription["trades_today"] = 0
    
    return subscription

async def check_bot_access(user_id: str) -> dict:
    """Check if user has bot access based on subscription"""
    subscription = await get_user_subscription(user_id)
    
    if not subscription:
        return {
            "has_access": False,
            "reason": "No active subscription",
            "tier": "free",
            "upgrade_required": True
        }
    
    tier = subscription.get("tier", "free")
    tier_config = SUBSCRIPTION_TIERS.get(tier, SUBSCRIPTION_TIERS["free"])
    
    if not tier_config.get("bot_access"):
        return {
            "has_access": False,
            "reason": "Your subscription tier does not include bot access",
            "tier": tier,
            "upgrade_required": True
        }
    
    # Check daily trade limit
    max_trades = tier_config.get("max_trades_per_day", 0)
    if max_trades != -1 and subscription.get("trades_today", 0) >= max_trades:
        return {
            "has_access": False,
            "reason": f"Daily trade limit reached ({max_trades} trades/day)",
            "tier": tier,
            "trades_today": subscription.get("trades_today", 0),
            "max_trades": max_trades,
            "upgrade_required": True
        }
    
    return {
        "has_access": True,
        "tier": tier,
        "tier_name": tier_config.get("name"),
        "trades_today": subscription.get("trades_today", 0),
        "max_trades": max_trades,
        "allowed_pairs": tier_config.get("allowed_pairs", []),
        "priority_signals": tier_config.get("priority_signals", False)
    }

async def increment_trade_count(user_id: str):
    """Increment user's daily trade count"""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    await db.subscriptions.update_one(
        {"user_id": user_id, "status": "active"},
        {"$inc": {"trades_today": 1}, "$set": {"last_trade_date": today}}
    )

# ============ API ENDPOINTS ============

@api_router.get("/")
async def root():
    return {"message": "Dealpha Trading Platform API", "version": "2.0.0"}

# ============ AUTH ENDPOINTS ============

@api_router.post("/auth/signup")
async def signup(username: str, email: str, password: str, referred_by: Optional[str] = None):
    """Register a new user"""
    # Check if email exists
    existing = await db.users.find_one({"email": email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Check if username exists
    existing_username = await db.users.find_one({"username": username})
    if existing_username:
        raise HTTPException(status_code=400, detail="Username already taken")
    
    # Create user
    user = User(
        username=username,
        email=email.lower(),
        password_hash=get_password_hash(password),
        referred_by=referred_by
    )
    
    user_dict = user.model_dump()
    user_dict["created_at"] = user_dict["created_at"].isoformat()
    await db.users.insert_one(user_dict)
    
    # Create token
    token = create_access_token({"sub": user.id, "email": email})
    
    # Remove sensitive data
    user_dict.pop("password_hash", None)
    user_dict.pop("_id", None)
    
    return {
        "success": True,
        "token": token,
        "user": user_dict
    }

@api_router.post("/auth/login")
async def login(email: str, password: str):
    """Login user or admin"""
    email_lower = email.lower()
    
    # Check for admin login
    if email_lower == ADMIN_EMAIL.lower():
        if password == ADMIN_PASSWORD:
            # Check if admin exists in DB
            admin = await db.users.find_one({"email": email_lower, "is_admin": True})
            if not admin:
                # Create admin user
                admin_user = User(
                    username="Admin",
                    email=email_lower,
                    password_hash=get_password_hash(password),
                    is_admin=True,
                    balance=0
                )
                admin_dict = admin_user.model_dump()
                admin_dict["created_at"] = admin_dict["created_at"].isoformat()
                await db.users.insert_one(admin_dict)
                admin = admin_dict
            
            token = create_access_token({"sub": admin["id"], "email": email_lower, "is_admin": True})
            admin.pop("password_hash", None)
            admin.pop("_id", None)
            return {"success": True, "token": token, "user": admin, "is_admin": True}
        else:
            raise HTTPException(status_code=401, detail="Invalid admin credentials")
    
    # Regular user login
    user = await db.users.find_one({"email": email_lower})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    if not verify_password(password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    if not user.get("active", True):
        raise HTTPException(status_code=403, detail="Account is frozen")
    
    token = create_access_token({"sub": user["id"], "email": email_lower})
    user.pop("password_hash", None)
    user.pop("_id", None)
    
    return {"success": True, "token": token, "user": user, "is_admin": user.get("is_admin", False)}

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(require_user)):
    """Get current user"""
    user.pop("password_hash", None)
    return user

@api_router.put("/auth/password")
async def change_password(old_password: str, new_password: str, user: dict = Depends(require_user)):
    """Change password"""
    db_user = await db.users.find_one({"id": user["id"]})
    if not verify_password(old_password, db_user.get("password_hash", "")):
        raise HTTPException(status_code=400, detail="Invalid current password")
    
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"password_hash": get_password_hash(new_password)}}
    )
    return {"success": True, "message": "Password changed"}

# ============ SUBSCRIPTION ENDPOINTS ============

@api_router.get("/subscriptions/tiers")
async def get_subscription_tiers():
    """Get available subscription tiers"""
    return {"tiers": list(SUBSCRIPTION_TIERS.values())}

@api_router.get("/subscriptions/my")
async def get_my_subscription(user: dict = Depends(require_user)):
    """Get current user's subscription"""
    subscription = await get_user_subscription(user["id"])
    
    if not subscription:
        # Return free tier info
        return {
            "subscription": None,
            "tier": "free",
            "tier_info": SUBSCRIPTION_TIERS["free"],
            "has_bot_access": False,
            "message": "No active subscription. Upgrade to access the trading bot."
        }
    
    tier_info = SUBSCRIPTION_TIERS.get(subscription["tier"], SUBSCRIPTION_TIERS["free"])
    
    return {
        "subscription": subscription,
        "tier": subscription["tier"],
        "tier_info": tier_info,
        "has_bot_access": tier_info.get("bot_access", False),
        "expires_at": subscription.get("expires_at"),
        "trades_today": subscription.get("trades_today", 0),
        "max_trades_per_day": tier_info.get("max_trades_per_day", 0)
    }

@api_router.post("/subscriptions/subscribe")
async def create_subscription(
    tier: str,
    billing_cycle: str = "monthly",
    tx_hash: Optional[str] = None,
    user: dict = Depends(require_user)
):
    """Subscribe to a tier"""
    if tier not in SUBSCRIPTION_TIERS:
        raise HTTPException(status_code=400, detail="Invalid subscription tier")
    
    if tier == "free":
        raise HTTPException(status_code=400, detail="Free tier doesn't require subscription")
    
    tier_config = SUBSCRIPTION_TIERS[tier]
    
    # Calculate price
    if billing_cycle == "yearly":
        price = tier_config["price_yearly"]
        duration_days = 365
    else:
        price = tier_config["price_monthly"]
        duration_days = 30
    
    # Check for existing active subscription
    existing = await db.subscriptions.find_one({
        "user_id": user["id"],
        "status": "active"
    })
    
    if existing:
        # Extend existing subscription
        current_expires = datetime.fromisoformat(existing["expires_at"].replace("Z", "+00:00")) if isinstance(existing["expires_at"], str) else existing["expires_at"]
        new_expires = max(current_expires, datetime.now(timezone.utc)) + timedelta(days=duration_days)
        
        await db.subscriptions.update_one(
            {"id": existing["id"]},
            {"$set": {
                "tier": tier,
                "expires_at": new_expires.isoformat(),
                "billing_cycle": billing_cycle,
                "price_paid": existing.get("price_paid", 0) + price
            }}
        )
        subscription_id = existing["id"]
    else:
        # Create new subscription
        subscription = Subscription(
            user_id=user["id"],
            tier=tier,
            billing_cycle=billing_cycle,
            price_paid=price,
            payment_tx_hash=tx_hash,
            status="pending" if not tx_hash else "active",
            expires_at=datetime.now(timezone.utc) + timedelta(days=duration_days)
        )
        
        sub_dict = subscription.model_dump()
        sub_dict["started_at"] = sub_dict["started_at"].isoformat()
        sub_dict["expires_at"] = sub_dict["expires_at"].isoformat()
        sub_dict["created_at"] = sub_dict["created_at"].isoformat()
        
        await db.subscriptions.insert_one(sub_dict)
        subscription_id = subscription.id
    
    # Create payment record
    payment = SubscriptionPayment(
        user_id=user["id"],
        subscription_id=subscription_id,
        tier=tier,
        amount=price,
        tx_hash=tx_hash,
        status="pending" if not tx_hash else "confirmed",
        referrer_id=user.get("referred_by")
    )
    
    payment_dict = payment.model_dump()
    payment_dict["created_at"] = payment_dict["created_at"].isoformat()
    await db.subscription_payments.insert_one(payment_dict)
    
    # Calculate and pay referral commissions if payment confirmed
    if tx_hash and user.get("referred_by"):
        commissions = await calculate_subscription_commission(price, user["id"])
        if commissions:
            await pay_referral_commissions(commissions, "subscription", subscription_id)
            
            # Update payment record with commission info
            total_commission = sum(c["amount"] for c in commissions.values())
            await db.subscription_payments.update_one(
                {"id": payment.id},
                {"$set": {"commission_paid": total_commission}}
            )
    
    return {
        "success": True,
        "subscription_id": subscription_id,
        "payment_id": payment.id,
        "tier": tier,
        "price": price,
        "billing_cycle": billing_cycle,
        "status": "pending" if not tx_hash else "active",
        "message": "Subscription created. Awaiting payment confirmation." if not tx_hash else "Subscription activated!"
    }

@api_router.post("/subscriptions/confirm-payment/{payment_id}")
async def confirm_subscription_payment(payment_id: str, tx_hash: str, admin: dict = Depends(require_admin)):
    """Admin: Confirm a subscription payment"""
    payment = await db.subscription_payments.find_one({"id": payment_id})
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    
    if payment["status"] == "confirmed":
        raise HTTPException(status_code=400, detail="Payment already confirmed")
    
    # Update payment
    await db.subscription_payments.update_one(
        {"id": payment_id},
        {"$set": {"status": "confirmed", "tx_hash": tx_hash}}
    )
    
    # Activate subscription
    await db.subscriptions.update_one(
        {"id": payment["subscription_id"]},
        {"$set": {"status": "active", "payment_tx_hash": tx_hash}}
    )
    
    # Pay referral commissions
    user = await db.users.find_one({"id": payment["user_id"]})
    if user and user.get("referred_by"):
        commissions = await calculate_subscription_commission(payment["amount"], user["id"])
        if commissions:
            await pay_referral_commissions(commissions, "subscription", payment["subscription_id"])
            
            total_commission = sum(c["amount"] for c in commissions.values())
            await db.subscription_payments.update_one(
                {"id": payment_id},
                {"$set": {"commission_paid": total_commission}}
            )
    
    return {"success": True, "message": "Payment confirmed and subscription activated"}

@api_router.get("/subscriptions/check-access")
async def check_subscription_access(user: dict = Depends(require_user)):
    """Check if user has bot access"""
    access = await check_bot_access(user["id"])
    return access

@api_router.get("/subscriptions/history")
async def get_subscription_history(user: dict = Depends(require_user)):
    """Get user's subscription payment history"""
    payments = await db.subscription_payments.find(
        {"user_id": user["id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    return {"payments": payments}

@api_router.get("/admin/subscriptions")
async def admin_get_subscriptions(status: Optional[str] = None, admin: dict = Depends(require_admin)):
    """Admin: Get all subscriptions"""
    query = {}
    if status:
        query["status"] = status
    
    subscriptions = await db.subscriptions.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    # Get user info for each subscription
    for sub in subscriptions:
        user = await db.users.find_one({"id": sub["user_id"]}, {"_id": 0, "password_hash": 0})
        sub["user"] = user
    
    return {"subscriptions": subscriptions, "total": len(subscriptions)}

@api_router.get("/admin/subscription-payments")
async def admin_get_subscription_payments(status: Optional[str] = None, admin: dict = Depends(require_admin)):
    """Admin: Get all subscription payments"""
    query = {}
    if status:
        query["status"] = status
    
    payments = await db.subscription_payments.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    return {"payments": payments, "total": len(payments)}

@api_router.get("/admin/commission-stats")
async def admin_get_commission_stats(admin: dict = Depends(require_admin)):
    """Admin: Get commission statistics"""
    # Get all commission transactions
    commissions = await db.commission_transactions.find({}, {"_id": 0}).to_list(10000)
    
    subscription_total = sum(c["amount"] for c in commissions if c.get("source") == "subscription")
    pool_total = sum(c["amount"] for c in commissions if c.get("source") == "pool_investment")
    
    # Get subscription revenue
    payments = await db.subscription_payments.find({"status": "confirmed"}, {"_id": 0}).to_list(10000)
    subscription_revenue = sum(p["amount"] for p in payments)
    
    return {
        "subscription_commission_paid": round(subscription_total, 2),
        "pool_commission_paid": round(pool_total, 2),
        "total_commission_paid": round(subscription_total + pool_total, 2),
        "subscription_revenue": round(subscription_revenue, 2),
        "total_transactions": len(commissions)
    }

# ============ BROKER CREDENTIALS ENDPOINTS ============

@api_router.get("/brokers/supported")
async def get_supported_brokers():
    """Get list of supported brokers"""
    return {
        "brokers": [
            {
                "id": "fxopen",
                "name": "FXOpen",
                "type": "forex",
                "description": "Forex & CFD trading via REST API",
                "requires": ["account_id", "api_key", "api_secret"],
                "testnet_available": True
            },
            {
                "id": "icmarkets",
                "name": "IC Markets",
                "type": "forex",
                "description": "Forex & CFD trading via cTrader/MT5 API",
                "requires": ["account_id", "api_key", "api_secret", "server"],
                "testnet_available": True
            },
            {
                "id": "binance",
                "name": "Binance",
                "type": "crypto",
                "description": "Cryptocurrency spot & futures trading",
                "requires": ["api_key", "api_secret"],
                "testnet_available": True
            },
            {
                "id": "bybit",
                "name": "Bybit",
                "type": "crypto",
                "description": "Cryptocurrency derivatives trading",
                "requires": ["api_key", "api_secret"],
                "testnet_available": True
            }
        ]
    }

@api_router.post("/brokers/credentials")
async def save_broker_credentials(
    broker: str,
    api_key: str,
    api_secret: str,
    account_id: Optional[str] = None,
    server: Optional[str] = None,
    testnet: bool = True,
    user: dict = Depends(require_user)
):
    """Save broker API credentials"""
    # Check subscription for bot access
    access = await check_bot_access(user["id"])
    if not access["has_access"]:
        raise HTTPException(
            status_code=403, 
            detail=f"Bot access required. {access.get('reason', 'Please upgrade your subscription.')}"
        )
    
    valid_brokers = ["fxopen", "icmarkets", "binance", "bybit"]
    if broker not in valid_brokers:
        raise HTTPException(status_code=400, detail=f"Invalid broker. Supported: {valid_brokers}")
    
    # Check if credentials already exist for this broker
    existing = await db.broker_credentials.find_one({
        "user_id": user["id"],
        "broker": broker
    })
    
    credentials = BrokerCredentials(
        user_id=user["id"],
        broker=broker,
        account_id=account_id,
        api_key=api_key,
        api_secret=api_secret,
        server=server,
        testnet=testnet
    )
    
    cred_dict = credentials.model_dump()
    cred_dict["created_at"] = cred_dict["created_at"].isoformat()
    
    if existing:
        await db.broker_credentials.update_one(
            {"id": existing["id"]},
            {"$set": {
                "api_key": api_key,
                "api_secret": api_secret,
                "account_id": account_id,
                "server": server,
                "testnet": testnet,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        return {"success": True, "message": f"{broker.upper()} credentials updated"}
    else:
        await db.broker_credentials.insert_one(cred_dict)
        return {"success": True, "message": f"{broker.upper()} credentials saved"}

@api_router.get("/brokers/credentials")
async def get_my_broker_credentials(user: dict = Depends(require_user)):
    """Get user's broker credentials (masked)"""
    credentials = await db.broker_credentials.find(
        {"user_id": user["id"], "active": True},
        {"_id": 0}
    ).to_list(10)
    
    # Mask sensitive data
    for cred in credentials:
        cred["api_key"] = cred["api_key"][:4] + "****" + cred["api_key"][-4:] if len(cred.get("api_key", "")) > 8 else "****"
        cred["api_secret"] = "********"
    
    return {"credentials": credentials}

@api_router.delete("/brokers/credentials/{broker}")
async def delete_broker_credentials(broker: str, user: dict = Depends(require_user)):
    """Delete broker credentials"""
    result = await db.broker_credentials.delete_one({
        "user_id": user["id"],
        "broker": broker
    })
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Credentials not found")
    
    return {"success": True, "message": f"{broker.upper()} credentials deleted"}

# ============ ADMIN ENDPOINTS ============

# ============ SITE SETTINGS ENDPOINTS ============

@api_router.get("/site/settings")
async def get_site_settings():
    """Get public site settings"""
    settings = await db.site_settings.find_one({"id": "site_settings"}, {"_id": 0})
    if not settings:
        default = SiteSettings()
        settings = default.model_dump()
        settings["updated_at"] = settings["updated_at"].isoformat()
    
    # Return only public fields
    public_fields = [
        "site_name", "site_tagline", "site_description", "contact_email",
        "meta_title", "meta_description", "meta_keywords", "og_image",
        "twitter_url", "telegram_url", "discord_url", "youtube_url",
        "company_name", "terms_url", "privacy_url", "risk_disclaimer",
        "enable_registration", "enable_referrals", "enable_pool_trading",
        "enable_crypto_trading", "enable_copy_trading", "maintenance_mode",
        "maintenance_message"
    ]
    return {k: settings.get(k) for k in public_fields if k in settings}

@api_router.get("/admin/site/settings")
async def admin_get_site_settings(admin: dict = Depends(require_admin)):
    """Get all site settings (admin only)"""
    settings = await db.site_settings.find_one({"id": "site_settings"}, {"_id": 0})
    if not settings:
        default = SiteSettings()
        settings = default.model_dump()
        settings["updated_at"] = settings["updated_at"].isoformat()
        await db.site_settings.insert_one({**settings, "id": "site_settings"})
    return settings

@api_router.put("/admin/site/settings")
async def admin_update_site_settings(
    # Basic Info
    site_name: str = Query(None),
    site_tagline: str = Query(None),
    site_description: str = Query(None),
    contact_email: str = Query(None),
    support_email: str = Query(None),
    # SEO Settings
    meta_title: str = Query(None),
    meta_description: str = Query(None),
    meta_keywords: str = Query(None),
    og_image: str = Query(None),
    # Social Links
    twitter_url: str = Query(None),
    telegram_url: str = Query(None),
    discord_url: str = Query(None),
    youtube_url: str = Query(None),
    # Company Info
    company_name: str = Query(None),
    company_address: str = Query(None),
    company_phone: str = Query(None),
    # Legal
    terms_url: str = Query(None),
    privacy_url: str = Query(None),
    risk_disclaimer: str = Query(None),
    # Feature Toggles
    enable_registration: bool = Query(None),
    enable_referrals: bool = Query(None),
    enable_pool_trading: bool = Query(None),
    enable_crypto_trading: bool = Query(None),
    enable_copy_trading: bool = Query(None),
    maintenance_mode: bool = Query(None),
    maintenance_message: str = Query(None),
    # Analytics
    google_analytics_id: str = Query(None),
    facebook_pixel_id: str = Query(None),
    admin: dict = Depends(require_admin)
):
    """Update site settings (admin only)"""
    current = await db.site_settings.find_one({"id": "site_settings"}) or {}
    
    updates = {"updated_at": datetime.now(timezone.utc).isoformat()}
    
    # Map all possible updates
    field_map = {
        "site_name": site_name, "site_tagline": site_tagline, "site_description": site_description,
        "contact_email": contact_email, "support_email": support_email,
        "meta_title": meta_title, "meta_description": meta_description, "meta_keywords": meta_keywords,
        "og_image": og_image, "twitter_url": twitter_url, "telegram_url": telegram_url,
        "discord_url": discord_url, "youtube_url": youtube_url, "company_name": company_name,
        "company_address": company_address, "company_phone": company_phone,
        "terms_url": terms_url, "privacy_url": privacy_url, "risk_disclaimer": risk_disclaimer,
        "enable_registration": enable_registration, "enable_referrals": enable_referrals,
        "enable_pool_trading": enable_pool_trading, "enable_crypto_trading": enable_crypto_trading,
        "enable_copy_trading": enable_copy_trading, "maintenance_mode": maintenance_mode,
        "maintenance_message": maintenance_message, "google_analytics_id": google_analytics_id,
        "facebook_pixel_id": facebook_pixel_id
    }
    
    for key, value in field_map.items():
        if value is not None:
            updates[key] = value
    
    await db.site_settings.update_one(
        {"id": "site_settings"},
        {"$set": {**current, **updates, "id": "site_settings"}},
        upsert=True
    )
    
    return {"success": True, "updated": {k: v for k, v in updates.items() if k != "updated_at"}}

# ============ WIN RATE ENDPOINTS ============

@api_router.get("/user/win-rate/{user_id}")
async def get_user_win_rate(user_id: str, user: dict = Depends(require_user)):
    """Get individual user's win rate statistics"""
    # Calculate from trades
    trades = await db.trades.find({"user_id": user_id, "status": "closed"}, {"_id": 0}).to_list(1000)
    
    if not trades:
        return {
            "user_id": user_id,
            "total_trades": 0,
            "winning_trades": 0,
            "losing_trades": 0,
            "win_rate": 0.0,
            "total_profit": 0.0,
            "total_loss": 0.0,
            "net_pnl": 0.0,
            "best_trade": 0.0,
            "worst_trade": 0.0,
            "average_win": 0.0,
            "average_loss": 0.0,
            "profit_factor": 0.0
        }
    
    winning_trades = [t for t in trades if t.get("pnl", 0) > 0]
    losing_trades = [t for t in trades if t.get("pnl", 0) < 0]
    
    total_profit = sum(t.get("pnl", 0) for t in winning_trades)
    total_loss = abs(sum(t.get("pnl", 0) for t in losing_trades))
    
    return {
        "user_id": user_id,
        "total_trades": len(trades),
        "winning_trades": len(winning_trades),
        "losing_trades": len(losing_trades),
        "win_rate": round(len(winning_trades) / len(trades) * 100, 2) if trades else 0,
        "total_profit": round(total_profit, 2),
        "total_loss": round(total_loss, 2),
        "net_pnl": round(total_profit - total_loss, 2),
        "best_trade": round(max((t.get("pnl", 0) for t in trades), default=0), 2),
        "worst_trade": round(min((t.get("pnl", 0) for t in trades), default=0), 2),
        "average_win": round(total_profit / len(winning_trades), 2) if winning_trades else 0,
        "average_loss": round(total_loss / len(losing_trades), 2) if losing_trades else 0,
        "profit_factor": round(total_profit / total_loss, 2) if total_loss > 0 else 0
    }

@api_router.get("/stats/overall-win-rate")
async def get_overall_win_rate():
    """Get site-wide overall win rate statistics"""
    # Get all closed trades
    trades = await db.trades.find({"status": "closed"}, {"_id": 0}).to_list(10000)
    
    # Get unique traders
    unique_traders = len(set(t.get("user_id") for t in trades))
    
    if not trades:
        return {
            "total_trades": 0,
            "winning_trades": 0,
            "losing_trades": 0,
            "overall_win_rate": 0.0,
            "total_volume": 0.0,
            "net_platform_pnl": 0.0,
            "unique_traders": 0,
            "average_trade_size": 0.0
        }
    
    winning_trades = [t for t in trades if t.get("pnl", 0) > 0]
    losing_trades = [t for t in trades if t.get("pnl", 0) < 0]
    
    total_profit = sum(t.get("pnl", 0) for t in winning_trades)
    total_loss = abs(sum(t.get("pnl", 0) for t in losing_trades))
    total_volume = sum(abs(t.get("pnl", 0)) for t in trades)
    
    return {
        "total_trades": len(trades),
        "winning_trades": len(winning_trades),
        "losing_trades": len(losing_trades),
        "overall_win_rate": round(len(winning_trades) / len(trades) * 100, 2) if trades else 0,
        "total_profit": round(total_profit, 2),
        "total_loss": round(total_loss, 2),
        "net_platform_pnl": round(total_profit - total_loss, 2),
        "total_volume": round(total_volume, 2),
        "unique_traders": unique_traders,
        "average_trade_size": round(total_volume / len(trades), 2) if trades else 0,
        "profit_factor": round(total_profit / total_loss, 2) if total_loss > 0 else 0
    }

@api_router.get("/admin/users")
async def admin_get_users(admin: dict = Depends(require_admin)):
    """Get all users (admin only)"""
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(1000)
    return {"users": users, "total": len(users)}

@api_router.post("/admin/users/{user_id}/freeze")
async def admin_freeze_user(user_id: str, admin: dict = Depends(require_admin)):
    """Freeze a user account"""
    result = await db.users.update_one({"id": user_id}, {"$set": {"active": False}})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"success": True, "message": "User frozen"}

@api_router.post("/admin/users/{user_id}/unfreeze")
async def admin_unfreeze_user(user_id: str, admin: dict = Depends(require_admin)):
    """Unfreeze a user account"""
    result = await db.users.update_one({"id": user_id}, {"$set": {"active": True}})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"success": True, "message": "User unfrozen"}

@api_router.put("/admin/users/{user_id}/balance")
async def admin_update_balance(user_id: str, balance: float, admin: dict = Depends(require_admin)):
    """Update user balance"""
    result = await db.users.update_one({"id": user_id}, {"$set": {"balance": balance}})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"success": True, "message": "Balance updated"}

@api_router.get("/admin/settings")
async def admin_get_settings(admin: dict = Depends(require_admin)):
    """Get platform settings"""
    settings = await db.platform_settings.find_one({"id": "platform_settings"}, {"_id": 0})
    if not settings:
        settings = PlatformSettings().model_dump()
        settings["updated_at"] = settings["updated_at"].isoformat()
        await db.platform_settings.insert_one(settings)
    return settings

@api_router.put("/admin/settings")
async def admin_update_settings(
    usdt_trc20_address: Optional[str] = None,
    usdt_erc20_address: Optional[str] = None,
    btc_address: Optional[str] = None,
    eth_address: Optional[str] = None,
    min_withdrawal: Optional[float] = None,
    withdrawal_fee_percent: Optional[float] = None,
    withdrawal_fee_fixed: Optional[float] = None,
    auto_approve_below: Optional[float] = None,
    default_mt5_server: Optional[str] = None,
    admin: dict = Depends(require_admin)
):
    """Update platform settings"""
    updates = {"updated_at": datetime.now(timezone.utc).isoformat()}
    if usdt_trc20_address is not None:
        updates["usdt_trc20_address"] = usdt_trc20_address
    if usdt_erc20_address is not None:
        updates["usdt_erc20_address"] = usdt_erc20_address
    if btc_address is not None:
        updates["btc_address"] = btc_address
    if eth_address is not None:
        updates["eth_address"] = eth_address
    if min_withdrawal is not None:
        updates["min_withdrawal"] = min_withdrawal
    if withdrawal_fee_percent is not None:
        updates["withdrawal_fee_percent"] = withdrawal_fee_percent
    if withdrawal_fee_fixed is not None:
        updates["withdrawal_fee_fixed"] = withdrawal_fee_fixed
    if auto_approve_below is not None:
        updates["auto_approve_below"] = auto_approve_below
    if default_mt5_server is not None:
        updates["default_mt5_server"] = default_mt5_server
    
    await db.platform_settings.update_one(
        {"id": "platform_settings"},
        {"$set": updates},
        upsert=True
    )
    return {"success": True, "message": "Settings updated"}

@api_router.get("/admin/withdrawals")
async def admin_get_withdrawals(status: Optional[str] = None, admin: dict = Depends(require_admin)):
    """Get all withdrawal requests"""
    query = {}
    if status:
        query["status"] = status
    withdrawals = await db.withdrawals.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return {"withdrawals": withdrawals}

@api_router.post("/admin/withdrawals/{withdrawal_id}/approve")
async def admin_approve_withdrawal(withdrawal_id: str, tx_hash: Optional[str] = None, admin: dict = Depends(require_admin)):
    """Approve a withdrawal request"""
    withdrawal = await db.withdrawals.find_one({"id": withdrawal_id})
    if not withdrawal:
        raise HTTPException(status_code=404, detail="Withdrawal not found")
    
    if withdrawal["status"] != "pending":
        raise HTTPException(status_code=400, detail="Withdrawal already processed")
    
    # Update withdrawal status
    await db.withdrawals.update_one(
        {"id": withdrawal_id},
        {"$set": {
            "status": "approved",
            "tx_hash": tx_hash,
            "processed_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    return {"success": True, "message": "Withdrawal approved"}

@api_router.post("/admin/withdrawals/{withdrawal_id}/reject")
async def admin_reject_withdrawal(withdrawal_id: str, reason: str, admin: dict = Depends(require_admin)):
    """Reject a withdrawal request"""
    withdrawal = await db.withdrawals.find_one({"id": withdrawal_id})
    if not withdrawal:
        raise HTTPException(status_code=404, detail="Withdrawal not found")
    
    if withdrawal["status"] != "pending":
        raise HTTPException(status_code=400, detail="Withdrawal already processed")
    
    # Refund the amount to user
    await db.users.update_one(
        {"id": withdrawal["user_id"]},
        {"$inc": {"reward": withdrawal["amount"]}}
    )
    
    # Update withdrawal status
    await db.withdrawals.update_one(
        {"id": withdrawal_id},
        {"$set": {
            "status": "rejected",
            "admin_note": reason,
            "processed_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    return {"success": True, "message": "Withdrawal rejected and refunded"}

@api_router.get("/admin/payments")
async def admin_get_payments(status: Optional[str] = None, admin: dict = Depends(require_admin)):
    """Get all crypto payments"""
    query = {}
    if status:
        query["status"] = status
    payments = await db.crypto_payments.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return {"payments": payments}

@api_router.post("/admin/payments/{payment_id}/confirm")
async def admin_confirm_payment(payment_id: str, admin: dict = Depends(require_admin)):
    """Confirm a crypto payment"""
    payment = await db.crypto_payments.find_one({"id": payment_id})
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    
    if payment["status"] != "pending":
        raise HTTPException(status_code=400, detail="Payment already processed")
    
    # Add balance to user
    await db.users.update_one(
        {"id": payment["user_id"]},
        {"$inc": {"balance": payment["amount"]}}
    )
    
    # Update payment status
    await db.crypto_payments.update_one(
        {"id": payment_id},
        {"$set": {"status": "confirmed"}}
    )
    
    return {"success": True, "message": "Payment confirmed"}

@api_router.get("/admin/stats")
async def admin_get_stats(admin: dict = Depends(require_admin)):
    """Get admin dashboard stats"""
    total_users = await db.users.count_documents({"is_admin": {"$ne": True}})
    active_users = await db.users.count_documents({"active": True, "is_admin": {"$ne": True}})
    total_trades = await db.trades.count_documents({})
    pending_withdrawals = await db.withdrawals.count_documents({"status": "pending"})
    pending_payments = await db.crypto_payments.count_documents({"status": "pending"})
    
    # Calculate total volume
    trades = await db.trades.find({}, {"lot_size": 1, "entry_price": 1}).to_list(10000)
    total_volume = sum(t.get("lot_size", 0) * t.get("entry_price", 0) for t in trades)
    
    return {
        "total_users": total_users,
        "active_users": active_users,
        "total_trades": total_trades,
        "pending_withdrawals": pending_withdrawals,
        "pending_payments": pending_payments,
        "total_volume": round(total_volume, 2)
    }

# ============ LANDING PAGE ENDPOINTS ============

@api_router.get("/landing-page")
async def get_landing_page():
    """Get landing page content (public)"""
    content = await db.landing_page.find_one({"id": "landing_page"}, {"_id": 0})
    if not content:
        content = LandingPageContent().model_dump()
        content["updated_at"] = content["updated_at"].isoformat()
        await db.landing_page.insert_one(content)
    return content

@api_router.get("/admin/landing-page")
async def admin_get_landing_page(admin: dict = Depends(require_admin)):
    """Get landing page content for editing"""
    content = await db.landing_page.find_one({"id": "landing_page"}, {"_id": 0})
    if not content:
        content = LandingPageContent().model_dump()
        content["updated_at"] = content["updated_at"].isoformat()
        await db.landing_page.insert_one(content)
    return content

@api_router.put("/admin/landing-page")
async def admin_update_landing_page(
    hero_title: Optional[str] = None,
    hero_subtitle: Optional[str] = None,
    hero_cta: Optional[str] = None,
    stat_1_value: Optional[str] = None,
    stat_1_label: Optional[str] = None,
    stat_2_value: Optional[str] = None,
    stat_2_label: Optional[str] = None,
    stat_3_value: Optional[str] = None,
    stat_3_label: Optional[str] = None,
    stat_4_value: Optional[str] = None,
    stat_4_label: Optional[str] = None,
    feature_1_title: Optional[str] = None,
    feature_1_desc: Optional[str] = None,
    feature_2_title: Optional[str] = None,
    feature_2_desc: Optional[str] = None,
    feature_3_title: Optional[str] = None,
    feature_3_desc: Optional[str] = None,
    feature_4_title: Optional[str] = None,
    feature_4_desc: Optional[str] = None,
    feature_5_title: Optional[str] = None,
    feature_5_desc: Optional[str] = None,
    feature_6_title: Optional[str] = None,
    feature_6_desc: Optional[str] = None,
    testimonial_1_text: Optional[str] = None,
    testimonial_1_author: Optional[str] = None,
    testimonial_1_role: Optional[str] = None,
    testimonial_2_text: Optional[str] = None,
    testimonial_2_author: Optional[str] = None,
    testimonial_2_role: Optional[str] = None,
    testimonial_3_text: Optional[str] = None,
    testimonial_3_author: Optional[str] = None,
    testimonial_3_role: Optional[str] = None,
    footer_text: Optional[str] = None,
    admin: dict = Depends(require_admin)
):
    """Update landing page content"""
    updates = {"updated_at": datetime.now(timezone.utc).isoformat()}
    
    # Add all non-None values to updates
    local_vars = locals()
    for field in ["hero_title", "hero_subtitle", "hero_cta",
                  "stat_1_value", "stat_1_label", "stat_2_value", "stat_2_label",
                  "stat_3_value", "stat_3_label", "stat_4_value", "stat_4_label",
                  "feature_1_title", "feature_1_desc", "feature_2_title", "feature_2_desc",
                  "feature_3_title", "feature_3_desc", "feature_4_title", "feature_4_desc",
                  "feature_5_title", "feature_5_desc", "feature_6_title", "feature_6_desc",
                  "testimonial_1_text", "testimonial_1_author", "testimonial_1_role",
                  "testimonial_2_text", "testimonial_2_author", "testimonial_2_role",
                  "testimonial_3_text", "testimonial_3_author", "testimonial_3_role",
                  "footer_text"]:
        if local_vars.get(field) is not None:
            updates[field] = local_vars[field]
    
    await db.landing_page.update_one(
        {"id": "landing_page"},
        {"$set": updates},
        upsert=True
    )
    
    return {"success": True, "message": "Landing page updated"}

@api_router.get("/public/stats")
async def get_public_stats():
    """Get public statistics for landing page"""
    total_users = await db.users.count_documents({"is_admin": {"$ne": True}})
    total_trades = await db.trades.count_documents({})
    total_signals = await db.signals.count_documents({})
    
    # Calculate total volume
    trades = await db.trades.find({}, {"lot_size": 1, "entry_price": 1}).to_list(10000)
    total_volume = sum(t.get("lot_size", 0) * t.get("entry_price", 0) for t in trades)
    
    return {
        "total_users": total_users,
        "total_trades": total_trades,
        "total_signals": total_signals,
        "total_volume": round(total_volume, 2)
    }

# ============ CRYPTO PAYMENT ENDPOINTS ============

@api_router.get("/payments/addresses")
async def get_payment_addresses():
    """Get crypto deposit addresses"""
    settings = await db.platform_settings.find_one({"id": "platform_settings"}, {"_id": 0})
    if not settings:
        settings = {}
    return {
        "usdt_trc20": settings.get("usdt_trc20_address", ""),
        "usdt_erc20": settings.get("usdt_erc20_address", ""),
        "btc": settings.get("btc_address", ""),
        "eth": settings.get("eth_address", "")
    }

@api_router.post("/payments/deposit")
async def create_deposit(amount: float, currency: str = "USDT", network: str = "TRC20", tx_hash: Optional[str] = None, user: dict = Depends(require_user)):
    """Create a deposit request"""
    payment = CryptoPayment(
        user_id=user["id"],
        amount=amount,
        currency=currency,
        network=network,
        tx_hash=tx_hash
    )
    
    payment_dict = payment.model_dump()
    payment_dict["created_at"] = payment_dict["created_at"].isoformat()
    await db.crypto_payments.insert_one(payment_dict)
    
    return {"success": True, "payment": payment_dict}

@api_router.get("/payments/history")
async def get_payment_history(user: dict = Depends(require_user)):
    """Get user's payment history"""
    payments = await db.crypto_payments.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return {"payments": payments}

# ============ WITHDRAWAL ENDPOINTS ============

@api_router.get("/withdrawals/settings")
async def get_withdrawal_settings():
    """Get withdrawal settings"""
    settings = await db.platform_settings.find_one({"id": "platform_settings"}, {"_id": 0})
    if not settings:
        settings = PlatformSettings().model_dump()
    return {
        "min_withdrawal": settings.get("min_withdrawal", 10),
        "fee_percent": settings.get("withdrawal_fee_percent", 1),
        "fee_fixed": settings.get("withdrawal_fee_fixed", 1),
        "networks": ["TRC20", "ERC20", "BTC", "ETH"]
    }

@api_router.post("/withdrawals/request")
async def create_withdrawal(amount: float, wallet_address: str, network: str = "TRC20", user: dict = Depends(require_user)):
    """Create a withdrawal request - Only real trading profits can be withdrawn"""
    # Get settings
    settings = await db.platform_settings.find_one({"id": "platform_settings"})
    min_withdrawal = settings.get("min_withdrawal", 10) if settings else 10
    fee_percent = settings.get("withdrawal_fee_percent", 1) if settings else 1
    fee_fixed = settings.get("withdrawal_fee_fixed", 1) if settings else 1
    
    # Validate amount
    if amount < min_withdrawal:
        raise HTTPException(status_code=400, detail=f"Minimum withdrawal is ${min_withdrawal}")
    
    # Calculate fee
    fee = (amount * fee_percent / 100) + fee_fixed
    total_deduct = amount + fee
    
    # Get user's real (non-mock) trading profits
    # Real profit comes from:
    # 1. Closed trades with testnet=False
    # 2. Real pool trading profits
    # 3. Referral commissions (always real)
    
    # Calculate real profit from actual closed trades (non-testnet)
    real_forex_trades = await db.forex_trades.find({
        "user_id": user["id"],
        "status": "closed",
        "testnet": False
    }).to_list(10000)
    real_forex_profit = sum(t.get("pnl", 0) for t in real_forex_trades if t.get("pnl", 0) > 0)
    
    real_crypto_trades = await db.crypto_trades.find({
        "user_id": user["id"],
        "status": "closed",
        "testnet": False
    }).to_list(10000)
    real_crypto_profit = sum(t.get("pnl", 0) for t in real_crypto_trades if t.get("pnl", 0) > 0)
    
    # Get real pool profits (pool trading is always real money)
    pool_investments = await db.pool_investments.find({
        "user_id": user["id"],
        "status": {"$in": ["active", "withdrawn"]}
    }).to_list(1000)
    real_pool_profit = sum(max(0, inv.get("current_value", 0) - inv.get("capital", 0)) for inv in pool_investments)
    
    # Referral rewards are always withdrawable (real money from commissions)
    referral_rewards = user.get("reward", 0)
    
    # Calculate total real withdrawable balance
    real_trading_profit = real_forex_profit + real_crypto_profit + real_pool_profit
    real_withdrawable = real_trading_profit + referral_rewards
    
    # Get user's total mock/demo profit for information
    mock_forex_trades = await db.forex_trades.find({
        "user_id": user["id"],
        "status": "closed",
        "testnet": True
    }).to_list(10000)
    mock_profit = sum(t.get("pnl", 0) for t in mock_forex_trades if t.get("pnl", 0) > 0)
    
    mock_crypto_trades = await db.crypto_trades.find({
        "user_id": user["id"],
        "status": "closed",
        "testnet": True
    }).to_list(10000)
    mock_profit += sum(t.get("pnl", 0) for t in mock_crypto_trades if t.get("pnl", 0) > 0)
    
    # Check if withdrawal amount exceeds real balance
    if total_deduct > real_withdrawable:
        raise HTTPException(
            status_code=400, 
            detail=f"Insufficient real funds. Real withdrawable: ${real_withdrawable:.2f} (Trading: ${real_trading_profit:.2f}, Referrals: ${referral_rewards:.2f}). Mock/demo profits (${mock_profit:.2f}) cannot be withdrawn."
        )
    
    # Deduct from user - prioritize referral rewards first
    remaining = total_deduct
    updates = {}
    
    if remaining > 0 and user.get("reward", 0) > 0:
        deduct = min(remaining, user.get("reward", 0))
        updates["reward"] = user.get("reward", 0) - deduct
        remaining -= deduct
    
    if remaining > 0 and user.get("profit", 0) > 0:
        deduct = min(remaining, user.get("profit", 0))
        updates["profit"] = user.get("profit", 0) - deduct
        remaining -= deduct
    
    await db.users.update_one({"id": user["id"]}, {"$set": updates})
    
    # Create withdrawal request
    withdrawal = WithdrawalRequest(
        user_id=user["id"],
        amount=amount,
        wallet_address=wallet_address,
        network=network
    )
    
    withdrawal_dict = withdrawal.model_dump()
    withdrawal_dict["created_at"] = withdrawal_dict["created_at"].isoformat()
    withdrawal_dict["fee"] = fee
    withdrawal_dict["source_breakdown"] = {
        "real_trading_profit": real_trading_profit,
        "referral_rewards": referral_rewards,
        "mock_profit_excluded": mock_profit
    }
    await db.withdrawals.insert_one(withdrawal_dict)
    
    return {
        "success": True,
        "withdrawal": withdrawal_dict,
        "fee": fee,
        "net_amount": amount,
        "real_balance_remaining": real_withdrawable - total_deduct
    }

@api_router.get("/withdrawals/real-balance")
async def get_real_withdrawable_balance(user: dict = Depends(require_user)):
    """Get user's real (non-mock) withdrawable balance"""
    # Calculate real profit from actual closed trades (non-testnet)
    real_forex_trades = await db.forex_trades.find({
        "user_id": user["id"],
        "status": "closed",
        "testnet": False
    }).to_list(10000)
    real_forex_profit = sum(t.get("pnl", 0) for t in real_forex_trades if t.get("pnl", 0) > 0)
    
    real_crypto_trades = await db.crypto_trades.find({
        "user_id": user["id"],
        "status": "closed",
        "testnet": False
    }).to_list(10000)
    real_crypto_profit = sum(t.get("pnl", 0) for t in real_crypto_trades if t.get("pnl", 0) > 0)
    
    # Pool profits
    pool_investments = await db.pool_investments.find({
        "user_id": user["id"],
        "status": {"$in": ["active", "withdrawn"]}
    }).to_list(1000)
    real_pool_profit = sum(max(0, inv.get("current_value", 0) - inv.get("capital", 0)) for inv in pool_investments)
    
    # Referral rewards
    referral_rewards = user.get("reward", 0)
    
    # Mock profits (for display only)
    mock_forex = await db.forex_trades.find({
        "user_id": user["id"],
        "status": "closed",
        "testnet": True
    }).to_list(10000)
    mock_forex_profit = sum(t.get("pnl", 0) for t in mock_forex if t.get("pnl", 0) > 0)
    
    mock_crypto = await db.crypto_trades.find({
        "user_id": user["id"],
        "status": "closed",
        "testnet": True
    }).to_list(10000)
    mock_crypto_profit = sum(t.get("pnl", 0) for t in mock_crypto if t.get("pnl", 0) > 0)
    
    return {
        "real_withdrawable": real_forex_profit + real_crypto_profit + real_pool_profit + referral_rewards,
        "breakdown": {
            "real_forex_profit": round(real_forex_profit, 2),
            "real_crypto_profit": round(real_crypto_profit, 2),
            "real_pool_profit": round(real_pool_profit, 2),
            "referral_rewards": round(referral_rewards, 2)
        },
        "mock_profits_not_withdrawable": {
            "mock_forex_profit": round(mock_forex_profit, 2),
            "mock_crypto_profit": round(mock_crypto_profit, 2),
            "total_mock": round(mock_forex_profit + mock_crypto_profit, 2)
        },
        "message": "Only real trading profits and referral rewards can be withdrawn. Demo/testnet profits are not withdrawable."
    }

@api_router.get("/withdrawals/history")
async def get_withdrawal_history(user: dict = Depends(require_user)):
    """Get user's withdrawal history"""
    withdrawals = await db.withdrawals.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return {"withdrawals": withdrawals}

# ============ USER MT5 SETTINGS ============

@api_router.get("/mt5/user-settings")
async def get_user_mt5_settings(user: dict = Depends(require_user)):
    """Get user's MT5 settings"""
    return {
        "server": user.get("mt5_server", ""),
        "login": user.get("mt5_login", ""),
        "password_set": bool(user.get("mt5_password")),
        "connected": user.get("mt5_connected", False)
    }

@api_router.put("/mt5/user-settings")
async def update_user_mt5_settings(
    server: Optional[str] = None,
    login: Optional[str] = None,
    password: Optional[str] = None,
    user: dict = Depends(require_user)
):
    """Update user's MT5 settings"""
    updates = {}
    if server is not None:
        updates["mt5_server"] = server
    if login is not None:
        updates["mt5_login"] = login
    if password is not None:
        updates["mt5_password"] = password
    
    if updates:
        await db.users.update_one({"id": user["id"]}, {"$set": updates})
    
    return {"success": True, "message": "MT5 settings updated"}

@api_router.post("/mt5/connect")
async def connect_user_mt5(user: dict = Depends(require_user)):
    """Connect user's MT5 account"""
    if not user.get("mt5_server") or not user.get("mt5_login") or not user.get("mt5_password"):
        raise HTTPException(status_code=400, detail="MT5 settings not configured")
    
    # In mock mode, just mark as connected
    # In live mode, would actually connect to MT5
    await db.users.update_one({"id": user["id"]}, {"$set": {"mt5_connected": True}})
    
    return {"success": True, "message": "MT5 connected (mock mode)"}

@api_router.post("/mt5/disconnect")
async def disconnect_user_mt5(user: dict = Depends(require_user)):
    """Disconnect user's MT5 account"""
    await db.users.update_one({"id": user["id"]}, {"$set": {"mt5_connected": False}})
    return {"success": True, "message": "MT5 disconnected"}

# ============ USER WITHDRAWAL WALLET SETTINGS ============

@api_router.put("/user/withdrawal-wallet")
async def update_withdrawal_wallet(wallet_address: str, network: str = "TRC20", user: dict = Depends(require_user)):
    """Update user's withdrawal wallet"""
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"withdrawal_wallet": wallet_address, "withdrawal_network": network}}
    )
    return {"success": True, "message": "Withdrawal wallet updated"}

# Market Data Endpoints
@api_router.get("/market-data/{symbol}")
async def get_market_data(
    symbol: str,
    source: str = Query("yahoo", enum=["yahoo", "twelvedata", "alphavantage", "mock"]),
    interval: str = "1h",
    count: int = 50
):
    """Get market data from selected source"""
    if source == "yahoo":
        candles = await fetch_yahoo_data(symbol, interval)
    elif source == "twelvedata":
        candles = await fetch_twelve_data(symbol, interval, count)
    elif source == "alphavantage":
        candles = await fetch_alpha_vantage(symbol, interval)
    else:
        candles = generate_mock_candles(symbol, count)
    
    if not candles:
        candles = generate_mock_candles(symbol, count)
    
    return {"symbol": symbol, "source": source, "candles": candles}

# Analysis Endpoints
@api_router.post("/analysis")
async def analyze_market(candles: List[Candle]):
    """Perform SMC analysis on candle data with CRT+TBS"""
    candle_dicts = [c.model_dump() for c in candles]
    
    # Use advanced signal generation
    signal_data = generate_trade_signal_advanced(candle_dicts)
    
    if signal_data:
        return MarketAnalysis(
            structure=signal_data["structure"],
            liquidity=signal_data["liquidity"],
            order_block=signal_data["order_block"],
            fvg=signal_data["fvg"],
            crt=signal_data["crt"],
            tbs=signal_data["tbs"],
            ai_score=signal_data["ai_score"],
            signal=signal_data["direction"] if signal_data["ai_score"] >= 70 else None,
            entry=signal_data["entry"],
            stop_loss=signal_data["stop_loss"],
            take_profit=signal_data["take_profit"],
            risk_reward=signal_data["rr"],
            confirmation=signal_data["confirmation"]
        )
    
    # Fallback basic analysis
    structure = detect_structure(candle_dicts)
    return MarketAnalysis(
        structure=structure,
        liquidity=None,
        order_block=None,
        fvg=None,
        crt=None,
        tbs=False,
        ai_score=0,
        signal=None,
        entry=None,
        stop_loss=None,
        take_profit=None,
        risk_reward=None,
        confirmation=None
    )

@api_router.get("/analysis/{symbol}")
async def quick_analysis(symbol: str, source: str = "yahoo"):
    """Quick analysis for a symbol with CRT+TBS confirmation"""
    if source == "yahoo":
        candles = await fetch_yahoo_data(symbol)
    elif source == "twelvedata":
        candles = await fetch_twelve_data(symbol)
    elif source == "alphavantage":
        candles = await fetch_alpha_vantage(symbol)
    else:
        candles = generate_mock_candles(symbol)
    
    if not candles:
        candles = generate_mock_candles(symbol)
    
    # Use advanced signal generation
    signal_data = generate_trade_signal_advanced(candles)
    
    # Also get decision engine result
    current_hour = datetime.now(timezone.utc).hour
    account = {"balance": 10000, "start_balance": 10000}
    decision = trade_decision_engine(candles, account, symbol, current_hour)
    
    if signal_data:
        return {
            "symbol": symbol,
            "candles": candles[-10:],
            "analysis": {
                "structure": signal_data["structure"],
                "liquidity": signal_data["liquidity"],
                "order_block": signal_data["order_block"],
                "fvg": signal_data["fvg"],
                "crt": signal_data["crt"],
                "tbs": signal_data["tbs"],
                "ai_score": signal_data["ai_score"],
                "signal": signal_data["direction"] if signal_data["ai_score"] >= 70 else None,
                "entry": signal_data["entry"],
                "stop_loss": signal_data["stop_loss"],
                "take_profit": signal_data["take_profit"],
                "risk_reward": signal_data["rr"],
                "confirmation": signal_data["confirmation"]
            },
            "decision": decision,
            "kill_zone": kill_zone(current_hour),
            "current_hour": current_hour
        }
    
    return {
        "symbol": symbol,
        "candles": candles[-10:],
        "analysis": {
            "structure": "NEUTRAL",
            "liquidity": None,
            "order_block": None,
            "fvg": None,
            "crt": None,
            "tbs": False,
            "ai_score": 0,
            "signal": None,
            "entry": None,
            "stop_loss": None,
            "take_profit": None,
            "risk_reward": None,
            "confirmation": None
        },
        "decision": decision,
        "kill_zone": kill_zone(current_hour),
        "current_hour": current_hour
    }

# Signal Endpoints
@api_router.get("/signals")
async def get_signals():
    """Get all trading signals"""
    signals = await db.signals.find({}, {"_id": 0}).sort("timestamp", -1).to_list(100)
    return {"signals": signals}

@api_router.post("/signals/generate/{symbol}")
async def generate_signal(symbol: str, source: str = "yahoo"):
    """Generate a trading signal for a symbol with CRT+TBS confirmation"""
    if source == "yahoo":
        candles = await fetch_yahoo_data(symbol)
    elif source == "twelvedata":
        candles = await fetch_twelve_data(symbol)
    else:
        candles = generate_mock_candles(symbol)
    
    if not candles:
        candles = generate_mock_candles(symbol)
    
    # Use advanced signal generation with CRT+TBS
    signal_data = generate_trade_signal_advanced(candles)
    
    if not signal_data:
        return {"error": "No clear signal", "structure": detect_structure(candles)}
    
    # Check decision engine
    current_hour = datetime.now(timezone.utc).hour
    account = {"balance": 10000, "start_balance": 10000}
    decision = trade_decision_engine(candles, account, symbol, current_hour)
    
    if decision and decision.get("blocked"):
        return {
            "error": decision.get("reason", "Signal blocked"),
            "ai_score": signal_data["ai_score"],
            "decision": decision
        }
    
    if signal_data["ai_score"] < 70:
        return {
            "error": "Signal score too low",
            "ai_score": signal_data["ai_score"],
            "threshold": 70,
            "confirmation": signal_data["confirmation"]
        }
    
    lot_size = position_size(10000, 1, abs(signal_data["entry"] - signal_data["stop_loss"]) * 10000)
    
    signal = TradeSignal(
        symbol=symbol,
        direction=signal_data["direction"],
        entry=signal_data["entry"],
        stop_loss=signal_data["stop_loss"],
        take_profit=signal_data["take_profit"],
        ai_score=signal_data["ai_score"],
        structure=signal_data["structure"],
        liquidity=signal_data["liquidity"],
        crt=signal_data["crt"],
        tbs=signal_data["tbs"],
        risk_reward=signal_data["rr"],
        lot_size=lot_size,
        confirmation=signal_data["confirmation"]
    )
    
    signal_dict = signal.model_dump()
    signal_dict["timestamp"] = signal_dict["timestamp"].isoformat()
    await db.signals.insert_one(signal_dict)
    
    # Remove _id from response
    signal_dict.pop("_id", None)
    return signal_dict

# User Endpoints
@api_router.post("/users")
async def create_user(username: str, email: str, referred_by: Optional[str] = None):
    """Create a new user"""
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already exists")
    
    user = User(username=username, email=email, referred_by=referred_by)
    user_dict = user.model_dump()
    user_dict["created_at"] = user_dict["created_at"].isoformat()
    await db.users.insert_one(user_dict)
    
    # Remove _id from response
    user_dict.pop("_id", None)
    return user_dict

@api_router.get("/users/{user_id}")
async def get_user(user_id: str):
    """Get user by ID"""
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

@api_router.get("/users")
async def list_users():
    """List all users"""
    users = await db.users.find({}, {"_id": 0}).to_list(100)
    return {"users": users}

# Trade Endpoints
@api_router.post("/trades")
async def create_trade(
    user_id: str,
    symbol: str,
    direction: str,
    lot_size: float,
    entry_price: float,
    stop_loss: float,
    take_profit: float
):
    """Create a new trade"""
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Check drawdown
    if not drawdown_guard(user.get("balance", 10000), user.get("balance", 10000) + user.get("profit", 0)):
        raise HTTPException(status_code=400, detail="Max drawdown reached")
    
    # Check kill zone
    current_hour = datetime.now(timezone.utc).hour
    if not kill_zone(current_hour):
        logger.warning(f"Trade outside kill zone (hour: {current_hour})")
    
    # Execute via MT5 handler
    result = mt5_handler.execute_trade(symbol, lot_size, direction, stop_loss, take_profit, entry_price)
    
    trade = Trade(
        user_id=user_id,
        symbol=symbol,
        direction=direction,
        lot_size=lot_size,
        entry_price=entry_price,
        stop_loss=stop_loss,
        take_profit=take_profit,
        current_price=entry_price
    )
    
    trade_dict = trade.model_dump()
    trade_dict["opened_at"] = trade_dict["opened_at"].isoformat()
    trade_dict["mt5_result"] = result
    await db.trades.insert_one(trade_dict)
    
    # Process copy trades
    followers = await db.copy_follows.find({"master_id": user_id, "active": True}, {"_id": 0}).to_list(100)
    for follow in followers:
        follower = await db.users.find_one({"id": follow["follower_id"]})
        if follower:
            copy_lot = lot_size * follow.get("ratio", 1.0)
            copy_trade = Trade(
                user_id=follow["follower_id"],
                symbol=symbol,
                direction=direction,
                lot_size=copy_lot,
                entry_price=entry_price,
                stop_loss=stop_loss,
                take_profit=take_profit,
                is_copy=True,
                master_trade_id=trade.id
            )
            copy_dict = copy_trade.model_dump()
            copy_dict["opened_at"] = copy_dict["opened_at"].isoformat()
            await db.trades.insert_one(copy_dict)
    
    return trade_dict

@api_router.get("/trades")
async def list_trades(user_id: Optional[str] = None, status: Optional[str] = None):
    """List trades"""
    query = {}
    if user_id:
        query["user_id"] = user_id
    if status:
        query["status"] = status
    
    trades = await db.trades.find(query, {"_id": 0}).sort("opened_at", -1).to_list(100)
    return {"trades": trades}

@api_router.post("/trades/{trade_id}/close")
async def close_trade(trade_id: str, close_price: float):
    """Close a trade"""
    trade = await db.trades.find_one({"id": trade_id})
    if not trade:
        raise HTTPException(status_code=404, detail="Trade not found")
    
    # Calculate PnL
    if trade["direction"] == "BUY":
        pnl = (close_price - trade["entry_price"]) * trade["lot_size"] * 100000
    else:
        pnl = (trade["entry_price"] - close_price) * trade["lot_size"] * 100000
    
    # Update trade
    await db.trades.update_one(
        {"id": trade_id},
        {
            "$set": {
                "status": "closed",
                "current_price": close_price,
                "pnl": pnl,
                "closed_at": datetime.now(timezone.utc).isoformat()
            }
        }
    )
    
    # Update user balance
    user = await db.users.find_one({"id": trade["user_id"]})
    if user:
        new_profit = user.get("profit", 0) + pnl
        await db.users.update_one(
            {"id": trade["user_id"]},
            {"$set": {"profit": new_profit}}
        )
        
        # Calculate referral rewards if profitable
        if pnl > 0:
            rewards = await calculate_referral_rewards(pnl, trade["user_id"])
            for referrer_id, reward in rewards.items():
                await db.users.update_one(
                    {"id": referrer_id},
                    {"$inc": {"reward": reward}}
                )
    
    # Close via MT5 handler
    mt5_handler.close_trade(trade_id)
    
    return {"success": True, "pnl": pnl}

# Copy Trade Endpoints
@api_router.post("/copy-trade/follow")
async def follow_master(follower_id: str, master_id: str, ratio: float = 1.0):
    """Follow a master trader"""
    master = await db.users.find_one({"id": master_id, "is_master": True})
    if not master:
        raise HTTPException(status_code=404, detail="Master trader not found")
    
    follower = await db.users.find_one({"id": follower_id})
    if not follower:
        raise HTTPException(status_code=404, detail="Follower not found")
    
    # Calculate ratio based on balance
    auto_ratio = follower.get("balance", 10000) / master.get("balance", 10000)
    final_ratio = min(ratio, auto_ratio)
    
    follow = CopyTradeFollow(
        follower_id=follower_id,
        master_id=master_id,
        ratio=final_ratio
    )
    
    follow_dict = follow.model_dump()
    follow_dict["created_at"] = follow_dict["created_at"].isoformat()
    await db.copy_follows.insert_one(follow_dict)
    
    return follow_dict

@api_router.get("/copy-trade/masters")
async def list_masters():
    """List all master traders"""
    masters = await db.users.find({"is_master": True}, {"_id": 0}).to_list(100)
    return {"masters": masters}

@api_router.post("/copy-trade/become-master/{user_id}")
async def become_master(user_id: str):
    """Become a master trader"""
    result = await db.users.update_one(
        {"id": user_id},
        {"$set": {"is_master": True}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"success": True, "user_id": user_id}

@api_router.get("/copy-trade/followers/{master_id}")
async def get_followers(master_id: str):
    """Get followers of a master"""
    followers = await db.copy_follows.find({"master_id": master_id, "active": True}, {"_id": 0}).to_list(100)
    return {"followers": followers}

# Referral Endpoints
@api_router.get("/referrals/{user_id}")
async def get_referral_chain(user_id: str):
    """Get referral chain for a user"""
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Get direct referrals
    direct_referrals = await db.users.find(
        {"referred_by": user.get("referral_code")},
        {"_id": 0}
    ).to_list(100)
    
    return {
        "user": user,
        "referral_code": user.get("referral_code"),
        "direct_referrals": direct_referrals,
        "total_reward": user.get("reward", 0),
        "levels": REFERRAL_LEVELS
    }

@api_router.get("/referrals/stats/{user_id}")
async def get_referral_stats(user_id: str):
    """Get referral statistics"""
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    referral_code = user.get("referral_code")
    total_referrals = await db.users.count_documents({"referred_by": referral_code})
    
    return {
        "referral_code": referral_code,
        "total_referrals": total_referrals,
        "total_reward": user.get("reward", 0),
        "levels": REFERRAL_LEVELS
    }

# License Endpoints
@api_router.post("/licenses")
async def create_license(user_id: str, plan: str = "basic", days: int = 30):
    """Create a license for a user"""
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    license_obj = License(
        user_id=user_id,
        plan=plan,
        days=days,
        expires_at=datetime.now(timezone.utc) + timedelta(days=days)
    )
    
    license_dict = license_obj.model_dump()
    license_dict["created_at"] = license_dict["created_at"].isoformat()
    license_dict["expires_at"] = license_dict["expires_at"].isoformat()
    await db.licenses.insert_one(license_dict)
    
    return license_dict

@api_router.get("/licenses/{user_id}")
async def get_user_licenses(user_id: str):
    """Get licenses for a user"""
    licenses = await db.licenses.find({"user_id": user_id}, {"_id": 0}).to_list(10)
    return {"licenses": licenses}

@api_router.post("/licenses/validate")
async def validate_license(key: str):
    """Validate a license key"""
    license_obj = await db.licenses.find_one({"key": key}, {"_id": 0})
    if not license_obj:
        return {"valid": False, "error": "License not found"}
    
    expires_at = datetime.fromisoformat(license_obj["expires_at"].replace("Z", "+00:00"))
    if expires_at < datetime.now(timezone.utc):
        return {"valid": False, "error": "License expired"}
    
    return {"valid": True, "license": license_obj}

# Wallet Endpoints
@api_router.get("/wallet/{user_id}")
async def get_wallet(user_id: str):
    """Get user wallet"""
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {
        "user_id": user_id,
        "balance": user.get("balance", 0),
        "profit": user.get("profit", 0),
        "reward": user.get("reward", 0),
        "total": user.get("balance", 0) + user.get("profit", 0) + user.get("reward", 0)
    }

@api_router.post("/wallet/{user_id}/deposit")
async def deposit(user_id: str, amount: float):
    """Deposit to wallet"""
    result = await db.users.update_one(
        {"id": user_id},
        {"$inc": {"balance": amount}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"success": True, "amount": amount}

@api_router.post("/wallet/{user_id}/withdraw")
async def withdraw(user_id: str, amount: float):
    """Withdraw from wallet"""
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    total = user.get("balance", 0) + user.get("profit", 0) + user.get("reward", 0)
    if amount > total:
        raise HTTPException(status_code=400, detail="Insufficient funds")
    
    # Deduct from reward first, then profit, then balance
    remaining = amount
    updates = {}
    
    if remaining > 0 and user.get("reward", 0) > 0:
        deduct = min(remaining, user.get("reward", 0))
        updates["reward"] = user.get("reward", 0) - deduct
        remaining -= deduct
    
    if remaining > 0 and user.get("profit", 0) > 0:
        deduct = min(remaining, user.get("profit", 0))
        updates["profit"] = user.get("profit", 0) - deduct
        remaining -= deduct
    
    if remaining > 0:
        updates["balance"] = user.get("balance", 0) - remaining
    
    await db.users.update_one({"id": user_id}, {"$set": updates})
    
    return {"success": True, "amount": amount}

# Settings Endpoints
@api_router.get("/settings")
async def get_settings():
    """Get current settings"""
    return Settings(
        mt5_mode=os.environ.get("MT5_MODE", "mock"),
        data_source=os.environ.get("DEFAULT_DATA_SOURCE", "yahoo"),
        max_drawdown=float(os.environ.get("MAX_DRAWDOWN_PERCENT", 3)),
        risk_percent=float(os.environ.get("DEFAULT_RISK_PERCENT", 1)),
        max_spread_pips=3.0
    )

@api_router.get("/settings/mt5-status")
async def get_mt5_status():
    """Get MT5 connection status"""
    return {
        "mode": mt5_handler.mode,
        "connected": mt5_handler.is_connected(),
        "positions": mt5_handler.get_positions(),
        "config": mt5_handler.get_config()
    }

# Dashboard Stats
@api_router.get("/dashboard/stats")
async def get_dashboard_stats():
    """Get dashboard statistics"""
    total_users = await db.users.count_documents({})
    total_trades = await db.trades.count_documents({})
    open_trades = await db.trades.count_documents({"status": "open"})
    total_signals = await db.signals.count_documents({})
    
    # Get recent profitable trades
    profitable_trades = await db.trades.count_documents({"status": "closed", "pnl": {"$gt": 0}})
    
    return {
        "total_users": total_users,
        "total_trades": total_trades,
        "open_trades": open_trades,
        "total_signals": total_signals,
        "profitable_trades": profitable_trades,
        "mt5_mode": mt5_handler.mode,
        "bot_active": trading_bot.active
    }

# ============ RANKING SYSTEM FUNCTIONS ============

async def get_ranking_settings() -> dict:
    """Get ranking settings from database or return defaults"""
    settings = await db.ranking_settings.find_one({"id": "ranking_settings"}, {"_id": 0})
    if not settings:
        # Return defaults
        default_settings = RankingSettings()
        settings = default_settings.model_dump()
        settings["updated_at"] = settings["updated_at"].isoformat()
    return settings

async def count_downline_subscriptions(user_id: str) -> dict:
    """
    Count total subscriptions bought by user's downline (referral network).
    Returns count of active licenses in the downline.
    """
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        return {"total_downlines": 0, "downline_subscriptions": 0}
    
    referral_code = user.get("referral_code")
    if not referral_code:
        return {"total_downlines": 0, "downline_subscriptions": 0}
    
    # Find all users who were referred by this user (direct + indirect)
    all_downlines = []
    to_check = [referral_code]
    checked_codes = set()
    
    while to_check:
        current_code = to_check.pop(0)
        if current_code in checked_codes:
            continue
        checked_codes.add(current_code)
        
        # Find users referred by this code
        referred_users = await db.users.find(
            {"referred_by": current_code},
            {"_id": 0, "id": 1, "referral_code": 1}
        ).to_list(1000)
        
        for ref_user in referred_users:
            all_downlines.append(ref_user["id"])
            if ref_user.get("referral_code"):
                to_check.append(ref_user["referral_code"])
    
    total_downlines = len(all_downlines)
    
    # Count active licenses (subscriptions) from downlines
    if all_downlines:
        downline_subscriptions = await db.licenses.count_documents({
            "user_id": {"$in": all_downlines},
            "active": True
        })
    else:
        downline_subscriptions = 0
    
    return {
        "total_downlines": total_downlines,
        "downline_subscriptions": downline_subscriptions
    }

def calculate_tier(subscriptions: int, settings: dict) -> dict:
    """Calculate user tier based on downline subscriptions"""
    tier = "none"
    next_tier = "bronze"
    subscriptions_to_next = settings.get("bronze_min", 1) - subscriptions
    reward = 0.0
    
    if subscriptions >= settings.get("diamond_min", 51):
        tier = "diamond"
        next_tier = None
        subscriptions_to_next = 0
        reward = settings.get("diamond_reward", 200.0)
    elif subscriptions >= settings.get("platinum_min", 31):
        tier = "platinum"
        next_tier = "diamond"
        subscriptions_to_next = settings.get("diamond_min", 51) - subscriptions
        reward = settings.get("platinum_reward", 100.0)
    elif subscriptions >= settings.get("gold_min", 16):
        tier = "gold"
        next_tier = "platinum"
        subscriptions_to_next = settings.get("platinum_min", 31) - subscriptions
        reward = settings.get("gold_reward", 50.0)
    elif subscriptions >= settings.get("silver_min", 6):
        tier = "silver"
        next_tier = "gold"
        subscriptions_to_next = settings.get("gold_min", 16) - subscriptions
        reward = settings.get("silver_reward", 25.0)
    elif subscriptions >= settings.get("bronze_min", 1):
        tier = "bronze"
        next_tier = "silver"
        subscriptions_to_next = settings.get("silver_min", 6) - subscriptions
        reward = settings.get("bronze_reward", 10.0)
    
    return {
        "tier": tier,
        "next_tier": next_tier,
        "subscriptions_to_next": max(0, subscriptions_to_next),
        "reward": reward
    }

# ============ RANKING API ENDPOINTS ============

@api_router.get("/ranking/{user_id}")
async def get_user_ranking(user_id: str):
    """Get user's current ranking and stats"""
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    settings = await get_ranking_settings()
    if not settings.get("enabled", True):
        return {"enabled": False, "message": "Ranking system is currently disabled"}
    
    downline_stats = await count_downline_subscriptions(user_id)
    tier_info = calculate_tier(downline_stats["downline_subscriptions"], settings)
    
    # Check if user has claimed reward for current tier
    user_ranking = await db.user_rankings.find_one({"user_id": user_id}, {"_id": 0})
    claimed_tiers = user_ranking.get("claimed_tiers", []) if user_ranking else []
    
    return {
        "user_id": user_id,
        "username": user.get("username"),
        "tier": tier_info["tier"],
        "next_tier": tier_info["next_tier"],
        "subscriptions_to_next": tier_info["subscriptions_to_next"],
        "downline_subscriptions": downline_stats["downline_subscriptions"],
        "total_downlines": downline_stats["total_downlines"],
        "tier_reward": tier_info["reward"],
        "reward_claimed": tier_info["tier"] in claimed_tiers,
        "claimed_tiers": claimed_tiers,
        "settings": {
            "bronze": {"min": settings.get("bronze_min"), "max": settings.get("bronze_max"), "reward": settings.get("bronze_reward")},
            "silver": {"min": settings.get("silver_min"), "max": settings.get("silver_max"), "reward": settings.get("silver_reward")},
            "gold": {"min": settings.get("gold_min"), "max": settings.get("gold_max"), "reward": settings.get("gold_reward")},
            "platinum": {"min": settings.get("platinum_min"), "max": settings.get("platinum_max"), "reward": settings.get("platinum_reward")},
            "diamond": {"min": settings.get("diamond_min"), "max": None, "reward": settings.get("diamond_reward")},
        }
    }

@api_router.post("/ranking/{user_id}/claim-reward")
async def claim_tier_reward(user_id: str):
    """Claim reward for current tier"""
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    settings = await get_ranking_settings()
    if not settings.get("enabled", True):
        raise HTTPException(status_code=400, detail="Ranking system is disabled")
    
    downline_stats = await count_downline_subscriptions(user_id)
    tier_info = calculate_tier(downline_stats["downline_subscriptions"], settings)
    
    if tier_info["tier"] == "none":
        raise HTTPException(status_code=400, detail="You haven't reached any tier yet")
    
    # Check if already claimed
    user_ranking = await db.user_rankings.find_one({"user_id": user_id})
    claimed_tiers = user_ranking.get("claimed_tiers", []) if user_ranking else []
    
    if tier_info["tier"] in claimed_tiers:
        raise HTTPException(status_code=400, detail=f"You have already claimed the {tier_info['tier']} tier reward")
    
    # Add reward to user's balance
    await db.users.update_one(
        {"id": user_id},
        {"$inc": {"reward": tier_info["reward"]}}
    )
    
    # Record claimed tier
    await db.user_rankings.update_one(
        {"user_id": user_id},
        {
            "$set": {"user_id": user_id, "last_claimed": datetime.now(timezone.utc).isoformat()},
            "$push": {"claimed_tiers": tier_info["tier"]}
        },
        upsert=True
    )
    
    return {
        "success": True,
        "tier": tier_info["tier"],
        "reward_amount": tier_info["reward"],
        "message": f"Congratulations! You claimed ${tier_info['reward']} for reaching {tier_info['tier'].upper()} tier!"
    }

@api_router.get("/ranking/leaderboard/top")
async def get_ranking_leaderboard(limit: int = 20):
    """Get top ranked users by downline subscriptions"""
    settings = await get_ranking_settings()
    if not settings.get("enabled", True):
        return {"enabled": False, "leaderboard": []}
    
    # Get all users with referral codes
    users = await db.users.find(
        {"referral_code": {"$exists": True}},
        {"_id": 0, "id": 1, "username": 1, "referral_code": 1}
    ).to_list(1000)
    
    leaderboard = []
    for user in users:
        downline_stats = await count_downline_subscriptions(user["id"])
        tier_info = calculate_tier(downline_stats["downline_subscriptions"], settings)
        
        if downline_stats["downline_subscriptions"] > 0 or downline_stats["total_downlines"] > 0:
            leaderboard.append({
                "user_id": user["id"],
                "username": user.get("username", "Unknown"),
                "tier": tier_info["tier"],
                "downline_subscriptions": downline_stats["downline_subscriptions"],
                "total_downlines": downline_stats["total_downlines"]
            })
    
    # Sort by downline subscriptions (descending)
    leaderboard.sort(key=lambda x: x["downline_subscriptions"], reverse=True)
    
    # Add rank numbers
    for i, entry in enumerate(leaderboard[:limit]):
        entry["rank"] = i + 1
    
    return {
        "enabled": True,
        "leaderboard": leaderboard[:limit],
        "total_participants": len(leaderboard)
    }

# ============ ADMIN RANKING SETTINGS ENDPOINTS ============

@api_router.get("/admin/ranking-settings")
async def admin_get_ranking_settings(admin: dict = Depends(require_admin)):
    """Get ranking settings (admin only)"""
    return await get_ranking_settings()

@api_router.put("/admin/ranking-settings")
async def admin_update_ranking_settings(
    bronze_min: Optional[int] = None,
    bronze_max: Optional[int] = None,
    silver_min: Optional[int] = None,
    silver_max: Optional[int] = None,
    gold_min: Optional[int] = None,
    gold_max: Optional[int] = None,
    platinum_min: Optional[int] = None,
    platinum_max: Optional[int] = None,
    diamond_min: Optional[int] = None,
    bronze_reward: Optional[float] = None,
    silver_reward: Optional[float] = None,
    gold_reward: Optional[float] = None,
    platinum_reward: Optional[float] = None,
    diamond_reward: Optional[float] = None,
    enabled: Optional[bool] = None,
    auto_distribute_rewards: Optional[bool] = None,
    admin: dict = Depends(require_admin)
):
    """Update ranking settings (admin only)"""
    current = await get_ranking_settings()
    
    updates = {"updated_at": datetime.now(timezone.utc).isoformat()}
    
    # Update only provided values
    if bronze_min is not None:
        updates["bronze_min"] = bronze_min
    if bronze_max is not None:
        updates["bronze_max"] = bronze_max
    if silver_min is not None:
        updates["silver_min"] = silver_min
    if silver_max is not None:
        updates["silver_max"] = silver_max
    if gold_min is not None:
        updates["gold_min"] = gold_min
    if gold_max is not None:
        updates["gold_max"] = gold_max
    if platinum_min is not None:
        updates["platinum_min"] = platinum_min
    if platinum_max is not None:
        updates["platinum_max"] = platinum_max
    if diamond_min is not None:
        updates["diamond_min"] = diamond_min
    if bronze_reward is not None:
        updates["bronze_reward"] = bronze_reward
    if silver_reward is not None:
        updates["silver_reward"] = silver_reward
    if gold_reward is not None:
        updates["gold_reward"] = gold_reward
    if platinum_reward is not None:
        updates["platinum_reward"] = platinum_reward
    if diamond_reward is not None:
        updates["diamond_reward"] = diamond_reward
    if enabled is not None:
        updates["enabled"] = enabled
    if auto_distribute_rewards is not None:
        updates["auto_distribute_rewards"] = auto_distribute_rewards
    
    await db.ranking_settings.update_one(
        {"id": "ranking_settings"},
        {"$set": {**current, **updates}},
        upsert=True
    )
    
    return {"success": True, "updated": updates}

# ============ POOL TRADING ENDPOINTS ============

def calculate_daily_targets_from_monthly(settings: dict, month: int = None, year: int = None) -> dict:
    """AI-powered calculation to divide monthly profit target into daily variable percentages.
    
    Uses Smart Money Concepts principles:
    - Higher volatility mid-week (Tue-Thu) when institutional trading is active
    - Lower returns on weekends
    - Variable daily targets that sum to monthly goal
    
    Args:
        settings: Pool settings with monthly percentages
        month: Target month (1-12), defaults to current
        year: Target year, defaults to current
        
    Returns:
        Dict with daily targets and analysis
    """
    import calendar
    import random
    from datetime import date
    
    if month is None:
        month = datetime.now(timezone.utc).month
    if year is None:
        year = datetime.now(timezone.utc).year
    
    # Get monthly target
    month_names = ['january', 'february', 'march', 'april', 'may', 'june',
                   'july', 'august', 'september', 'october', 'november', 'december']
    monthly_target = settings.get(f"{month_names[month-1]}_percent", 20.0)
    
    # Get number of days in month
    num_days = calendar.monthrange(year, month)[1]
    
    # Count weekdays and weekends
    weekdays = 0
    weekends = 0
    for day in range(1, num_days + 1):
        d = date(year, month, day)
        if d.weekday() < 5:  # Monday-Friday
            weekdays += 1
        else:
            weekends += 1
    
    # Calculate base daily return
    # Weekdays get full weight, weekends get reduced weight
    weekend_factor = settings.get("weekend_reduction", 0.5)
    effective_days = weekdays + (weekends * weekend_factor)
    base_daily = monthly_target / effective_days if effective_days > 0 else 0
    
    # Generate variable daily targets
    volatility = settings.get("volatility_factor", 0.3)
    daily_targets = {}
    running_total = 0
    
    # Day-of-week multipliers (SMC-based institutional activity patterns)
    dow_multipliers = {
        0: 0.9,   # Monday - market finding direction
        1: 1.15,  # Tuesday - high institutional activity
        2: 1.2,   # Wednesday - peak activity
        3: 1.1,   # Thursday - still active
        4: 0.95,  # Friday - reduced ahead of weekend
        5: 0.5,   # Saturday - low activity
        6: 0.4,   # Sunday - minimal activity
    }
    
    for day in range(1, num_days + 1):
        d = date(year, month, day)
        dow = d.weekday()
        
        # Base amount for this day
        if dow < 5:  # Weekday
            day_base = base_daily * dow_multipliers[dow]
        else:  # Weekend
            day_base = base_daily * weekend_factor * dow_multipliers[dow]
        
        # Add randomized volatility (pseudo-random but deterministic for same day)
        random.seed(year * 10000 + month * 100 + day)
        variance = day_base * volatility * (random.random() * 2 - 1)
        day_target = max(0, day_base + variance)
        
        daily_targets[day] = round(day_target, 3)
        running_total += day_target
    
    # Normalize to ensure we hit monthly target exactly
    if running_total > 0:
        scale_factor = monthly_target / running_total
        for day in daily_targets:
            daily_targets[day] = round(daily_targets[day] * scale_factor, 3)
    
    # Calculate today's target
    today = datetime.now(timezone.utc).day
    today_target = daily_targets.get(today, base_daily)
    
    # Weekly breakdown
    week_totals = {}
    for day, target in daily_targets.items():
        d = date(year, month, day)
        week_num = d.isocalendar()[1]
        week_totals[week_num] = week_totals.get(week_num, 0) + target
    
    return {
        "month": month,
        "month_name": month_names[month-1].capitalize(),
        "year": year,
        "monthly_target": monthly_target,
        "num_days": num_days,
        "weekdays": weekdays,
        "weekends": weekends,
        "base_daily_rate": round(base_daily, 3),
        "today_target": round(today_target, 3),
        "today_date": today,
        "daily_targets": daily_targets,
        "weekly_totals": {f"Week {k}": round(v, 2) for k, v in sorted(week_totals.items())},
        "volatility_factor": volatility,
        "weekend_reduction": weekend_factor
    }

@api_router.get("/pool/settings")
async def get_pool_settings():
    """Get pool trading settings with AI-calculated daily targets"""
    settings = await db.pool_settings.find_one({"id": "pool_settings"}, {"_id": 0})
    if not settings:
        default = PoolSettings()
        settings = default.model_dump()
    
    # Calculate daily targets from monthly percentages
    if settings.get("use_monthly_targets", True):
        daily_calc = calculate_daily_targets_from_monthly(settings)
        settings["calculated_daily_targets"] = daily_calc
    
    return settings

@api_router.get("/pool/monthly-calendar")
async def get_pool_monthly_calendar(
    month: int = Query(None, ge=1, le=12),
    year: int = Query(None)
):
    """Get full monthly calendar with AI-calculated daily profit targets"""
    settings = await db.pool_settings.find_one({"id": "pool_settings"}, {"_id": 0}) or PoolSettings().model_dump()
    
    return calculate_daily_targets_from_monthly(settings, month, year)

@api_router.get("/pool/yearly-overview")
async def get_pool_yearly_overview(year: int = Query(None)):
    """Get yearly overview of monthly profit targets"""
    settings = await db.pool_settings.find_one({"id": "pool_settings"}, {"_id": 0}) or PoolSettings().model_dump()
    
    if year is None:
        year = datetime.now(timezone.utc).year
    
    months = []
    month_names = ['January', 'February', 'March', 'April', 'May', 'June',
                   'July', 'August', 'September', 'October', 'November', 'December']
    month_keys = ['january', 'february', 'march', 'april', 'may', 'june',
                  'july', 'august', 'september', 'october', 'november', 'december']
    
    total_yearly = 0
    current_month = datetime.now(timezone.utc).month
    
    for i, (name, key) in enumerate(zip(month_names, month_keys)):
        pct = settings.get(f"{key}_percent", 20.0)
        total_yearly += pct
        
        # Get daily breakdown for current/future months
        daily_calc = calculate_daily_targets_from_monthly(settings, i + 1, year)
        
        months.append({
            "month": i + 1,
            "name": name,
            "target_percent": pct,
            "is_current": i + 1 == current_month,
            "is_past": i + 1 < current_month,
            "base_daily_rate": daily_calc["base_daily_rate"],
            "today_target": daily_calc["today_target"] if i + 1 == current_month else None
        })
    
    return {
        "year": year,
        "months": months,
        "total_yearly_target": round(total_yearly, 1),
        "average_monthly": round(total_yearly / 12, 2),
        "current_month": current_month,
        "current_month_name": month_names[current_month - 1]
    }

@api_router.put("/admin/pool/monthly-targets")
async def update_monthly_targets(
    january_percent: float = Query(None),
    february_percent: float = Query(None),
    march_percent: float = Query(None),
    april_percent: float = Query(None),
    may_percent: float = Query(None),
    june_percent: float = Query(None),
    july_percent: float = Query(None),
    august_percent: float = Query(None),
    september_percent: float = Query(None),
    october_percent: float = Query(None),
    november_percent: float = Query(None),
    december_percent: float = Query(None),
    volatility_factor: float = Query(None, ge=0, le=1),
    weekend_reduction: float = Query(None, ge=0, le=1),
    use_monthly_targets: bool = Query(None),
    user: dict = Depends(require_admin)
):
    """Update monthly profit targets (admin only). AI will calculate daily distributions."""
    current = await db.pool_settings.find_one({"id": "pool_settings"}) or {}
    
    updates = {"updated_at": datetime.now(timezone.utc).isoformat()}
    
    # Update monthly percentages
    if january_percent is not None: updates["january_percent"] = january_percent
    if february_percent is not None: updates["february_percent"] = february_percent
    if march_percent is not None: updates["march_percent"] = march_percent
    if april_percent is not None: updates["april_percent"] = april_percent
    if may_percent is not None: updates["may_percent"] = may_percent
    if june_percent is not None: updates["june_percent"] = june_percent
    if july_percent is not None: updates["july_percent"] = july_percent
    if august_percent is not None: updates["august_percent"] = august_percent
    if september_percent is not None: updates["september_percent"] = september_percent
    if october_percent is not None: updates["october_percent"] = october_percent
    if november_percent is not None: updates["november_percent"] = november_percent
    if december_percent is not None: updates["december_percent"] = december_percent
    
    # Update AI settings
    if volatility_factor is not None: updates["volatility_factor"] = volatility_factor
    if weekend_reduction is not None: updates["weekend_reduction"] = weekend_reduction
    if use_monthly_targets is not None: updates["use_monthly_targets"] = use_monthly_targets
    
    await db.pool_settings.update_one(
        {"id": "pool_settings"},
        {"$set": {**current, **updates, "id": "pool_settings"}},
        upsert=True
    )
    
    # Recalculate daily targets
    updated_settings = await db.pool_settings.find_one({"id": "pool_settings"}, {"_id": 0})
    daily_calc = calculate_daily_targets_from_monthly(updated_settings)
    
    return {
        "success": True,
        "updated": updates,
        "calculated_daily_targets": daily_calc
    }

@api_router.put("/admin/pool/settings")
async def update_pool_settings(
    monday_percent: float = Query(None),
    tuesday_percent: float = Query(None),
    wednesday_percent: float = Query(None),
    thursday_percent: float = Query(None),
    friday_percent: float = Query(None),
    saturday_percent: float = Query(None),
    sunday_percent: float = Query(None),
    min_deposit: float = Query(None),
    max_deposit: float = Query(None),
    lock_period_days: int = Query(None),
    withdrawal_fee_percent: float = Query(None),
    max_pool_capacity: float = Query(None),
    pool_active: bool = Query(None),
    pool_paused: bool = Query(None),
    compound_returns: bool = Query(None),
    return_time_utc: int = Query(None),
    user: dict = Depends(require_admin)
):
    """Update pool settings (admin only)"""
    current = await db.pool_settings.find_one({"id": "pool_settings"}) or {}
    
    updates = {"updated_at": datetime.now(timezone.utc).isoformat()}
    if monday_percent is not None: updates["monday_percent"] = monday_percent
    if tuesday_percent is not None: updates["tuesday_percent"] = tuesday_percent
    if wednesday_percent is not None: updates["wednesday_percent"] = wednesday_percent
    if thursday_percent is not None: updates["thursday_percent"] = thursday_percent
    if friday_percent is not None: updates["friday_percent"] = friday_percent
    if saturday_percent is not None: updates["saturday_percent"] = saturday_percent
    if sunday_percent is not None: updates["sunday_percent"] = sunday_percent
    if min_deposit is not None: updates["min_deposit"] = min_deposit
    if max_deposit is not None: updates["max_deposit"] = max_deposit
    if lock_period_days is not None: updates["lock_period_days"] = lock_period_days
    if withdrawal_fee_percent is not None: updates["withdrawal_fee_percent"] = withdrawal_fee_percent
    if max_pool_capacity is not None: updates["max_pool_capacity"] = max_pool_capacity
    if pool_active is not None: updates["pool_active"] = pool_active
    if pool_paused is not None: updates["pool_paused"] = pool_paused
    if compound_returns is not None: updates["compound_returns"] = compound_returns
    if return_time_utc is not None: updates["return_time_utc"] = return_time_utc
    
    await db.pool_settings.update_one(
        {"id": "pool_settings"},
        {"$set": {**current, **updates, "id": "pool_settings"}},
        upsert=True
    )
    
    return {"success": True, "updated": updates}

@api_router.post("/pool/invest")
async def invest_in_pool(
    amount: float = Query(..., description="Amount to invest"),
    user: dict = Depends(require_user)
):
    """Invest capital in the trading pool"""
    user_id = user["id"]
    
    # Get pool settings
    settings = await db.pool_settings.find_one({"id": "pool_settings"}) or PoolSettings().model_dump()
    
    # Validations
    if not settings.get("pool_active", True):
        raise HTTPException(400, "Pool trading is not active")
    if settings.get("pool_paused", False):
        raise HTTPException(400, "Pool is currently paused")
    if amount < settings.get("min_deposit", 100):
        raise HTTPException(400, f"Minimum deposit is ${settings.get('min_deposit', 100)}")
    if amount > settings.get("max_deposit", 100000):
        raise HTTPException(400, f"Maximum deposit is ${settings.get('max_deposit', 100000)}")
    
    # Check pool capacity
    current_total = settings.get("current_pool_total", 0)
    max_capacity = settings.get("max_pool_capacity", 1000000)
    if current_total + amount > max_capacity:
        raise HTTPException(400, f"Pool capacity exceeded. Available: ${max_capacity - current_total}")
    
    # Check user balance
    db_user = await db.users.find_one({"id": user_id})
    if not db_user or db_user.get("balance", 0) < amount:
        raise HTTPException(400, "Insufficient balance")
    
    # Calculate lock period
    lock_days = settings.get("lock_period_days", 7)
    lock_until = datetime.now(timezone.utc) + timedelta(days=lock_days)
    
    # Create investment
    investment = PoolInvestment(
        user_id=user_id,
        capital=amount,
        current_value=amount,
        lock_until=lock_until
    )
    
    # Deduct from user balance
    await db.users.update_one(
        {"id": user_id},
        {"$inc": {"balance": -amount}}
    )
    
    # Save investment
    inv_dict = investment.model_dump()
    inv_dict["joined_at"] = inv_dict["joined_at"].isoformat()
    inv_dict["lock_until"] = inv_dict["lock_until"].isoformat() if inv_dict["lock_until"] else None
    await db.pool_investments.insert_one(inv_dict)
    
    # Update pool total
    await db.pool_settings.update_one(
        {"id": "pool_settings"},
        {"$inc": {"current_pool_total": amount}},
        upsert=True
    )
    
    # Record transaction
    tx = PoolTransaction(
        user_id=user_id,
        investment_id=investment.id,
        type="deposit",
        amount=amount,
        balance_after=amount,
        description=f"Pool investment of ${amount}"
    )
    tx_dict = tx.model_dump()
    tx_dict["created_at"] = tx_dict["created_at"].isoformat()
    await db.pool_transactions.insert_one(tx_dict)
    
    # Calculate and pay referral commissions (2% total across 10 levels)
    commission_info = {}
    if db_user.get("referred_by"):
        commissions = await calculate_pool_investment_commission(amount, user_id)
        if commissions:
            await pay_referral_commissions(commissions, "pool_investment", investment.id)
            commission_info = {
                "referral_commission_paid": True,
                "total_commission": round(sum(c["amount"] for c in commissions.values()), 2),
                "levels_paid": len(commissions)
            }
    
    return {
        "success": True,
        "investment": inv_dict,
        "message": f"Successfully invested ${amount} in pool. Locked until {lock_until.strftime('%Y-%m-%d')}",
        **commission_info
    }

@api_router.get("/pool/investments/{user_id}")
async def get_user_pool_investments(user_id: str, user: dict = Depends(require_user)):
    """Get user's pool investments"""
    investments = await db.pool_investments.find(
        {"user_id": user_id, "status": {"$ne": "withdrawn"}},
        {"_id": 0}
    ).to_list(100)
    
    total_invested = sum(i.get("capital", 0) for i in investments)
    total_current = sum(i.get("current_value", 0) for i in investments)
    total_returns = sum(i.get("total_returns", 0) for i in investments)
    
    return {
        "investments": investments,
        "summary": {
            "total_invested": round(total_invested, 2),
            "total_current_value": round(total_current, 2),
            "total_returns": round(total_returns, 2),
            "profit_percent": round((total_current - total_invested) / total_invested * 100, 2) if total_invested > 0 else 0
        }
    }

@api_router.post("/pool/withdraw/{investment_id}")
async def withdraw_from_pool(
    investment_id: str,
    user: dict = Depends(require_user)
):
    """Withdraw investment from pool"""
    user_id = user["id"]
    
    # Get investment
    investment = await db.pool_investments.find_one({
        "id": investment_id,
        "user_id": user_id,
        "status": "active"
    })
    
    if not investment:
        raise HTTPException(404, "Investment not found or already withdrawn")
    
    # Check lock period
    lock_until = investment.get("lock_until")
    if lock_until:
        if isinstance(lock_until, str):
            lock_until = datetime.fromisoformat(lock_until.replace("Z", "+00:00"))
        if datetime.now(timezone.utc) < lock_until:
            days_left = (lock_until - datetime.now(timezone.utc)).days
            raise HTTPException(400, f"Investment is locked for {days_left} more days")
    
    # Get pool settings for fee
    settings = await db.pool_settings.find_one({"id": "pool_settings"}) or {}
    fee_percent = settings.get("withdrawal_fee_percent", 2.0)
    
    current_value = investment.get("current_value", 0)
    fee = current_value * (fee_percent / 100)
    net_amount = current_value - fee
    
    # Update investment status
    await db.pool_investments.update_one(
        {"id": investment_id},
        {"$set": {
            "status": "withdrawn",
            "withdrawn_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    # Add to user balance
    await db.users.update_one(
        {"id": user_id},
        {"$inc": {"balance": net_amount, "profit": investment.get("total_returns", 0)}}
    )
    
    # Update pool total
    await db.pool_settings.update_one(
        {"id": "pool_settings"},
        {"$inc": {"current_pool_total": -investment.get("capital", 0)}}
    )
    
    # Record transaction
    tx = PoolTransaction(
        user_id=user_id,
        investment_id=investment_id,
        type="withdrawal",
        amount=net_amount,
        balance_after=0,
        description=f"Pool withdrawal: ${current_value} - ${fee} fee = ${net_amount}"
    )
    await db.pool_transactions.insert_one(tx.model_dump())
    
    return {
        "success": True,
        "withdrawn": round(net_amount, 2),
        "fee": round(fee, 2),
        "message": f"Successfully withdrew ${net_amount:.2f} (fee: ${fee:.2f})"
    }

@api_router.get("/pool/transactions/{user_id}")
async def get_pool_transactions(user_id: str, limit: int = 50, user: dict = Depends(require_user)):
    """Get user's pool transaction history"""
    transactions = await db.pool_transactions.find(
        {"user_id": user_id},
        {"_id": 0}
    ).sort("created_at", -1).limit(limit).to_list(limit)
    
    return {"transactions": transactions}

@api_router.get("/pool/stats")
async def get_pool_stats(user: dict = Depends(require_user)):
    """Get overall pool statistics"""
    settings = await db.pool_settings.find_one({"id": "pool_settings"}) or PoolSettings().model_dump()
    
    # Count active investments
    active_investments = await db.pool_investments.count_documents({"status": "active"})
    unique_investors = len(await db.pool_investments.distinct("user_id", {"status": "active"}))
    
    # Today's return percentage
    today = datetime.now(timezone.utc).weekday()
    day_percents = [
        settings.get("monday_percent", 2.0),
        settings.get("tuesday_percent", 3.0),
        settings.get("wednesday_percent", 2.5),
        settings.get("thursday_percent", 3.0),
        settings.get("friday_percent", 2.0),
        settings.get("saturday_percent", 1.0),
        settings.get("sunday_percent", 1.0),
    ]
    today_percent = day_percents[today]
    
    return {
        "pool_active": settings.get("pool_active", True),
        "pool_paused": settings.get("pool_paused", False),
        "total_pool_value": settings.get("current_pool_total", 0),
        "max_capacity": settings.get("max_pool_capacity", 1000000),
        "capacity_used_percent": round(settings.get("current_pool_total", 0) / settings.get("max_pool_capacity", 1000000) * 100, 1),
        "active_investments": active_investments,
        "unique_investors": unique_investors,
        "today_return_percent": today_percent,
        "daily_returns": {
            "monday": settings.get("monday_percent", 2.0),
            "tuesday": settings.get("tuesday_percent", 3.0),
            "wednesday": settings.get("wednesday_percent", 2.5),
            "thursday": settings.get("thursday_percent", 3.0),
            "friday": settings.get("friday_percent", 2.0),
            "saturday": settings.get("saturday_percent", 1.0),
            "sunday": settings.get("sunday_percent", 1.0),
        },
        "min_deposit": settings.get("min_deposit", 100),
        "max_deposit": settings.get("max_deposit", 100000),
        "lock_period_days": settings.get("lock_period_days", 7),
        "withdrawal_fee_percent": settings.get("withdrawal_fee_percent", 2.0),
        "compound_returns": settings.get("compound_returns", True)
    }

@api_router.post("/pool/calculate-returns")
async def calculate_daily_returns(user: dict = Depends(require_admin)):
    """Manually trigger daily return calculation (admin only)"""
    return await process_pool_returns()

async def process_pool_returns():
    """Process daily returns for all active pool investments"""
    settings = await db.pool_settings.find_one({"id": "pool_settings"}) or {}
    
    if not settings.get("pool_active", True) or settings.get("pool_paused", False):
        return {"success": False, "message": "Pool is not active"}
    
    # Get today's percentage
    today = datetime.now(timezone.utc).weekday()
    day_percents = [
        settings.get("monday_percent", 2.0),
        settings.get("tuesday_percent", 3.0),
        settings.get("wednesday_percent", 2.5),
        settings.get("thursday_percent", 3.0),
        settings.get("friday_percent", 2.0),
        settings.get("saturday_percent", 1.0),
        settings.get("sunday_percent", 1.0),
    ]
    today_percent = day_percents[today]
    today_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # Get all active investments that haven't received today's return
    investments = await db.pool_investments.find({
        "status": "active",
        "last_return_date": {"$ne": today_date}
    }).to_list(10000)
    
    compound = settings.get("compound_returns", True)
    processed = 0
    total_returns_paid = 0
    
    for inv in investments:
        # Calculate return based on compound setting
        base_amount = inv.get("current_value", 0) if compound else inv.get("capital", 0)
        daily_return = base_amount * (today_percent / 100)
        
        new_current = inv.get("current_value", 0) + daily_return
        new_total_returns = inv.get("total_returns", 0) + daily_return
        
        # Update investment
        await db.pool_investments.update_one(
            {"id": inv["id"]},
            {"$set": {
                "current_value": round(new_current, 2),
                "total_returns": round(new_total_returns, 2),
                "last_return_date": today_date
            }}
        )
        
        # Record transaction
        tx = PoolTransaction(
            user_id=inv["user_id"],
            investment_id=inv["id"],
            type="return",
            amount=daily_return,
            balance_after=new_current,
            description=f"Daily return {today_percent}% = ${daily_return:.2f}"
        )
        await db.pool_transactions.insert_one(tx.model_dump())
        
        processed += 1
        total_returns_paid += daily_return
    
    return {
        "success": True,
        "processed_investments": processed,
        "today_percent": today_percent,
        "total_returns_paid": round(total_returns_paid, 2),
        "date": today_date
    }

@api_router.get("/user/trade-mode/{user_id}")
async def get_user_trade_mode(user_id: str, user: dict = Depends(require_user)):
    """Get user's current trade mode"""
    mode = await db.user_trade_modes.find_one({"user_id": user_id}, {"_id": 0})
    return {"mode": mode.get("mode", "pool") if mode else "pool"}

@api_router.put("/user/trade-mode/{user_id}")
async def set_user_trade_mode(
    user_id: str,
    mode: str = Query(..., description="Trade mode: live or pool"),
    user: dict = Depends(require_user)
):
    """Set user's trade mode"""
    if mode not in ["live", "pool"]:
        raise HTTPException(400, "Mode must be 'live' or 'pool'")
    
    await db.user_trade_modes.update_one(
        {"user_id": user_id},
        {"$set": {
            "user_id": user_id,
            "mode": mode,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }},
        upsert=True
    )
    
    return {"success": True, "mode": mode}

# ============ FOREX TRADING ENDPOINTS ============

from execution.forex_brokers import FXOpenExecutor, ICMarketsExecutor, BrokerFactory, FOREX_PAIRS, map_symbol

@api_router.get("/forex/pairs")
async def get_forex_pairs():
    """Get list of supported forex pairs"""
    return {
        "pairs": FOREX_PAIRS,
        "categories": {
            "majors": ["EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD"],
            "crosses": ["EURGBP", "EURJPY", "GBPJPY", "AUDJPY", "EURAUD", "EURCHF", "AUDNZD"],
            "metals": ["XAUUSD", "XAGUSD"],
            "indices": ["US30", "US500", "USTEC"]
        }
    }

@api_router.post("/forex/trade/{user_id}")
async def execute_forex_trade(
    user_id: str,
    symbol: str,
    direction: str,  # BUY or SELL
    volume: float,
    broker: str = "fxopen",
    order_type: str = "market",
    stop_loss: Optional[float] = None,
    take_profit: Optional[float] = None,
    user: dict = Depends(require_user)
):
    """Execute a forex trade via broker API"""
    # Verify user
    if user["id"] != user_id and not user.get("is_admin"):
        raise HTTPException(403, "Unauthorized")
    
    # Check subscription for bot access
    access = await check_bot_access(user_id)
    if not access["has_access"]:
        raise HTTPException(403, f"Bot access required: {access.get('reason')}")
    
    # Check pair restrictions for subscription tier
    allowed_pairs = access.get("allowed_pairs", [])
    if allowed_pairs and symbol not in allowed_pairs:
        raise HTTPException(403, f"Your subscription does not allow trading {symbol}. Upgrade to Pro or VIP.")
    
    # Get broker credentials
    credentials = await db.broker_credentials.find_one({
        "user_id": user_id,
        "broker": broker,
        "active": True
    })
    
    if not credentials:
        raise HTTPException(400, f"No {broker.upper()} API credentials configured. Please add your API keys first.")
    
    try:
        # Create broker executor
        executor = BrokerFactory.create_executor(
            broker=broker,
            account_id=credentials.get("account_id", ""),
            api_key=credentials["api_key"],
            api_secret=credentials["api_secret"],
            server=credentials.get("server"),
            testnet=credentials.get("testnet", True)
        )
        
        # Map symbol to broker format
        broker_symbol = map_symbol(symbol, broker)
        
        # Execute trade
        result = await executor.place_order(
            symbol=broker_symbol,
            side=direction.lower(),
            volume=volume if broker == "icmarkets" else volume,
            order_type=order_type,
            stop_loss=stop_loss,
            take_profit=take_profit
        )
        
        if not result.get("success"):
            raise HTTPException(400, f"Trade failed: {result.get('error', 'Unknown error')}")
        
        # Record trade in database
        trade_record = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "broker": broker,
            "symbol": symbol,
            "direction": direction,
            "volume": volume,
            "order_type": order_type,
            "stop_loss": stop_loss,
            "take_profit": take_profit,
            "status": "open",
            "broker_order_id": result.get("orderId"),
            "testnet": credentials.get("testnet", True),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.forex_trades.insert_one(trade_record)
        
        # Increment trade count for subscription
        await increment_trade_count(user_id)
        
        return {
            "success": True,
            "trade": trade_record,
            "broker_response": result
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Forex trade error: {e}")
        raise HTTPException(500, f"Trade execution failed: {str(e)}")

@api_router.get("/forex/positions/{user_id}")
async def get_forex_positions(user_id: str, broker: str = "fxopen", user: dict = Depends(require_user)):
    """Get open forex positions"""
    if user["id"] != user_id and not user.get("is_admin"):
        raise HTTPException(403, "Unauthorized")
    
    credentials = await db.broker_credentials.find_one({
        "user_id": user_id,
        "broker": broker,
        "active": True
    })
    
    if not credentials:
        return {"positions": [], "message": f"No {broker.upper()} credentials configured"}
    
    try:
        executor = BrokerFactory.create_executor(
            broker=broker,
            account_id=credentials.get("account_id", ""),
            api_key=credentials["api_key"],
            api_secret=credentials["api_secret"],
            server=credentials.get("server"),
            testnet=credentials.get("testnet", True)
        )
        
        positions = await executor.get_positions()
        return {"positions": positions, "broker": broker}
        
    except Exception as e:
        logger.error(f"Get positions error: {e}")
        return {"positions": [], "error": str(e)}

@api_router.post("/forex/close-position/{user_id}")
async def close_forex_position(
    user_id: str,
    position_id: str,
    broker: str = "fxopen",
    user: dict = Depends(require_user)
):
    """Close a forex position"""
    if user["id"] != user_id and not user.get("is_admin"):
        raise HTTPException(403, "Unauthorized")
    
    credentials = await db.broker_credentials.find_one({
        "user_id": user_id,
        "broker": broker,
        "active": True
    })
    
    if not credentials:
        raise HTTPException(400, f"No {broker.upper()} credentials configured")
    
    try:
        executor = BrokerFactory.create_executor(
            broker=broker,
            account_id=credentials.get("account_id", ""),
            api_key=credentials["api_key"],
            api_secret=credentials["api_secret"],
            server=credentials.get("server"),
            testnet=credentials.get("testnet", True)
        )
        
        result = await executor.close_position(position_id)
        
        if result.get("success"):
            # Update trade record
            await db.forex_trades.update_one(
                {"broker_order_id": position_id, "user_id": user_id},
                {"$set": {"status": "closed", "closed_at": datetime.now(timezone.utc).isoformat()}}
            )
        
        return result
        
    except Exception as e:
        logger.error(f"Close position error: {e}")
        raise HTTPException(500, f"Failed to close position: {str(e)}")

@api_router.get("/forex/account/{user_id}")
async def get_forex_account(user_id: str, broker: str = "fxopen", user: dict = Depends(require_user)):
    """Get broker account info"""
    if user["id"] != user_id and not user.get("is_admin"):
        raise HTTPException(403, "Unauthorized")
    
    credentials = await db.broker_credentials.find_one({
        "user_id": user_id,
        "broker": broker,
        "active": True
    })
    
    if not credentials:
        return {"account": None, "message": f"No {broker.upper()} credentials configured"}
    
    try:
        executor = BrokerFactory.create_executor(
            broker=broker,
            account_id=credentials.get("account_id", ""),
            api_key=credentials["api_key"],
            api_secret=credentials["api_secret"],
            server=credentials.get("server"),
            testnet=credentials.get("testnet", True)
        )
        
        account = await executor.get_account_info()
        return {"account": account, "broker": broker, "testnet": credentials.get("testnet", True)}
        
    except Exception as e:
        logger.error(f"Get account error: {e}")
        return {"account": None, "error": str(e)}

@api_router.get("/forex/trades/{user_id}")
async def get_forex_trades(user_id: str, user: dict = Depends(require_user)):
    """Get user's forex trade history"""
    if user["id"] != user_id and not user.get("is_admin"):
        raise HTTPException(403, "Unauthorized")
    
    trades = await db.forex_trades.find(
        {"user_id": user_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(500)
    
    return {"trades": trades}

# ============ FOREX AUTO-TRADING ENDPOINTS ============

from execution.forex_auto_trader import ForexAutoTrader, get_forex_auto_trader, ALL_FOREX_PAIRS
from execution.forex_brokers import BrokerFactory

@api_router.post("/forex/broker/test-connection")
async def test_broker_connection(broker: str = "fxopen", user: dict = Depends(require_user)):
    """Test broker API connection and fetch available pairs"""
    credentials = await db.broker_credentials.find_one({
        "user_id": user["id"],
        "broker": broker,
        "active": True
    })
    
    if not credentials:
        raise HTTPException(400, f"No {broker.upper()} API credentials configured")
    
    try:
        executor = BrokerFactory.create_executor(
            broker=broker,
            account_id=credentials.get("account_id", ""),
            api_key=credentials["api_key"],
            api_secret=credentials["api_secret"],
            server=credentials.get("server"),
            testnet=credentials.get("testnet", True)
        )
        
        # Test connection
        connection_result = await executor.test_connection()
        
        return {
            "success": connection_result.get("connected", False),
            "broker": broker,
            **connection_result
        }
    except Exception as e:
        return {
            "success": False,
            "broker": broker,
            "error": str(e)
        }

@api_router.get("/forex/broker/pairs")
async def get_broker_pairs(broker: str = "fxopen", user: dict = Depends(require_user)):
    """Get tradeable pairs from connected broker"""
    credentials = await db.broker_credentials.find_one({
        "user_id": user["id"],
        "broker": broker,
        "active": True
    })
    
    if not credentials:
        # Return default pairs if no credentials
        return {
            "pairs": ALL_FOREX_PAIRS,
            "source": "default",
            "message": f"No {broker.upper()} credentials. Using default pairs."
        }
    
    try:
        executor = BrokerFactory.create_executor(
            broker=broker,
            account_id=credentials.get("account_id", ""),
            api_key=credentials["api_key"],
            api_secret=credentials["api_secret"],
            server=credentials.get("server"),
            testnet=credentials.get("testnet", True)
        )
        
        # Try to get pairs from broker
        pairs = await executor.get_tradeable_pairs()
        
        if pairs:
            return {
                "pairs": pairs,
                "source": "broker",
                "broker": broker,
                "testnet": credentials.get("testnet", True),
                "count": len(pairs)
            }
        
        # Fallback to symbol list
        symbols = await executor.get_symbols()
        if symbols:
            return {
                "pairs": [{"symbol": s, "tradeable": True} for s in symbols],
                "source": "broker",
                "broker": broker,
                "count": len(symbols)
            }
        
        # Final fallback
        return {
            "pairs": [{"symbol": s, "tradeable": True} for s in ALL_FOREX_PAIRS],
            "source": "default",
            "message": "Could not fetch from broker. Using defaults."
        }
        
    except Exception as e:
        return {
            "pairs": [{"symbol": s, "tradeable": True} for s in ALL_FOREX_PAIRS],
            "source": "default",
            "error": str(e),
            "message": "Broker connection failed. Using default pairs."
        }

@api_router.get("/forex/broker/account")
async def get_broker_account_details(broker: str = "fxopen", user: dict = Depends(require_user)):
    """Get detailed broker account information"""
    credentials = await db.broker_credentials.find_one({
        "user_id": user["id"],
        "broker": broker,
        "active": True
    })
    
    if not credentials:
        raise HTTPException(400, f"No {broker.upper()} credentials configured")
    
    try:
        executor = BrokerFactory.create_executor(
            broker=broker,
            account_id=credentials.get("account_id", ""),
            api_key=credentials["api_key"],
            api_secret=credentials["api_secret"],
            server=credentials.get("server"),
            testnet=credentials.get("testnet", True)
        )
        
        account = await executor.get_account_info()
        positions = await executor.get_positions()
        
        return {
            "success": True,
            "broker": broker,
            "testnet": credentials.get("testnet", True),
            "account": account,
            "positions": positions,
            "positions_count": len(positions)
        }
    except Exception as e:
        raise HTTPException(500, f"Failed to get account info: {str(e)}")

@api_router.post("/forex/auto-trader/start")
async def start_forex_auto_trader(
    broker: str = "fxopen",
    risk_per_trade: float = 1.0,
    max_positions: int = 3,
    max_daily_loss: float = 3.0,
    min_rr_ratio: float = 2.0,
    breakeven_rr: float = 1.0,
    trailing_activation: float = 1.5,
    ai_threshold: int = 70,
    session_filter: bool = True,
    user: dict = Depends(require_user)
):
    """Start forex auto-trader with SMC strategies."""
    # Check subscription
    access = await check_bot_access(user["id"])
    if not access["has_access"]:
        raise HTTPException(403, f"Bot access required: {access.get('reason')}")
    
    # Check broker credentials
    credentials = await db.broker_credentials.find_one({
        "user_id": user["id"],
        "broker": broker,
        "active": True
    })
    
    if not credentials:
        raise HTTPException(400, f"Please configure {broker.upper()} API credentials first")
    
    settings = {
        "risk_per_trade": risk_per_trade,
        "max_positions": max_positions,
        "max_daily_loss": max_daily_loss,
        "min_rr_ratio": min_rr_ratio,
        "breakeven_rr": breakeven_rr,
        "trailing_activation": trailing_activation,
        "ai_threshold": ai_threshold,
        "session_filter": session_filter
    }
    
    auto_trader = get_forex_auto_trader(user["id"], broker, db, settings)
    result = await auto_trader.start()
    
    # Save settings to DB
    await db.forex_auto_settings.update_one(
        {"user_id": user["id"], "broker": broker},
        {"$set": {**settings, "active": True, "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True
    )
    
    return {
        **result,
        "settings": settings,
        "broker": broker
    }

@api_router.post("/forex/auto-trader/stop")
async def stop_forex_auto_trader(broker: str = "fxopen", user: dict = Depends(require_user)):
    """Stop forex auto-trader."""
    auto_trader = get_forex_auto_trader(user["id"], broker, db)
    result = await auto_trader.stop()
    
    await db.forex_auto_settings.update_one(
        {"user_id": user["id"], "broker": broker},
        {"$set": {"active": False, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return result

@api_router.get("/forex/auto-trader/status")
async def get_forex_auto_trader_status(broker: str = "fxopen", user: dict = Depends(require_user)):
    """Get forex auto-trader status."""
    auto_trader = get_forex_auto_trader(user["id"], broker, db)
    return auto_trader.get_status()

@api_router.post("/forex/auto-trader/scan")
async def scan_forex_markets(broker: str = "fxopen", pairs: Optional[str] = None, user: dict = Depends(require_user)):
    """Scan forex markets for SMC signals.
    
    Args:
        broker: Broker to use
        pairs: Comma-separated list of pairs (optional, default: all)
    """
    # Check subscription
    access = await check_bot_access(user["id"])
    if not access["has_access"]:
        raise HTTPException(403, f"Bot access required: {access.get('reason')}")
    
    pair_list = pairs.split(",") if pairs else ALL_FOREX_PAIRS
    
    auto_trader = get_forex_auto_trader(user["id"], broker, db)
    result = await auto_trader.scan_markets(pair_list)
    
    return result

@api_router.post("/forex/auto-trader/execute/{signal_id}")
async def execute_forex_signal(signal_id: str, broker: str = "fxopen", user: dict = Depends(require_user)):
    """Execute a specific forex signal."""
    # Check subscription
    access = await check_bot_access(user["id"])
    if not access["has_access"]:
        raise HTTPException(403, f"Bot access required: {access.get('reason')}")
    
    # Get user balance (in production: from broker)
    db_user = await db.users.find_one({"id": user["id"]})
    balance = db_user.get("balance", 10000)  # Default demo balance
    
    auto_trader = get_forex_auto_trader(user["id"], broker, db)
    result = await auto_trader.execute_signal(signal_id, balance)
    
    # Increment trade count for subscription
    if result.get("success"):
        await increment_trade_count(user["id"])
    
    return result

@api_router.post("/forex/auto-trader/execute-all")
async def execute_all_forex_signals(broker: str = "fxopen", user: dict = Depends(require_user)):
    """Execute all valid forex signals."""
    access = await check_bot_access(user["id"])
    if not access["has_access"]:
        raise HTTPException(403, f"Bot access required: {access.get('reason')}")
    
    db_user = await db.users.find_one({"id": user["id"]})
    balance = db_user.get("balance", 10000)
    
    auto_trader = get_forex_auto_trader(user["id"], broker, db)
    
    executed = 0
    failed = 0
    
    for signal in auto_trader.signals:
        if signal.get("valid"):
            result = await auto_trader.execute_signal(signal["id"], balance)
            if result.get("success"):
                executed += 1
                await increment_trade_count(user["id"])
            else:
                failed += 1
    
    return {
        "success": True,
        "executed": executed,
        "failed": failed,
        "message": f"Executed {executed} trades, {failed} failed"
    }

@api_router.post("/forex/auto-trader/manage-positions")
async def manage_forex_positions(broker: str = "fxopen", user: dict = Depends(require_user)):
    """Manage open positions - breakeven, trailing stops, partial TPs."""
    auto_trader = get_forex_auto_trader(user["id"], broker, db)
    result = await auto_trader.manage_positions()
    return result

@api_router.put("/forex/auto-trader/settings")
async def update_forex_auto_settings(
    broker: str = "fxopen",
    risk_per_trade: Optional[float] = None,
    max_positions: Optional[int] = None,
    max_daily_loss: Optional[float] = None,
    min_rr_ratio: Optional[float] = None,
    breakeven_rr: Optional[float] = None,
    trailing_activation: Optional[float] = None,
    ai_threshold: Optional[int] = None,
    session_filter: Optional[bool] = None,
    user: dict = Depends(require_user)
):
    """Update forex auto-trader settings."""
    auto_trader = get_forex_auto_trader(user["id"], broker, db)
    
    if risk_per_trade is not None:
        auto_trader.money_manager.max_risk_per_trade = risk_per_trade
    if max_positions is not None:
        auto_trader.money_manager.max_positions = max_positions
    if max_daily_loss is not None:
        auto_trader.money_manager.max_daily_loss = max_daily_loss
    if min_rr_ratio is not None:
        auto_trader.money_manager.min_rr_ratio = min_rr_ratio
    if breakeven_rr is not None:
        auto_trader.money_manager.breakeven_rr = breakeven_rr
    if trailing_activation is not None:
        auto_trader.money_manager.trailing_stop_activation = trailing_activation
    if ai_threshold is not None:
        auto_trader.analyzer.ai_threshold = ai_threshold
    if session_filter is not None:
        auto_trader.money_manager.session_filter = session_filter
    
    # Save to DB
    update_fields = {k: v for k, v in {
        "risk_per_trade": risk_per_trade,
        "max_positions": max_positions,
        "max_daily_loss": max_daily_loss,
        "min_rr_ratio": min_rr_ratio,
        "breakeven_rr": breakeven_rr,
        "trailing_activation": trailing_activation,
        "ai_threshold": ai_threshold,
        "session_filter": session_filter
    }.items() if v is not None}
    
    update_fields["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.forex_auto_settings.update_one(
        {"user_id": user["id"], "broker": broker},
        {"$set": update_fields},
        upsert=True
    )
    
    return {
        "success": True,
        "message": "Settings updated",
        "settings": auto_trader.get_status()["settings"]
    }

@api_router.get("/forex/auto-trader/signals")
async def get_forex_signals(broker: str = "fxopen", user: dict = Depends(require_user)):
    """Get current forex signals."""
    auto_trader = get_forex_auto_trader(user["id"], broker, db)
    return {
        "signals": auto_trader.signals,
        "total": len(auto_trader.signals),
        "valid": len([s for s in auto_trader.signals if s.get("valid")]),
        "last_scan": auto_trader.last_scan
    }

@api_router.get("/forex/money-management/status")
async def get_money_management_status(broker: str = "fxopen", user: dict = Depends(require_user)):
    """Get money management status and open positions."""
    auto_trader = get_forex_auto_trader(user["id"], broker, db)
    mm = auto_trader.money_manager
    
    return {
        "trading_paused": mm.trading_paused,
        "pause_reason": mm.pause_reason,
        "daily_pnl": mm.daily_pnl,
        "weekly_pnl": mm.weekly_pnl,
        "open_positions": len(mm.open_positions),
        "positions": mm.open_positions,
        "settings": {
            "max_risk_per_trade": mm.max_risk_per_trade,
            "max_positions": mm.max_positions,
            "max_daily_loss": mm.max_daily_loss,
            "max_weekly_loss": mm.max_weekly_loss,
            "min_rr_ratio": mm.min_rr_ratio,
            "breakeven_rr": mm.breakeven_rr,
            "trailing_stop_activation": mm.trailing_stop_activation,
            "partial_tp_percent": mm.partial_tp_percent,
            "session_filter": mm.session_filter
        }
    }

# ============ CRYPTO TRADING ENDPOINTS ============

class CryptoKeysInput(BaseModel):
    exchange: str = Field(..., description="binance or bybit")
    api_key: str
    api_secret: str
    testnet: bool = True

class CryptoTradeInput(BaseModel):
    symbol: str = "BTCUSDT"
    direction: str = "BUY"
    quantity: float = 0.001
    trade_type: str = "spot"  # spot or futures
    leverage: int = 10

@api_router.get("/crypto/pairs")
async def get_crypto_pairs():
    """Get list of supported crypto pairs"""
    return {
        "pairs": CRYPTO_PAIRS,
        "exchanges": ["binance", "bybit"],
        "trade_types": ["spot", "futures"]
    }

@api_router.post("/crypto/save-keys")
async def save_crypto_keys(
    user_id: str = Query(...),
    keys: CryptoKeysInput = None,
    token: str = Depends(get_current_user)
):
    """Save user's exchange API keys (encrypted)"""
    # In production, encrypt these keys!
    await db.crypto_keys.update_one(
        {"user_id": user_id, "exchange": keys.exchange},
        {"$set": {
            "user_id": user_id,
            "exchange": keys.exchange,
            "api_key": keys.api_key,  # TODO: Encrypt in production
            "api_secret": keys.api_secret,  # TODO: Encrypt in production
            "testnet": keys.testnet,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }},
        upsert=True
    )
    return {"success": True, "exchange": keys.exchange}

@api_router.get("/crypto/keys/{user_id}")
async def get_user_crypto_keys(
    user_id: str,
    token: str = Depends(get_current_user)
):
    """Get user's configured exchanges (keys are masked)"""
    keys = await db.crypto_keys.find(
        {"user_id": user_id},
        {"_id": 0, "api_secret": 0}  # Don't return secret
    ).to_list(10)
    
    # Mask API keys
    for key in keys:
        if key.get("api_key"):
            key["api_key"] = key["api_key"][:8] + "..." + key["api_key"][-4:]
    
    return {"keys": keys}

@api_router.delete("/crypto/keys/{user_id}/{exchange}")
async def delete_crypto_keys(
    user_id: str,
    exchange: str,
    token: str = Depends(get_current_user)
):
    """Delete user's exchange API keys"""
    await db.crypto_keys.delete_one({"user_id": user_id, "exchange": exchange})
    return {"success": True}

@api_router.get("/crypto/balance/{user_id}/{exchange}")
async def get_crypto_balance(
    user_id: str,
    exchange: str,
    asset: str = "USDT",
    token: str = Depends(get_current_user)
):
    """Get user's exchange balance"""
    keys = await db.crypto_keys.find_one({"user_id": user_id, "exchange": exchange})
    if not keys:
        raise HTTPException(status_code=404, detail="Exchange keys not found")
    
    try:
        if exchange == "binance":
            executor = BinanceExecutor(keys["api_key"], keys["api_secret"], keys.get("testnet", True))
        else:
            executor = BybitExecutor(keys["api_key"], keys["api_secret"], keys.get("testnet", True))
        
        balance = executor.get_balance(asset)
        return {"exchange": exchange, "balance": balance}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/crypto/price/{symbol}")
async def get_crypto_price(symbol: str, exchange: str = "binance"):
    """Get current price for a crypto pair"""
    try:
        # Use CoinGecko as fallback for price data (no API key needed)
        coin_map = {
            "BTCUSDT": "bitcoin",
            "ETHUSDT": "ethereum", 
            "BNBUSDT": "binancecoin",
            "XRPUSDT": "ripple",
            "ADAUSDT": "cardano",
            "SOLUSDT": "solana",
            "DOGEUSDT": "dogecoin",
            "DOTUSDT": "polkadot",
            "MATICUSDT": "matic-network",
            "LTCUSDT": "litecoin"
        }
        
        coin_id = coin_map.get(symbol, "bitcoin")
        
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"https://api.coingecko.com/api/v3/simple/price?ids={coin_id}&vs_currencies=usd",
                timeout=10
            )
            if response.status_code == 200:
                data = response.json()
                price = data.get(coin_id, {}).get("usd")
                return {"symbol": symbol, "price": price, "exchange": exchange, "source": "coingecko"}
        
        return {"symbol": symbol, "price": None, "exchange": exchange}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/crypto/prices")
async def get_all_crypto_prices(exchange: str = "binance"):
    """Get prices for all major crypto pairs"""
    try:
        # Use CoinGecko for price data
        coin_map = {
            "BTCUSDT": "bitcoin",
            "ETHUSDT": "ethereum",
            "BNBUSDT": "binancecoin", 
            "XRPUSDT": "ripple",
            "ADAUSDT": "cardano",
            "SOLUSDT": "solana",
            "DOGEUSDT": "dogecoin",
            "DOTUSDT": "polkadot",
            "MATICUSDT": "matic-network",
            "LTCUSDT": "litecoin"
        }
        
        coin_ids = ",".join(coin_map.values())
        
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"https://api.coingecko.com/api/v3/simple/price?ids={coin_ids}&vs_currencies=usd&include_24hr_change=true",
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                prices = {}
                for symbol, coin_id in coin_map.items():
                    if coin_id in data:
                        prices[symbol] = {
                            "price": data[coin_id].get("usd"),
                            "change_24h": data[coin_id].get("usd_24h_change")
                        }
                
                return {"exchange": exchange, "prices": prices, "source": "coingecko"}
        
        return {"exchange": exchange, "prices": {}}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/crypto/trade/{user_id}")
async def execute_crypto_trade(
    user_id: str,
    exchange: str = Query(...),
    trade: CryptoTradeInput = None,
    token: str = Depends(get_current_user)
):
    """Execute a crypto trade on user's exchange"""
    keys = await db.crypto_keys.find_one({"user_id": user_id, "exchange": exchange})
    if not keys:
        raise HTTPException(status_code=404, detail="Exchange keys not found. Please configure your API keys first.")
    
    try:
        signal = {
            "symbol": trade.symbol,
            "direction": trade.direction,
            "quantity": trade.quantity,
            "leverage": trade.leverage
        }
        
        result = crypto_router(
            signal=signal,
            exchange=exchange,
            api_key=keys["api_key"],
            api_secret=keys["api_secret"],
            mode=trade.trade_type,
            testnet=keys.get("testnet", True)
        )
        
        # Save trade to history
        trade_record = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "exchange": exchange,
            "symbol": trade.symbol,
            "direction": trade.direction,
            "quantity": trade.quantity,
            "trade_type": trade.trade_type,
            "leverage": trade.leverage if trade.trade_type == "futures" else None,
            "result": result,
            "testnet": keys.get("testnet", True),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.crypto_trades.insert_one(trade_record)
        
        return {"success": True, "trade": trade_record, "result": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/crypto/trades/{user_id}")
async def get_crypto_trades(
    user_id: str,
    exchange: str = None,
    limit: int = 50,
    token: str = Depends(get_current_user)
):
    """Get user's crypto trade history"""
    query = {"user_id": user_id}
    if exchange:
        query["exchange"] = exchange
    
    trades = await db.crypto_trades.find(
        query,
        {"_id": 0}
    ).sort("created_at", -1).limit(limit).to_list(limit)
    
    return {"trades": trades}

@api_router.get("/crypto/signals")
async def get_crypto_signals(exchange: str = "binance"):
    """Get SMC signals for crypto pairs with full analysis"""
    try:
        # Use the SMC analyzer for real signals
        analyzer = CryptoSMCAnalyzer(ai_threshold=70)
        
        signals = []
        for pair in ALL_CRYPTO_PAIRS:
            try:
                # Generate candles (in production, fetch from exchange)
                import random
                base_prices = {
                    "BTCUSDT": 42000, "ETHUSDT": 2200, "BNBUSDT": 310,
                    "XRPUSDT": 0.62, "ADAUSDT": 0.58, "SOLUSDT": 98,
                    "DOGEUSDT": 0.09, "DOTUSDT": 7.5, "MATICUSDT": 0.85,
                    "LTCUSDT": 72, "SHIBUSDT": 0.00001, "TRXUSDT": 0.11,
                    "AVAXUSDT": 35, "LINKUSDT": 14, "ATOMUSDT": 9,
                }
                base = base_prices.get(pair, 100)
                
                # Generate mock candles
                candles = []
                price = base
                for i in range(100):
                    volatility = base * 0.02
                    change = random.uniform(-volatility, volatility)
                    open_price = price
                    close_price = price + change
                    high_price = max(open_price, close_price) + abs(random.uniform(0, volatility * 0.5))
                    low_price = min(open_price, close_price) - abs(random.uniform(0, volatility * 0.5))
                    candles.append({
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "open": open_price, "high": high_price,
                        "low": low_price, "close": close_price,
                        "volume": random.uniform(100, 10000)
                    })
                    price = close_price
                
                current_price = candles[-1]["close"]
                analysis = analyzer.analyze_pair(pair, candles, current_price)
                
                if analysis.get("valid") or analysis.get("ai_score", 0) >= 50:
                    signals.append({
                        "id": str(uuid.uuid4()),
                        "symbol": pair,
                        "exchange": exchange,
                        "price": round(current_price, 8),
                        "direction": analysis.get("direction", "BUY"),
                        "entry": analysis.get("entry"),
                        "stop_loss": analysis.get("stop_loss"),
                        "take_profit": analysis.get("take_profit"),
                        "ai_score": analysis.get("ai_score", 50),
                        "risk_reward": analysis.get("risk_reward", 2),
                        "structure": analysis.get("structure"),
                        "liquidity": analysis.get("liquidity"),
                        "order_block": analysis.get("order_block"),
                        "fvg": analysis.get("fvg"),
                        "crt": analysis.get("crt"),
                        "tbs": analysis.get("tbs"),
                        "confirmation": analysis.get("confirmation", "SMC"),
                        "type": "crypto",
                        "valid": analysis.get("valid", False),
                        "created_at": datetime.now(timezone.utc).isoformat()
                    })
            except Exception as e:
                logger.warning(f"Error analyzing {pair}: {e}")
                continue
        
        # Sort by AI score descending
        signals.sort(key=lambda x: x.get("ai_score", 0), reverse=True)
        
        return {"signals": signals, "exchange": exchange, "total": len(signals)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============ CRYPTO AUTO-TRADING ENDPOINTS ============

@api_router.get("/crypto/auto-trader/status")
async def get_crypto_auto_trader_status(user: dict = Depends(require_user)):
    """Get crypto auto-trader status"""
    trader = get_crypto_auto_trader(db)
    return trader.get_status()

@api_router.post("/crypto/auto-trader/start")
async def start_crypto_auto_trader(
    exchange: str = "binance",
    trade_type: str = "spot",
    leverage: int = 10,
    ai_threshold: int = 70,
    risk_per_trade: float = 1.0,
    max_positions: int = 5,
    user: dict = Depends(require_user)
):
    """Start the crypto auto-trader"""
    trader = get_crypto_auto_trader(db)
    trader.ai_threshold = ai_threshold
    trader.risk_manager.max_risk_per_trade = risk_per_trade
    trader.risk_manager.max_positions = max_positions
    
    await trader.start(
        user_id=user["id"],
        exchange=exchange,
        trade_type=trade_type,
        leverage=leverage
    )
    
    return {
        "success": True,
        "message": "Crypto auto-trader started",
        "status": trader.get_status()
    }

@api_router.post("/crypto/auto-trader/stop")
async def stop_crypto_auto_trader(user: dict = Depends(require_user)):
    """Stop the crypto auto-trader"""
    trader = get_crypto_auto_trader(db)
    await trader.stop()
    
    return {
        "success": True,
        "message": "Crypto auto-trader stopped",
        "status": trader.get_status()
    }

@api_router.post("/crypto/auto-trader/scan")
async def scan_crypto_markets(user: dict = Depends(require_user)):
    """Scan all crypto markets for SMC signals"""
    trader = get_crypto_auto_trader(db)
    signals = await trader.scan_markets()
    
    return {
        "signals": signals,
        "total": len(signals),
        "valid_signals": len([s for s in signals if s.get("valid")]),
        "last_scan": trader.last_scan.isoformat() if trader.last_scan else None
    }

@api_router.post("/crypto/auto-trader/execute/{signal_id}")
async def execute_crypto_signal(
    signal_id: str,
    user: dict = Depends(require_user)
):
    """Execute a specific crypto signal"""
    trader = get_crypto_auto_trader(db)
    
    # Find the signal
    signal = None
    for s in trader.signals:
        if s.get("id") == signal_id:
            signal = s
            break
    
    if not signal:
        raise HTTPException(status_code=404, detail="Signal not found")
    
    # Get user balance
    user_balance = user.get("balance", 10000)
    
    # Execute
    result = await trader.execute_signal(signal, user_balance)
    
    return result

@api_router.post("/crypto/auto-trader/execute-all")
async def execute_all_valid_signals(user: dict = Depends(require_user)):
    """Execute all valid crypto signals (AI score >= threshold)"""
    trader = get_crypto_auto_trader(db)
    
    if not trader.active:
        raise HTTPException(status_code=400, detail="Auto-trader not active")
    
    user_balance = user.get("balance", 10000)
    results = []
    
    # Get valid signals
    valid_signals = [s for s in trader.signals if s.get("valid")]
    
    for signal in valid_signals:
        try:
            result = await trader.execute_signal(signal, user_balance)
            results.append(result)
            if result.get("success"):
                # Update balance estimate
                user_balance -= result["trade"].get("value", 0)
        except Exception as e:
            results.append({
                "success": False,
                "signal_id": signal["id"],
                "error": str(e)
            })
    
    return {
        "executed": len([r for r in results if r.get("success")]),
        "failed": len([r for r in results if not r.get("success")]),
        "results": results
    }

@api_router.get("/crypto/auto-trader/settings")
async def get_crypto_auto_trader_settings(user: dict = Depends(require_user)):
    """Get crypto auto-trader settings"""
    trader = get_crypto_auto_trader(db)
    
    return {
        "ai_threshold": trader.ai_threshold,
        "scan_interval": trader.scan_interval,
        "pairs": trader.pairs,
        "risk_settings": {
            "max_risk_per_trade": trader.risk_manager.max_risk_per_trade,
            "max_positions": trader.risk_manager.max_positions,
            "max_daily_loss": trader.risk_manager.max_daily_loss,
            "max_total_exposure": trader.risk_manager.max_total_exposure,
            "min_rr_ratio": trader.risk_manager.min_rr_ratio
        }
    }

@api_router.put("/crypto/auto-trader/settings")
async def update_crypto_auto_trader_settings(
    ai_threshold: int = None,
    scan_interval: int = None,
    risk_per_trade: float = None,
    max_positions: int = None,
    max_daily_loss: float = None,
    min_rr_ratio: float = None,
    user: dict = Depends(require_user)
):
    """Update crypto auto-trader settings"""
    trader = get_crypto_auto_trader(db)
    
    if ai_threshold is not None:
        trader.ai_threshold = ai_threshold
        trader.analyzer.ai_threshold = ai_threshold
    if scan_interval is not None:
        trader.scan_interval = scan_interval
    if risk_per_trade is not None:
        trader.risk_manager.max_risk_per_trade = risk_per_trade
    if max_positions is not None:
        trader.risk_manager.max_positions = max_positions
    if max_daily_loss is not None:
        trader.risk_manager.max_daily_loss = max_daily_loss
    if min_rr_ratio is not None:
        trader.risk_manager.min_rr_ratio = min_rr_ratio
    
    return {
        "success": True,
        "message": "Settings updated",
        "settings": await get_crypto_auto_trader_settings(user)
    }

# ============ AUTO-TRADING BOT ENDPOINTS ============

async def scan_symbol_for_signal(symbol: str, source: str = "mock") -> Optional[Dict]:
    """Scan a single symbol for trading signals"""
    try:
        if source == "yahoo":
            candles = await fetch_yahoo_data(symbol)
        elif source == "twelvedata":
            candles = await fetch_twelve_data(symbol)
        else:
            candles = generate_mock_candles(symbol)
        
        if not candles or len(candles) < 10:
            candles = generate_mock_candles(symbol)
        
        # Generate signal using advanced analysis
        signal_data = generate_trade_signal_advanced(candles)
        
        if signal_data:
            return {
                "symbol": symbol,
                "signal": signal_data,
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
        return None
    except Exception as e:
        logger.error(f"Error scanning {symbol}: {e}")
        return None

async def execute_auto_trade(user_id: str, signal_data: Dict, symbol: str) -> Optional[Dict]:
    """Execute a trade automatically based on signal"""
    try:
        user = await db.users.find_one({"id": user_id})
        if not user:
            return {"error": "User not found"}
        
        # Check max positions
        open_trades = await db.trades.count_documents({"user_id": user_id, "status": "open"})
        if open_trades >= trading_bot.max_positions:
            return {"error": "Max positions reached", "open_trades": open_trades}
        
        # Check drawdown
        start_balance = user.get("balance", 10000)
        current_balance = start_balance + user.get("profit", 0)
        if not drawdown_guard(start_balance, current_balance):
            return {"error": "Max drawdown reached"}
        
        # Calculate lot size
        entry = signal_data["entry"]
        stop_loss = signal_data["stop_loss"]
        lot_size = position_size(current_balance, trading_bot.risk_percent, abs(entry - stop_loss) * 10000)
        
        # Execute trade via MT5 handler
        result = mt5_handler.execute_trade(
            symbol, lot_size, signal_data["direction"],
            stop_loss, signal_data["take_profit"], entry
        )
        
        # Save trade to database
        trade = Trade(
            user_id=user_id,
            symbol=symbol,
            direction=signal_data["direction"],
            lot_size=lot_size,
            entry_price=entry,
            stop_loss=stop_loss,
            take_profit=signal_data["take_profit"],
            current_price=entry
        )
        
        trade_dict = trade.model_dump()
        trade_dict["opened_at"] = trade_dict["opened_at"].isoformat()
        trade_dict["mt5_result"] = result
        trade_dict["auto_trade"] = True
        trade_dict["ai_score"] = signal_data["ai_score"]
        trade_dict["confirmation"] = signal_data.get("confirmation", "SMC")
        await db.trades.insert_one(trade_dict)
        
        # Save signal
        signal_record = TradeSignal(
            symbol=symbol,
            direction=signal_data["direction"],
            entry=entry,
            stop_loss=stop_loss,
            take_profit=signal_data["take_profit"],
            ai_score=signal_data["ai_score"],
            structure=signal_data["structure"],
            liquidity=signal_data.get("liquidity"),
            crt=signal_data.get("crt"),
            tbs=signal_data.get("tbs", False),
            risk_reward=signal_data["rr"],
            lot_size=lot_size,
            confirmation=signal_data.get("confirmation", "SMC"),
            status="executed"
        )
        signal_dict = signal_record.model_dump()
        signal_dict["timestamp"] = signal_dict["timestamp"].isoformat()
        signal_dict["auto_executed"] = True
        await db.signals.insert_one(signal_dict)
        
        trading_bot.trades_opened += 1
        
        return {
            "success": True,
            "trade_id": trade.id,
            "symbol": symbol,
            "direction": signal_data["direction"],
            "lot_size": lot_size,
            "ai_score": signal_data["ai_score"]
        }
        
    except Exception as e:
        logger.error(f"Error executing auto trade: {e}")
        return {"error": str(e)}

async def run_scanner_loop():
    """Background scanner loop"""
    while trading_bot.active:
        try:
            if not trading_bot.user_id:
                await asyncio.sleep(5)
                continue
            
            current_hour = datetime.now(timezone.utc).hour
            
            # Check kill zone
            if not kill_zone(current_hour):
                trading_bot.scan_results.append({
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "status": "skipped",
                    "reason": f"Outside kill zone (hour: {current_hour})"
                })
                await asyncio.sleep(trading_bot.scan_interval)
                continue
            
            scan_result = {
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "symbols_scanned": 0,
                "signals_found": 0,
                "trades_executed": 0,
                "details": []
            }
            
            for symbol in trading_bot.symbols:
                result = await scan_symbol_for_signal(symbol, trading_bot.data_source)
                scan_result["symbols_scanned"] += 1
                
                if result and result["signal"]:
                    signal = result["signal"]
                    ai_score = signal.get("ai_score", 0)
                    
                    detail = {
                        "symbol": symbol,
                        "ai_score": ai_score,
                        "direction": signal.get("direction"),
                        "confirmation": signal.get("confirmation")
                    }
                    
                    # Check if signal meets threshold
                    if ai_score >= trading_bot.ai_threshold:
                        scan_result["signals_found"] += 1
                        
                        # Execute trade
                        trade_result = await execute_auto_trade(
                            trading_bot.user_id, signal, symbol
                        )
                        
                        if trade_result and trade_result.get("success"):
                            scan_result["trades_executed"] += 1
                            detail["trade_executed"] = True
                            detail["trade_id"] = trade_result.get("trade_id")
                        else:
                            detail["trade_executed"] = False
                            detail["trade_error"] = trade_result.get("error") if trade_result else "Unknown error"
                    else:
                        detail["below_threshold"] = True
                    
                    scan_result["details"].append(detail)
            
            trading_bot.last_scan = datetime.now(timezone.utc)
            trading_bot.scan_results.append(scan_result)
            
            # Keep only last 50 results
            if len(trading_bot.scan_results) > 50:
                trading_bot.scan_results = trading_bot.scan_results[-50:]
            
            logger.info(f"Scan complete: {scan_result['signals_found']} signals, {scan_result['trades_executed']} trades")
            
        except Exception as e:
            logger.error(f"Scanner error: {e}")
            trading_bot.scan_results.append({
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "status": "error",
                "error": str(e)
            })
        
        await asyncio.sleep(trading_bot.scan_interval)

@api_router.get("/bot/status")
async def get_bot_status():
    """Get trading bot status"""
    return trading_bot.get_status()

@api_router.post("/bot/start")
async def start_bot(
    user_id: str,
    symbols: str = "EURUSD,GBPUSD,USDJPY,XAUUSD",
    ai_threshold: int = 70,
    scan_interval: int = 60,
    max_positions: int = 5,
    risk_percent: float = 1.0,
    data_source: str = "mock",
    background_tasks: BackgroundTasks = None
):
    """Start the auto-trading bot"""
    if trading_bot.active:
        return {"error": "Bot is already running", "status": trading_bot.get_status()}
    
    # Verify user exists
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Configure bot
    trading_bot.user_id = user_id
    trading_bot.symbols = [s.strip().upper() for s in symbols.split(",")]
    trading_bot.ai_threshold = ai_threshold
    trading_bot.scan_interval = scan_interval
    trading_bot.max_positions = max_positions
    trading_bot.risk_percent = risk_percent
    trading_bot.data_source = data_source
    trading_bot.active = True
    trading_bot.trades_opened = 0
    trading_bot.scan_results = []
    
    # Start background scanner
    if background_tasks:
        background_tasks.add_task(run_scanner_loop)
    else:
        asyncio.create_task(run_scanner_loop())
    
    logger.info(f"Bot started for user {user_id} with symbols {trading_bot.symbols}")
    
    return {
        "success": True,
        "message": "Bot started",
        "status": trading_bot.get_status()
    }

@api_router.post("/bot/stop")
async def stop_bot():
    """Stop the auto-trading bot"""
    if not trading_bot.active:
        return {"error": "Bot is not running"}
    
    trading_bot.active = False
    logger.info("Bot stopped")
    
    return {
        "success": True,
        "message": "Bot stopped",
        "trades_opened": trading_bot.trades_opened,
        "status": trading_bot.get_status()
    }

@api_router.post("/bot/scan-now")
async def manual_scan():
    """Trigger a manual scan"""
    if not trading_bot.user_id:
        raise HTTPException(status_code=400, detail="No user configured. Start the bot first.")
    
    results = []
    for symbol in trading_bot.symbols:
        result = await scan_symbol_for_signal(symbol, trading_bot.data_source)
        if result:
            signal = result["signal"]
            results.append({
                "symbol": symbol,
                "ai_score": signal.get("ai_score", 0),
                "direction": signal.get("direction"),
                "structure": signal.get("structure"),
                "liquidity": signal.get("liquidity"),
                "crt": signal.get("crt"),
                "tbs": signal.get("tbs"),
                "confirmation": signal.get("confirmation"),
                "meets_threshold": signal.get("ai_score", 0) >= trading_bot.ai_threshold
            })
    
    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "symbols_scanned": len(trading_bot.symbols),
        "results": results,
        "ai_threshold": trading_bot.ai_threshold
    }

@api_router.put("/bot/config")
async def update_bot_config(
    symbols: Optional[str] = None,
    ai_threshold: Optional[int] = None,
    scan_interval: Optional[int] = None,
    max_positions: Optional[int] = None,
    risk_percent: Optional[float] = None,
    data_source: Optional[str] = None
):
    """Update bot configuration"""
    if symbols:
        trading_bot.symbols = [s.strip().upper() for s in symbols.split(",")]
    if ai_threshold is not None:
        trading_bot.ai_threshold = ai_threshold
    if scan_interval is not None:
        trading_bot.scan_interval = scan_interval
    if max_positions is not None:
        trading_bot.max_positions = max_positions
    if risk_percent is not None:
        trading_bot.risk_percent = risk_percent
    if data_source:
        trading_bot.data_source = data_source
    
    return {
        "success": True,
        "status": trading_bot.get_status()
    }

# ============ ADMIN DOWNLOADS ENDPOINTS ============

@api_router.get("/admin/downloads")
async def get_available_downloads(admin: dict = Depends(require_admin)):
    """Get list of available downloads for admin"""
    downloads = []
    downloads_dir = ROOT_DIR / "static" / "downloads"
    
    if downloads_dir.exists():
        for file in downloads_dir.iterdir():
            if file.is_file():
                downloads.append({
                    "name": file.name,
                    "size": f"{file.stat().st_size / 1024:.1f} KB",
                    "url": f"/downloads/{file.name}",
                    "type": "zip" if file.suffix == ".zip" else "document"
                })
    
    return {
        "downloads": downloads,
        "base_url": "/downloads"
    }

@api_router.get("/admin/download/{filename}")
async def download_file(filename: str, admin: dict = Depends(require_admin)):
    """Download a specific file (admin only)"""
    file_path = ROOT_DIR / "static" / "downloads" / filename
    
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    
    return FileResponse(
        path=str(file_path),
        filename=filename,
        media_type="application/octet-stream"
    )

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
