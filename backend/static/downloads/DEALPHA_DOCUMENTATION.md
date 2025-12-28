# DEALPHA TRADING PLATFORM - COMPLETE DOCUMENTATION v4.0

## TABLE OF CONTENTS
1. Project Overview
2. Architecture & Modules
3. Features Summary
4. Local Installation Guide
5. AWS Deployment Guide
6. Shared Hosting Guide
7. MT5 Integration Guide
8. Crypto Exchange Integration (NEW)
9. API Reference
10. Database Schema
11. Troubleshooting

---

## 1. PROJECT OVERVIEW

Dealpha is an AI-powered Smart Money Concepts (SMC) trading platform featuring:
- **Forex Trading**: MT5 integration with SMC analysis
- **Crypto Trading**: Binance & Bybit spot/futures (NEW)
- **Pool Trading**: Daily percentage returns
- Multi-level referral system (10 levels)
- Ranking & rewards system (5 tiers)
- Real-time signal observer (300 slots)
- Live P&L tracking with simulated price movement

---

## 2. ARCHITECTURE & MODULES

### System Flow
```
Client → API → Auth → Core Domain → Execution → Finance
                                  ↓
                    ┌─────────────┼─────────────┐
                    │             │             │
                   MT5        Binance        Bybit
                 (Forex)      (Crypto)      (Crypto)
```

### Backend Modules

```
/backend/
├── server.py                 # Main FastAPI application
├── core/                     # Trading Logic
│   ├── smc_engine.py        # SMC Scanner & Analysis
│   ├── crt_engine.py        # CRT Detection (crt_ok)
│   ├── tbs_engine.py        # Time-Based Structure (tbs_ok)
│   ├── ai_engine.py         # AI Scoring (quick_score)
│   ├── risk_engine.py       # Risk Management (rr_ok)
│   ├── killzone.py          # Kill Zone Detection
│   ├── decision_engine.py   # 7-Rule Trade Approval
│   └── guard.py             # CoreGuard Security
├── market/                   # Market Data
│   ├── data_feed.py         # Price Data Feed
│   ├── screener.py          # MarketScreener
│   ├── listener.py          # MarketListener
│   └── mtf_builder.py       # Multi-Timeframe Builder
├── execution/                # Trade Execution
│   ├── mt5_executor.py      # MT5 Integration (Forex)
│   ├── binance_executor.py  # Binance Spot & Futures (NEW)
│   ├── bybit_executor.py    # Bybit Spot & Perpetuals (NEW)
│   ├── crypto_router.py     # Crypto Trade Router (NEW)
│   ├── pool_executor.py     # Pool Trading
│   ├── trade_router.py      # Trade Router
│   └── profit_guard.py      # Profit Protection
├── finance/                  # Financial Operations
│   ├── wallets.py           # Wallet Class
│   ├── withdrawals.py       # Withdrawal (can_withdraw)
│   ├── pool_rules.py        # DailyPoolRules
│   └── reports.py           # Report Generator
├── infrastructure/           # Infrastructure
│   ├── redis_cache.py       # Redis Cache (set_mtf, get_mtf)
│   ├── kafka_bus.py         # Kafka (publish)
│   ├── audit.py             # Audit & Trade Pipeline
│   └── locks.py             # Distributed Locks
└── api/                      # API Layer
    ├── auth.py              # JWT Auth (generate_token, verify_token)
    ├── gateway.py           # API Gateway
    └── rate_limit.py        # Rate Limiting
```

---

## 3. FEATURES SUMMARY

### Trading Modes

| Mode | Exchange | Type | Description |
|------|----------|------|-------------|
| Forex | MT5 | Live/Demo | Traditional forex with SMC signals |
| Crypto Spot | Binance/Bybit | Live/Testnet | Buy/sell actual crypto |
| Crypto Futures | Binance/Bybit | Live/Testnet | Leverage trading (1x-125x) |
| Pool Trading | Internal | Simulated | Daily % returns on pooled capital |

### Supported Crypto Pairs
```
BTCUSDT, ETHUSDT, BNBUSDT, XRPUSDT, ADAUSDT,
SOLUSDT, DOGEUSDT, DOTUSDT, MATICUSDT, LTCUSDT
```

### Core Trading Functions

```python
# SMC Analysis
from core import SMCScanner, crt_ok, tbs_ok, killzone, quick_score, rr_ok

crt_ok(candles)      # CRT pattern detection
tbs_ok(15)           # Time-based structure (15+ min)
killzone(8)          # London session check
killzone(14)         # NY session check
quick_score({...})   # AI score 0-100
rr_ok(1.0, 0.9, 1.4) # Risk-reward >= 3

# Crypto Execution
from execution import execute_binance, execute_bybit, crypto_router

execute_binance(signal, api_key, api_secret, mode="spot")
execute_bybit(signal, api_key, api_secret, mode="perpetual")
crypto_router(signal, "binance", api_key, api_secret, "futures")
```

---

## 4. LOCAL INSTALLATION GUIDE

### Prerequisites
- Python 3.11+
- Node.js 18+
- MongoDB 6+
- Redis (optional)

### Backend Setup
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Configure .env
MONGO_URL=mongodb://localhost:27017
DB_NAME=dealpha
JWT_SECRET=your-secret-key
ADMIN_EMAIL=admin@dealpha.com
ADMIN_PASSWORD=Dealpha@2024

# Start
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

### Frontend Setup
```bash
cd frontend
yarn install
echo "REACT_APP_BACKEND_URL=http://localhost:8001" > .env
yarn start
```

---

## 5. AWS DEPLOYMENT GUIDE

### EC2 Setup (Ubuntu 22.04)

```bash
# Install dependencies
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs python3.11 python3.11-venv nginx

# MongoDB
wget -qO - https://www.mongodb.org/static/pgp/server-7.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
sudo apt update && sudo apt install -y mongodb-org
sudo systemctl start mongod && sudo systemctl enable mongod

# Deploy code
sudo mkdir -p /var/www/dealpha
cd /var/www/dealpha
# Upload via SCP or Git

# Backend
cd backend
python3.11 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Frontend
cd ../frontend
npm install && npm run build
```

### Nginx Configuration
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        root /var/www/dealpha/frontend/build;
        try_files $uri /index.html;
    }

    location /api {
        proxy_pass http://127.0.0.1:8001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### Systemd Service
```ini
[Unit]
Description=Dealpha Backend
After=network.target mongod.service

[Service]
User=ubuntu
WorkingDirectory=/var/www/dealpha/backend
Environment="PATH=/var/www/dealpha/backend/venv/bin"
ExecStart=/var/www/dealpha/backend/venv/bin/uvicorn server:app --host 127.0.0.1 --port 8001
Restart=always

[Install]
WantedBy=multi-user.target
```

### SSL Certificate
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

---

## 6. SHARED HOSTING GUIDE

### cPanel Setup
1. Create Python App (3.11)
2. Upload backend/ to app root
3. Set startup file: server.py, entry point: app
4. Install: `pip install -r requirements.txt`
5. Upload frontend/build/ to public_html

### .htaccess
```apache
RewriteEngine On
RewriteCond %{REQUEST_URI} ^/api
RewriteRule ^api/(.*)$ http://localhost:8001/api/$1 [P,L]
RewriteCond %{REQUEST_FILENAME} !-f
RewriteRule ^ index.html [L]
```

---

## 7. MT5 INTEGRATION GUIDE

### Windows VPS Bridge (Recommended)

MT5 only runs on Windows. Setup:

1. **Rent Windows VPS** ($10-20/month)
2. **Install MT5** with broker account
3. **Run bridge script:**

```python
import MetaTrader5 as mt5
import requests
import time

API_URL = "https://your-dealpha-domain.com/api"

def connect_mt5():
    if not mt5.initialize():
        return False
    return True

def execute_signal(signal):
    tick = mt5.symbol_info_tick(signal['symbol'])
    price = tick.ask if signal['direction'] == 'BUY' else tick.bid
    
    request = {
        "action": mt5.TRADE_ACTION_DEAL,
        "symbol": signal['symbol'],
        "volume": signal.get('lot', 0.01),
        "type": mt5.ORDER_TYPE_BUY if signal['direction'] == 'BUY' else mt5.ORDER_TYPE_SELL,
        "price": price,
        "sl": signal.get('stop_loss', 0),
        "tp": signal.get('take_profit', 0),
        "magic": 234000,
        "comment": "Dealpha Bot",
    }
    return mt5.order_send(request)

def poll_signals():
    while True:
        res = requests.get(f"{API_URL}/signals/pending")
        for signal in res.json().get('signals', []):
            if signal.get('approved'):
                execute_signal(signal)
        time.sleep(5)

if __name__ == "__main__":
    if connect_mt5():
        poll_signals()
```

### MetaAPI Cloud (Alternative)
1. Sign up at https://metaapi.cloud
2. Connect MT5 account
3. Use their SDK in backend

---

## 8. CRYPTO EXCHANGE INTEGRATION (NEW)

### User Setup

1. **Go to Crypto Trading page**
2. **Select Exchange** (Binance or Bybit)
3. **Click "Add API Keys"**
4. **Enter API Key & Secret** from exchange
5. **Enable Testnet** for paper trading
6. **Save Keys**

### Getting API Keys

**Binance:**
1. Go to https://www.binance.com/en/my/settings/api-management
2. Create new API key
3. Enable Spot/Futures trading permissions
4. Whitelist IP (recommended)

**Bybit:**
1. Go to https://www.bybit.com/app/user/api-management
2. Create new API key
3. Select permissions (Trade, Wallet)
4. Copy key and secret

### Trading Modes

| Mode | Binance | Bybit | Description |
|------|---------|-------|-------------|
| Spot | ✅ | ✅ | Direct buy/sell |
| Futures | ✅ (1-125x) | ✅ Perpetuals | Leverage trading |
| Testnet | ✅ | ✅ | Paper trading (safe) |

### API Endpoints

```
GET  /api/crypto/pairs              # List supported pairs
GET  /api/crypto/prices             # Get all prices
GET  /api/crypto/price/{symbol}     # Get single price
POST /api/crypto/save-keys          # Save user API keys
GET  /api/crypto/keys/{user_id}     # Get user's exchanges
POST /api/crypto/trade/{user_id}    # Execute trade
GET  /api/crypto/trades/{user_id}   # Trade history
GET  /api/crypto/signals            # SMC signals for crypto
```

### Code Examples

```python
from execution import BinanceExecutor, BybitExecutor, crypto_router

# Binance Spot Trade
binance = BinanceExecutor(api_key, api_secret, testnet=True)
result = binance.spot_order("BTCUSDT", "BUY", 0.001)

# Bybit Futures Trade
bybit = BybitExecutor(api_key, api_secret, testnet=True)
result = bybit.perpetual_order("ETHUSDT", "SELL", 0.01, leverage=10)

# Using Router
signal = {"symbol": "BTCUSDT", "direction": "BUY", "quantity": 0.001}
result = crypto_router(signal, "binance", api_key, api_secret, "spot")
```

---

## 9. API REFERENCE

### Authentication
| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/auth/signup | POST | Register |
| /api/auth/login | POST | Login |
| /api/auth/me | GET | Current user |

### Trading Bot (Forex)
| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/bot/status | GET | Bot status |
| /api/bot/start | POST | Start bot |
| /api/bot/stop | POST | Stop bot |
| /api/bot/scan-now | POST | Manual scan |

### Crypto Trading (NEW)
| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/crypto/pairs | GET | List pairs |
| /api/crypto/prices | GET | All prices |
| /api/crypto/save-keys | POST | Save API keys |
| /api/crypto/trade/{user_id} | POST | Execute trade |
| /api/crypto/trades/{user_id} | GET | Trade history |

### Pool Trading
| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/pool/settings | GET | Pool config |
| /api/pool/invest | POST | Invest |
| /api/pool/withdraw/{id} | POST | Withdraw |

### Admin
| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/admin/users | GET | List users |
| /api/admin/pool-settings | PUT | Update pool |
| /api/admin/downloads | GET | List downloads |

---

## 10. DATABASE SCHEMA

### users
```json
{
  "id": "uuid",
  "email": "string",
  "password_hash": "string",
  "balance": 0.0,
  "profit": 0.0,
  "is_admin": false,
  "trade_mode": "live|pool"
}
```

### crypto_keys (NEW)
```json
{
  "user_id": "uuid",
  "exchange": "binance|bybit",
  "api_key": "encrypted",
  "api_secret": "encrypted",
  "testnet": true,
  "updated_at": "datetime"
}
```

### crypto_trades (NEW)
```json
{
  "id": "uuid",
  "user_id": "uuid",
  "exchange": "binance|bybit",
  "symbol": "BTCUSDT",
  "direction": "BUY|SELL",
  "quantity": 0.001,
  "trade_type": "spot|futures",
  "leverage": 10,
  "testnet": true,
  "result": {},
  "created_at": "datetime"
}
```

### signals
```json
{
  "id": "uuid",
  "symbol": "EURUSD|BTCUSDT",
  "direction": "BUY|SELL",
  "entry": 1.08500,
  "ai_score": 85,
  "type": "forex|crypto"
}
```

---

## 11. TROUBLESHOOTING

### Crypto Trading Issues

**Binance API Restricted**
- Error: "Service unavailable from restricted location"
- Solution: Use VPN or deploy to allowed region

**Invalid API Key**
- Check key permissions (Trade enabled)
- Verify IP whitelist settings
- Try regenerating keys

**Insufficient Balance**
- Check exchange balance
- Verify correct asset (USDT for spot)

### General Issues

**Backend Won't Start**
```bash
tail -f /var/log/supervisor/backend.err.log
```

**MongoDB Connection**
```bash
sudo systemctl status mongod
mongosh --eval "db.adminCommand('ping')"
```

---

## DEFAULT CREDENTIALS

**Admin Login:**
- Email: admin@dealpha.com
- Password: Dealpha@2024

**MT5 Demo:**
- Server: MetaQuotes-Demo
- Login: 5043997125
- Password: 3vAxFc@p

---

## CHANGELOG

### v4.0 (Current)
- ✅ Binance integration (Spot & Futures)
- ✅ Bybit integration (Spot & Perpetuals)
- ✅ User API key management
- ✅ Crypto SMC signals
- ✅ Live P&L tracking for trades
- ✅ 300-slot signal/trade observer

### v3.0
- Pool Trading system
- Ranking & rewards
- Admin downloads

### v2.0
- SMC trading bot
- MT5 integration
- Referral system

---

**Version:** 4.0
**Last Updated:** December 2024
