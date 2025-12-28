# DEALPHA TRADING PLATFORM - COMPLETE DOCUMENTATION

## TABLE OF CONTENTS
1. Project Overview
2. Architecture & Modules
3. Features
4. Local Installation Guide
5. AWS Deployment Guide
6. Shared Hosting Guide
7. MT5 Integration Guide
8. API Reference
9. Database Schema
10. Troubleshooting

---

## 1. PROJECT OVERVIEW

Dealpha is an AI-powered Smart Money Concepts (SMC) trading platform featuring:
- Automated trading bot with institutional analysis
- Multi-level referral system (10 levels)
- Ranking & rewards system (5 tiers)
- Pool Trading with daily returns
- Copy trading functionality
- Crypto wallet management
- Real-time signal observer (300 slots)

---

## 2. ARCHITECTURE & MODULES

### System Flow
```
Client → API → Auth → Core Domain → Execution → Finance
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
│   ├── mt5_executor.py      # MT5 Integration (execute_mt5)
│   ├── pool_executor.py     # Pool Trading (pool_strategy)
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

### Frontend Structure
```
/frontend/src/
├── App.js                    # Main Application
├── pages/                    # Page Components
├── components/               # Reusable Components
├── store/                    # Zustand State
└── utils/                    # API Helpers
```

---

## 3. FEATURES

### Core Trading Functions

```python
# SMC Analysis
from core import SMCScanner, crt_ok, tbs_ok, killzone, quick_score, rr_ok

# CRT Detection
crt_ok(candles)  # Returns True if CRT pattern detected

# Time-Based Structure
tbs_ok(15)  # Returns True if 15+ minutes since structure

# Kill Zone Check
killzone(8)   # True - London session
killzone(14)  # True - NY session

# AI Score (0-100)
quick_score({'smc': True, 'crt': True, 'tbs': True, 'rr': 3})  # → 100

# Risk-Reward Check
rr_ok(entry=1.0, sl=0.9, tp=1.4)  # True if RR >= 3
```

### Execution Functions

```python
from execution import execute_mt5, pool_strategy, trade_router, profit_guard

# MT5 Execution
execute_mt5({'symbol': 'EURUSD', 'direction': 'BUY', 'lot': 0.01})

# Pool Strategy
pool_strategy(signal, daily_percent=2.5)  # → {'status': 'APPROVED', 'percent': 2.5}

# Trade Router
trade_router('BOTH', signal)  # Routes to MT5 and Pool

# Profit Guard
profit_guard({'pnl': 3, 'rr': 3})  # → 'TAKE_PROFIT'
```

### Finance Functions

```python
from finance import Wallet, can_withdraw, DailyPoolRules

# Wallet
w = Wallet(balance=1000)
w.credit(500)  # balance=1500, pnl=500
w.debit(300)   # balance=1200

# Withdrawal Check
can_withdraw(amount=100, profit=500, locked=False)  # True

# Daily Pool Rules
rules = DailyPoolRules()
rules.percent('Monday')     # 2%
rules.percent('Tuesday')    # 5%
rules.weekly_total()        # 17%
```

### Security Functions

```python
from api import generate_token, verify_token, rate_limit
from core import CoreGuard

# JWT Token
token = generate_token('user_123', 'admin', 'device_abc')
payload = verify_token(token, 'device_abc')

# Rate Limiting
rate_limit('user_123', limit=60)  # 60 req/min

# Core Guard
CoreGuard.enforce({'approved': True})  # OK
CoreGuard.enforce({'approved': False}) # → CORE_BYPASS_ATTEMPT
```

---

## 4. LOCAL INSTALLATION GUIDE

### Prerequisites
- Python 3.11+
- Node.js 18+
- MongoDB 6+
- Redis (optional, for caching)

### Step 1: Clone Repository
```bash
git clone https://github.com/your-repo/dealpha.git
cd dealpha
```

### Step 2: Backend Setup
```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your settings:
# MONGO_URL=mongodb://localhost:27017
# DB_NAME=dealpha
# JWT_SECRET=your-secret-key

# Start backend
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

### Step 3: Frontend Setup
```bash
cd frontend

# Install dependencies
yarn install

# Configure environment
echo "REACT_APP_BACKEND_URL=http://localhost:8001" > .env

# Start frontend
yarn start
```

### Step 4: Access Application
- Frontend: http://localhost:3000
- Backend API: http://localhost:8001/docs
- Default Admin: admin@dealpha.com / Dealpha@2024

---

## 5. AWS DEPLOYMENT GUIDE

### Option A: EC2 Deployment

#### Step 1: Launch EC2 Instance
- AMI: Ubuntu 22.04 LTS
- Instance Type: t3.medium (minimum)
- Storage: 30GB SSD
- Security Group: Open ports 22, 80, 443, 8001

#### Step 2: Connect & Install Dependencies
```bash
ssh -i your-key.pem ubuntu@your-ec2-ip

# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install Python 3.11
sudo apt install -y python3.11 python3.11-venv python3-pip

# Install MongoDB
wget -qO - https://www.mongodb.org/static/pgp/server-7.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
sudo apt update && sudo apt install -y mongodb-org
sudo systemctl start mongod && sudo systemctl enable mongod

# Install Nginx
sudo apt install -y nginx

# Install Redis (optional)
sudo apt install -y redis-server
sudo systemctl enable redis-server
```

#### Step 3: Deploy Application
```bash
# Create app directory
sudo mkdir -p /var/www/dealpha
sudo chown ubuntu:ubuntu /var/www/dealpha
cd /var/www/dealpha

# Upload code (via SCP or Git)
git clone https://github.com/your-repo/dealpha.git .

# Backend setup
cd backend
python3.11 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Create .env
cat > .env << EOF
MONGO_URL=mongodb://localhost:27017
DB_NAME=dealpha
JWT_SECRET=$(openssl rand -hex 32)
EOF

# Frontend setup
cd ../frontend
npm install
npm run build
```

#### Step 4: Configure Nginx
```bash
sudo nano /etc/nginx/sites-available/dealpha
```

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Frontend
    location / {
        root /var/www/dealpha/frontend/build;
        try_files $uri /index.html;
    }

    # Backend API
    location /api {
        proxy_pass http://127.0.0.1:8001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/dealpha /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

#### Step 5: Create Systemd Service
```bash
sudo nano /etc/systemd/system/dealpha.service
```

```ini
[Unit]
Description=Dealpha Trading Platform
After=network.target mongod.service

[Service]
User=ubuntu
WorkingDirectory=/var/www/dealpha/backend
Environment="PATH=/var/www/dealpha/backend/venv/bin"
ExecStart=/var/www/dealpha/backend/venv/bin/uvicorn server:app --host 127.0.0.1 --port 8001
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl start dealpha
sudo systemctl enable dealpha
```

#### Step 6: SSL Certificate
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

### Option B: AWS Elastic Beanstalk

1. Create `Procfile`:
```
web: uvicorn server:app --host 0.0.0.0 --port 8000
```

2. Create `.ebextensions/01_packages.config`:
```yaml
packages:
  yum:
    python3.11: []
```

3. Deploy via EB CLI:
```bash
eb init -p python-3.11 dealpha
eb create dealpha-prod
eb deploy
```

---

## 6. SHARED HOSTING GUIDE

### cPanel/Plesk with Python Support

#### Step 1: Create Python Application
1. Login to cPanel → Setup Python App
2. Python version: 3.11
3. Application root: /dealpha
4. Application URL: your-domain.com
5. Application startup file: server.py
6. Application Entry point: app

#### Step 2: Upload Files
```bash
# Via File Manager or FTP
Upload backend/ folder to /dealpha/
```

#### Step 3: Install Dependencies
```bash
# Via Terminal or SSH
cd ~/dealpha
source /virtualenv/dealpha/3.11/bin/activate
pip install -r requirements.txt
```

#### Step 4: Configure Environment
Create `.env` in `/dealpha/`:
```
MONGO_URL=mongodb+srv://user:pass@cluster.mongodb.net/dealpha
DB_NAME=dealpha
JWT_SECRET=your-secret-key
```

#### Step 5: Frontend Deployment
```bash
# Build locally
cd frontend
yarn build

# Upload build/ folder to public_html/
```

#### Step 6: Configure .htaccess
Create `/public_html/.htaccess`:
```apache
RewriteEngine On

# API requests to Python app
RewriteCond %{REQUEST_URI} ^/api
RewriteRule ^api/(.*)$ http://localhost:8001/api/$1 [P,L]

# Frontend
RewriteCond %{REQUEST_FILENAME} !-f
RewriteRule ^ index.html [L]
```

### VPS with Shared Resources

If using a VPS with limited resources:

```bash
# Use Gunicorn with fewer workers
pip install gunicorn
gunicorn server:app -w 2 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8001

# Or use PM2 for process management
npm install -g pm2
pm2 start "uvicorn server:app --host 0.0.0.0 --port 8001" --name dealpha
pm2 save
pm2 startup
```

---

## 7. MT5 INTEGRATION GUIDE

### Option A: Windows VPS (Recommended)

MetaTrader5 only runs on Windows. For production:

#### Step 1: Rent Windows VPS
- Provider: Vultr, AWS, Azure, or ForexVPS
- Specs: 2+ GB RAM, Windows Server 2019/2022

#### Step 2: Install MT5
1. Download MT5 from your broker
2. Login with your trading account
3. Enable "Allow Algo Trading" in Tools → Options

#### Step 3: Install Python Bridge
```cmd
pip install MetaTrader5
```

#### Step 4: Create Bridge Script
Save as `mt5_bridge.py`:
```python
import MetaTrader5 as mt5
import requests
import time

API_URL = "https://your-dealpha-domain.com/api"

def connect_mt5():
    if not mt5.initialize():
        print("MT5 init failed")
        return False
    
    account_info = mt5.account_info()
    print(f"Connected: {account_info.login} Balance: {account_info.balance}")
    return True

def execute_signal(signal):
    symbol = signal['symbol']
    lot = signal.get('lot', 0.01)
    direction = signal['direction']
    
    # Get current price
    tick = mt5.symbol_info_tick(symbol)
    price = tick.ask if direction == 'BUY' else tick.bid
    
    request = {
        "action": mt5.TRADE_ACTION_DEAL,
        "symbol": symbol,
        "volume": lot,
        "type": mt5.ORDER_TYPE_BUY if direction == 'BUY' else mt5.ORDER_TYPE_SELL,
        "price": price,
        "sl": signal.get('stop_loss', 0),
        "tp": signal.get('take_profit', 0),
        "magic": 234000,
        "comment": "Dealpha Bot",
        "type_filling": mt5.ORDER_FILLING_IOC,
    }
    
    result = mt5.order_send(request)
    return result

def poll_signals():
    while True:
        try:
            # Fetch pending signals
            res = requests.get(f"{API_URL}/signals/pending")
            signals = res.json().get('signals', [])
            
            for signal in signals:
                if signal.get('approved'):
                    result = execute_signal(signal)
                    print(f"Executed: {signal['symbol']} -> {result}")
                    
                    # Mark as executed
                    requests.post(f"{API_URL}/signals/{signal['id']}/executed")
            
            time.sleep(5)
        except Exception as e:
            print(f"Error: {e}")
            time.sleep(10)

if __name__ == "__main__":
    if connect_mt5():
        poll_signals()
```

#### Step 5: Run as Service
Use NSSM (Non-Sucking Service Manager):
```cmd
nssm install DealphaBot "C:\Python311\python.exe" "C:\dealpha\mt5_bridge.py"
nssm start DealphaBot
```

### Option B: MetaAPI Cloud (Easiest)

1. Sign up at https://metaapi.cloud
2. Connect your MT5 account
3. Get API token
4. Update backend to use MetaAPI:

```python
# Install
pip install metaapi-cloud-sdk

# Usage
from metaapi_cloud_sdk import MetaApi

api = MetaApi('your-token')
account = await api.metatrader_account_api.get_account('account-id')
connection = account.get_rpc_connection()
await connection.connect()

# Execute trade
result = await connection.create_market_buy_order(
    'EURUSD', 0.01, 1.08, 1.10
)
```

### Option C: Keep Mock Mode

Current implementation simulates MT5 trades - perfect for:
- Demo/testing
- Pool trading only
- Signal generation without execution

---

## 8. API REFERENCE

### Authentication
| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/auth/signup | POST | Register new user |
| /api/auth/login | POST | Login user |
| /api/auth/me | GET | Get current user |

### Trading Bot
| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/bot/status | GET | Bot status |
| /api/bot/start | POST | Start bot |
| /api/bot/stop | POST | Stop bot |
| /api/bot/scan-now | POST | Manual scan |

### Signals
| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/signals | GET | List signals |
| /api/signals/generate/{symbol} | POST | Generate signal |

### Trades
| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/trades | GET | List trades |
| /api/trades | POST | Create trade |
| /api/trades/{id}/close | POST | Close trade |

### Pool Trading
| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/pool/settings | GET | Pool settings |
| /api/pool/invest | POST | Invest in pool |
| /api/pool/withdraw/{id} | POST | Withdraw |
| /api/user/trade-mode/{id} | PUT | Set trade mode |

### Admin
| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/admin/users | GET | List users |
| /api/admin/pool-settings | PUT | Update pool |
| /api/admin/downloads | GET | List downloads |
| /api/admin/download/{file} | GET | Download file |

---

## 9. DATABASE SCHEMA

### users
```json
{
  "id": "uuid",
  "username": "string",
  "email": "string",
  "password_hash": "string",
  "balance": 0.0,
  "profit": 0.0,
  "reward": 0.0,
  "is_admin": false,
  "trade_mode": "live|pool",
  "referred_by": "user_id|null"
}
```

### signals
```json
{
  "id": "uuid",
  "symbol": "EURUSD",
  "direction": "BUY|SELL",
  "entry": 1.08500,
  "stop_loss": 1.08000,
  "take_profit": 1.09500,
  "ai_score": 85,
  "crt": true,
  "tbs": true,
  "risk_reward": 3,
  "approved": true,
  "created_at": "datetime"
}
```

### trades
```json
{
  "id": "uuid",
  "user_id": "uuid",
  "symbol": "EURUSD",
  "direction": "BUY|SELL",
  "entry_price": 1.08500,
  "close_price": 1.09500,
  "lot_size": 0.01,
  "stop_loss": 1.08000,
  "take_profit": 1.09500,
  "status": "open|closed",
  "pnl": 100.00,
  "opened_at": "datetime",
  "closed_at": "datetime"
}
```

### pool_settings
```json
{
  "id": "pool_settings",
  "pool_active": true,
  "monday_percent": 2.0,
  "tuesday_percent": 5.0,
  "wednesday_percent": 3.0,
  "thursday_percent": 4.0,
  "friday_percent": 2.0,
  "saturday_percent": 1.0,
  "sunday_percent": 0.0,
  "min_deposit": 100,
  "max_deposit": 100000,
  "lock_period_days": 7,
  "withdrawal_fee_percent": 2.0
}
```

---

## 10. TROUBLESHOOTING

### Backend Issues

**MongoDB Connection Failed**
```bash
# Check MongoDB status
sudo systemctl status mongod

# Check connection
mongosh --eval "db.adminCommand('ping')"
```

**Backend Won't Start**
```bash
# Check logs
tail -f /var/log/supervisor/backend.err.log

# Check port
sudo lsof -i :8001
```

### Frontend Issues

**API Errors**
```bash
# Check REACT_APP_BACKEND_URL
cat frontend/.env

# Test API
curl http://localhost:8001/api/public/stats
```

### MT5 Issues

**MT5 Not Initializing**
- Ensure MT5 is running
- Check credentials
- Verify "Allow Algo Trading" is enabled

**Trade Execution Fails**
- Check account balance
- Verify symbol is available
- Check market hours

### Pool Trading Issues

**Investment Fails**
- Check user balance
- Verify pool is active
- Check min/max limits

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

## SUPPORT

For issues or feature requests, contact development team.

**Version:** 3.0 (with all modules)
**Last Updated:** December 2024
