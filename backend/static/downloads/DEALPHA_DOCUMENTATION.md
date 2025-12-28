# DEALPHA TRADING PLATFORM - COMPLETE DOCUMENTATION v5.0

## TABLE OF CONTENTS
1. Project Overview
2. Architecture & Modules
3. Features Summary
4. NEW: Monthly Profit Targets with AI Distribution
5. NEW: Crypto Auto-Trading with Full SMC
6. NEW: Site Settings & Win Rate Tracking
7. Local Installation Guide
8. AWS Deployment Guide
9. Shared Hosting Guide
10. MT5 Integration Guide
11. Crypto Exchange Integration
12. API Reference
13. Database Schema
14. Troubleshooting

---

## 1. PROJECT OVERVIEW

Dealpha is an AI-powered Smart Money Concepts (SMC) trading platform featuring:
- **Forex Trading**: MT5 integration with SMC analysis
- **Crypto Trading**: Binance & Bybit spot/futures with auto-trading
- **Pool Trading**: Monthly profit targets with AI daily distribution (NEW)
- **SMC Engine**: Full BOS, OB, FVG, CRT, TBS analysis
- Multi-level referral system (10 levels)
- Ranking & rewards system (5 tiers)
- Real-time signal observer (300 slots)
- Live P&L tracking with simulated price movement
- Win rate tracking (individual + overall site)
- Site settings (SEO, branding, feature toggles)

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
                              ↓
                      Crypto Auto-Trader
                    (SMC + Money Management)
```

### Backend Modules

```
/backend/
├── server.py                 # Main FastAPI application
├── core/                     # Trading Logic
│   ├── smc_engine.py        # SMC Scanner & Analysis
│   ├── crt_engine.py        # CRT Detection
│   ├── tbs_engine.py        # Time-Based Structure
│   ├── ai_engine.py         # AI Scoring
│   ├── risk_engine.py       # Risk Management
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
│   ├── binance_executor.py  # Binance Spot & Futures
│   ├── bybit_executor.py    # Bybit Spot & Perpetuals
│   ├── crypto_router.py     # Crypto Trade Router
│   ├── crypto_auto_trader.py # Auto-Trading with SMC (NEW)
│   ├── pool_executor.py     # Pool Trading
│   ├── trade_router.py      # Trade Router
│   └── profit_guard.py      # Profit Protection
├── finance/                  # Financial Operations
│   ├── wallets.py           # Wallet Class
│   ├── withdrawals.py       # Withdrawal Logic
│   ├── pool_rules.py        # DailyPoolRules
│   └── reports.py           # Report Generator
└── infrastructure/           # Infrastructure
    ├── redis_cache.py       # Redis Cache
    ├── kafka_bus.py         # Kafka Events
    └── audit.py             # Audit Trail
```

---

## 3. FEATURES SUMMARY

### Trading Modes

| Mode | Exchange | Type | Description |
|------|----------|------|-------------|
| Forex | MT5 | Live/Demo | Traditional forex with SMC signals |
| Crypto Spot | Binance/Bybit | Live/Testnet | Buy/sell actual crypto |
| Crypto Futures | Binance/Bybit | Live/Testnet | Leverage trading (1x-125x) |
| Crypto Auto-Trade | Binance/Bybit | Auto | SMC signals auto-executed (NEW) |
| Pool Trading | Internal | Managed | Monthly % targets with AI daily distribution |

### Supported Crypto Pairs (30+)
```
BTC, ETH, BNB, XRP, ADA, SOL, DOGE, DOT, MATIC, LTC,
SHIB, TRX, AVAX, LINK, ATOM, XLM, XMR, ETC, BCH, APT,
UNI, AAVE, MKR, COMP, SUSHI, ARB, OP, PEPE, FLOKI, BONK
```

---

## 4. NEW: MONTHLY PROFIT TARGETS WITH AI DISTRIBUTION

### Overview
Admin sets monthly profit percentage targets (January-December). The AI automatically calculates variable daily percentages based on:
- SMC institutional trading patterns
- Day-of-week multipliers
- Weekend reduction factor
- Volatility factor for natural variation

### How It Works

1. **Admin Sets Monthly Target**: e.g., January = 20%
2. **AI Calculates Daily Distribution**:

| Day | Multiplier | Reason |
|-----|------------|--------|
| Monday | 0.9x | Market finding direction |
| Tuesday | 1.15x | High institutional activity |
| Wednesday | 1.2x | Peak trading activity |
| Thursday | 1.1x | Still active |
| Friday | 0.95x | Reduced ahead of weekend |
| Saturday | 0.5x | Low activity |
| Sunday | 0.4x | Minimal activity |

3. **Daily Targets Sum to Monthly**: All daily percentages add up to the monthly target

### Admin Configuration

```
Navigate to: Admin Panel → Pool Settings → Monthly Targets

- Set % for each month (Jan-Dec)
- Adjust Volatility Factor (0-100%)
- Adjust Weekend Reduction (0-100%)
- View Daily Calendar with AI-calculated targets
- View Weekly Breakdown
```

### API Endpoints

```
GET  /api/pool/settings              # Get settings with calculated targets
GET  /api/pool/yearly-overview       # Get 12-month overview
GET  /api/pool/monthly-calendar?month=X  # Get daily breakdown
PUT  /api/admin/pool/monthly-targets # Update monthly percentages
```

---

## 5. NEW: CRYPTO AUTO-TRADING WITH FULL SMC

### Overview
The Crypto Auto-Trader scans all crypto pairs, applies full SMC analysis, and automatically executes trades when signals meet the AI score threshold.

### SMC Analysis Applied
- **BOS (Break of Structure)**: Detects structure changes
- **Order Blocks (OB)**: Identifies institutional entry zones
- **Fair Value Gaps (FVG)**: Finds imbalance zones
- **Liquidity Zones**: Detects stop-hunt areas
- **CRT Displacement**: Candle Range Theory confirmation
- **TBS Confirmation**: Time-Based Structure validation

### Money Management Rules
```
- Max Risk Per Trade: 1-5% (configurable)
- Max Open Positions: 1-20 (configurable)
- Max Daily Drawdown: 1-10% (configurable)
- Min Risk:Reward Ratio: 1:1 to 5:1 (configurable)
- Position Sizing: Auto-calculated from risk parameters
```

### How to Use

1. **Navigate to**: Crypto Trading page
2. **Configure API Keys**: Add Binance/Bybit API keys
3. **Set Auto-Trade Settings**: AI threshold, risk per trade, max positions
4. **Enable Auto-Trading**: Click "Auto OFF" to turn ON
5. **Scan Markets**: Click "Scan All Markets" to analyze
6. **Review Signals**: See BOS, OB, FVG, CRT, TBS confirmations
7. **Execute**: Auto-execute or manual execute valid signals

### API Endpoints

```
GET  /api/crypto/signals                    # Get SMC signals
GET  /api/crypto/auto-trader/status         # Get auto-trader status
POST /api/crypto/auto-trader/start          # Start auto-trading
POST /api/crypto/auto-trader/stop           # Stop auto-trading
POST /api/crypto/auto-trader/scan           # Scan all markets
POST /api/crypto/auto-trader/execute/{id}   # Execute specific signal
POST /api/crypto/auto-trader/execute-all    # Execute all valid signals
GET  /api/crypto/auto-trader/settings       # Get settings
PUT  /api/crypto/auto-trader/settings       # Update settings
```

---

## 6. NEW: SITE SETTINGS & WIN RATE TRACKING

### Site Settings
Admin can configure:
- **Basic Info**: Site name, tagline, description, contact email
- **SEO**: Meta title, description, keywords, OG image
- **Social Links**: Twitter, Telegram, Discord, YouTube
- **Analytics**: Google Analytics ID, Facebook Pixel ID
- **Features**: Enable/disable registration, referrals, pool, crypto, copy trading
- **Maintenance Mode**: Show maintenance page with custom message
- **Legal**: Terms URL, Privacy URL, Risk Disclaimer

### Win Rate Tracking

**Individual User Win Rate**:
- Total trades, winning/losing trades
- Win rate percentage
- Total profit/loss
- Best/worst trade
- Average win/loss
- Profit factor

**Overall Site Win Rate**:
- Platform-wide statistics
- Total unique traders
- Net platform P&L
- Average trade size

### API Endpoints

```
GET  /api/site/settings                # Public site settings
GET  /api/admin/site/settings          # All site settings (admin)
PUT  /api/admin/site/settings          # Update site settings
GET  /api/user/win-rate/{user_id}      # Individual win rate
GET  /api/stats/overall-win-rate       # Site-wide win rate
```

---

## 7. LOCAL INSTALLATION GUIDE

### Prerequisites
- Python 3.9+
- Node.js 18+
- MongoDB 6+
- Git

### Steps

```bash
# Clone repository
git clone https://github.com/yourusername/dealpha.git
cd dealpha

# Backend setup
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Create .env file
cat > .env << EOF
MONGO_URL=mongodb://localhost:27017
DB_NAME=dealpha
JWT_SECRET=your-secret-key-change-this
EOF

# Start backend
uvicorn server:app --host 0.0.0.0 --port 8001 --reload

# Frontend setup (new terminal)
cd ../frontend
yarn install

# Create .env file
echo "REACT_APP_BACKEND_URL=http://localhost:8001" > .env

# Start frontend
yarn start
```

### Default Admin Account
```
Email: admin@dealpha.com
Password: Dealpha@2024
```

---

## 8. AWS DEPLOYMENT GUIDE

### EC2 Setup

```bash
# Launch Ubuntu 22.04 instance (t3.medium recommended)
# Security groups: 22 (SSH), 80 (HTTP), 443 (HTTPS), 8001 (API)

# SSH into instance
ssh -i your-key.pem ubuntu@your-ec2-ip

# Update system
sudo apt update && sudo apt upgrade -y

# Install dependencies
sudo apt install -y python3-pip python3-venv nodejs npm nginx certbot python3-certbot-nginx

# Install MongoDB
wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/6.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list
sudo apt update
sudo apt install -y mongodb-org
sudo systemctl start mongod
sudo systemctl enable mongod

# Clone and setup application
git clone https://github.com/yourusername/dealpha.git
cd dealpha

# Backend
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Frontend
cd ../frontend
npm install -g yarn
yarn install
yarn build

# Configure Nginx
sudo nano /etc/nginx/sites-available/dealpha
```

### Nginx Configuration

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        root /home/ubuntu/dealpha/frontend/build;
        try_files $uri /index.html;
    }

    location /api {
        proxy_pass http://127.0.0.1:8001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### Enable HTTPS

```bash
sudo certbot --nginx -d yourdomain.com
```

### Process Management with PM2

```bash
npm install -g pm2

# Start backend
pm2 start "python -m uvicorn server:app --host 0.0.0.0 --port 8001" --name dealpha-backend

# Save and enable startup
pm2 save
pm2 startup
```

---

## 9. SHARED HOSTING GUIDE

For shared hosting (cPanel, Hostinger, etc.):

### Requirements
- Python 3.9+ support
- Node.js support
- MongoDB Atlas (cloud database)

### Steps

1. **Create MongoDB Atlas Account**:
   - Go to mongodb.com/atlas
   - Create free cluster
   - Get connection string

2. **Upload Backend**:
   - Upload backend/ folder via FTP
   - Configure Python app in cPanel
   - Set environment variables

3. **Upload Frontend**:
   - Build locally: `yarn build`
   - Upload build/ folder to public_html

4. **Configure Domain**:
   - Point domain to hosting
   - Configure SSL certificate

---

## 10. MT5 INTEGRATION GUIDE

### Prerequisites
- MetaTrader 5 Terminal installed
- MT5 Account (demo or live)
- VPS for 24/7 operation (recommended)

### MT5 Bridge Setup

1. **Install MT5 Python Package**:
```bash
pip install MetaTrader5
```

2. **Configure MT5 Connection**:
```python
# In your server configuration
MT5_LOGIN = 12345678
MT5_PASSWORD = "your-password"
MT5_SERVER = "ICMarkets-Demo"
```

3. **Run MT5 Bridge**:
```bash
# The bridge must run on Windows with MT5 installed
python mt5_bridge.py
```

### Important Notes
- MT5 Python library only works on Windows
- Keep MT5 terminal running for live trading
- Use VPS for reliable operation

---

## 11. CRYPTO EXCHANGE INTEGRATION

### Binance Setup

1. **Create API Key**:
   - Log into Binance
   - Go to API Management
   - Create new key with trading permissions
   - Enable IP whitelist (recommended)

2. **Configure in App**:
   - Navigate to Crypto Trading
   - Click "Add API Keys"
   - Enter API Key and Secret
   - Select Testnet for paper trading

### Bybit Setup

1. **Create API Key**:
   - Log into Bybit
   - Go to API Management
   - Create new key with trade permissions

2. **Configure in App**:
   - Navigate to Crypto Trading
   - Select Bybit exchange
   - Enter API Key and Secret

### Security Notes
- Never share API secrets
- Use IP whitelist
- Enable 2FA on exchange accounts
- Start with testnet/paper trading

---

## 12. API REFERENCE

### Authentication
```
POST /api/auth/signup     - Register new user
POST /api/auth/login      - Login and get JWT token
GET  /api/auth/me         - Get current user
```

### Trading
```
GET  /api/signals         - Get trading signals
POST /api/trades          - Create new trade
GET  /api/trades/{id}     - Get trade details
```

### Pool Trading
```
GET  /api/pool/settings              - Get pool settings
GET  /api/pool/stats                 - Get pool statistics
GET  /api/pool/yearly-overview       - Get yearly targets
GET  /api/pool/monthly-calendar      - Get daily breakdown
POST /api/pool/invest                - Invest in pool
POST /api/pool/withdraw              - Withdraw from pool
```

### Crypto Trading
```
GET  /api/crypto/prices              - Get crypto prices
GET  /api/crypto/signals             - Get SMC signals
GET  /api/crypto/auto-trader/status  - Auto-trader status
POST /api/crypto/auto-trader/start   - Start auto-trading
POST /api/crypto/auto-trader/scan    - Scan markets
```

### Admin
```
GET  /api/admin/users                - List all users
GET  /api/admin/site/settings        - Get site settings
PUT  /api/admin/site/settings        - Update site settings
PUT  /api/admin/pool/monthly-targets - Update monthly targets
```

---

## 13. DATABASE SCHEMA

### Collections

```javascript
// users
{
  id: String,
  email: String,
  username: String,
  password_hash: String,
  role: String,
  balance: Number,
  profit: Number,
  reward: Number,
  referral_code: String,
  referred_by: String
}

// site_settings
{
  id: "site_settings",
  site_name: String,
  site_tagline: String,
  meta_title: String,
  meta_description: String,
  enable_registration: Boolean,
  maintenance_mode: Boolean
}

// pool_settings
{
  id: "pool_settings",
  january_percent: Number,
  february_percent: Number,
  // ... december_percent
  volatility_factor: Number,
  weekend_reduction: Number
}

// trades
{
  id: String,
  user_id: String,
  symbol: String,
  direction: String,
  entry_price: Number,
  stop_loss: Number,
  take_profit: Number,
  pnl: Number,
  status: String
}

// crypto_trades
{
  id: String,
  user_id: String,
  symbol: String,
  exchange: String,
  direction: String,
  quantity: Number,
  ai_score: Number,
  confirmation: String,
  auto_trade: Boolean
}
```

---

## 14. TROUBLESHOOTING

### Common Issues

**Backend won't start**:
```bash
# Check Python version
python --version  # Should be 3.9+

# Check dependencies
pip install -r requirements.txt

# Check MongoDB
sudo systemctl status mongod
```

**Frontend build fails**:
```bash
# Clear cache
rm -rf node_modules
yarn cache clean
yarn install
```

**API returns 401 Unauthorized**:
- Check JWT token is valid
- Verify token is included in Authorization header

**Crypto trading not executing**:
- Verify API keys are correct
- Check IP whitelist on exchange
- Ensure sufficient balance

**Pool returns not calculating**:
- Check pool is active (not paused)
- Verify investments are past lock period
- Run manual calculation via admin

---

## CHANGELOG

### v5.0 (December 2024)
- Monthly profit targets with AI daily distribution
- Crypto auto-trading with full SMC analysis
- Site settings (name, SEO, features)
- Individual and overall win rate tracking
- 30+ crypto pairs support
- Strict money management rules

### v4.0
- Crypto trading (Binance/Bybit)
- Live P&L tracking
- 300-slot signal observer

### v3.0
- Pool trading
- Ranking system
- Copy trading

---

## SUPPORT

For technical support:
- Email: support@dealpha.com
- Telegram: @dealpha_support
- Documentation: docs.dealpha.com
