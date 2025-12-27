# DEALPHA TRADING PLATFORM - COMPLETE DOCUMENTATION

## TABLE OF CONTENTS
1. Project Overview
2. Features  
3. Tech Stack
4. Local Setup Guide
5. AWS Deployment Guide
6. MT5 Bridge Setup
7. API Reference
8. Admin Credentials

---

## 1. PROJECT OVERVIEW

Dealpha is an AI-powered Smart Money Concepts (SMC) trading platform featuring:
- Automated trading bot with institutional analysis
- Multi-level referral system
- Ranking & rewards system
- Copy trading functionality
- Crypto wallet management
- **Pool Trading System** - Fixed daily returns on pooled capital

---

## 2. FEATURES

### AUTO TRADING BOT
- SMC Analysis: BOS, CHoCH, FVG, Order Blocks
- CRT (Displacement Candle) Detection
- TBS (Time-Based Structure) Confirmation
- AI-powered signal scoring (0-100)
- Configurable thresholds and risk management

### POOL TRADING SYSTEM (NEW)
Pool Trading allows users to invest their capital into a managed pool that earns daily percentage returns configured by the admin.

**User Features:**
- Switch between Live Trade and Pool Trade modes
- Invest capital into the pool (min/max configurable)
- View daily return schedules (Mon-Sun)
- Track investment value and returns
- Withdraw after lock period ends (configurable)
- Transaction history tracking

**Admin Features:**
- Configure daily return percentages for each day
- Set minimum/maximum deposit limits
- Configure lock period (days)
- Set withdrawal fee percentage
- Enable/disable compound returns
- Pause/activate the pool
- Manual return calculation trigger

**Pool Settings:**
- Daily Returns: Configurable per day (e.g., Mon: 2%, Tue: 1.5%, etc.)
- Min Deposit: Default $100
- Max Deposit: Default $100,000
- Lock Period: Default 7 days
- Withdrawal Fee: Default 2%
- Compound Returns: Optional (adds returns to capital)

### RANKING SYSTEM
- 5 Tiers: Bronze -> Silver -> Gold -> Platinum -> Diamond
- Based on downline subscription count
- Configurable rewards per tier
- Leaderboard display

### REFERRAL SYSTEM
- 10-level deep referral tracking
- Commission rates: 10%, 5%, 3%, 2%, 1%, 1%, 0.5%, 0.5%, 0.25%, 0.25%

### WALLET & PAYMENTS
- Crypto deposits (USDT, BTC, ETH)
- Withdrawal requests with admin approval
- Balance, profit, and reward tracking

### ADMIN PANEL
- User management (freeze/unfreeze)
- Withdrawal approvals
- Platform settings
- Ranking configuration
- Pool Trading settings
- Landing page editor
- Downloads (source code & docs)

---

## 3. TECH STACK

**BACKEND:**
- Python 3.11+
- FastAPI
- Motor (async MongoDB)
- Pydantic, PyJWT, Passlib

**FRONTEND:**
- React 18
- TailwindCSS
- Zustand, Axios
- Lucide React icons

**DATABASE:**
- MongoDB

**Architecture:**
```
/app/
├── backend/
│   ├── server.py           # Main FastAPI application
│   ├── core/               # Trading logic modules
│   │   ├── smc_engine.py   # SMC Scanner
│   │   ├── decision_engine.py  # Trade decisions
│   │   └── crt_engine.py   # CRT detection
│   ├── market/             # Market data modules
│   ├── execution/          # Trade execution
│   ├── finance/            # Wallet/withdrawal logic
│   └── api/                # Auth/gateway modules
└── frontend/
    ├── src/
    │   ├── App.js          # Main application
    │   ├── pages/          # Page components
    │   ├── components/     # Reusable components
    │   └── utils/          # API helpers
    └── package.json
```

---

## 4. LOCAL SETUP GUIDE

### Prerequisites
- Python 3.11+
- Node.js 18+
- MongoDB 6+

### Backend Setup
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

### Frontend Setup
```bash
cd frontend
yarn install
echo "REACT_APP_BACKEND_URL=http://localhost:8001" > .env
yarn start
```

### Environment Variables

**Backend (.env):**
```
MONGO_URL=mongodb://localhost:27017
DB_NAME=dealpha
JWT_SECRET=your-secret-key
```

**Frontend (.env):**
```
REACT_APP_BACKEND_URL=http://localhost:8001
```

---

## 5. AWS DEPLOYMENT GUIDE

### Step 1: Launch EC2 Instance
- AMI: Ubuntu 22.04 LTS
- Instance Type: t3.medium
- Storage: 30GB SSD
- Security Group: Open ports 22, 80, 443

### Step 2: Install Dependencies
```bash
sudo apt update && sudo apt upgrade -y

# Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Python 3.11
sudo apt install -y python3.11 python3.11-venv python3-pip

# MongoDB
wget -qO - https://www.mongodb.org/static/pgp/server-7.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
sudo apt update && sudo apt install -y mongodb-org
sudo systemctl start mongod && sudo systemctl enable mongod

# Nginx
sudo apt install -y nginx
```

### Step 3: Upload & Configure Code
```bash
sudo mkdir -p /var/www/dealpha
cd /var/www/dealpha
# Upload your code via SCP or Git

# Backend
cd backend
python3.11 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Frontend
cd ../frontend
npm install
npm run build
```

### Step 4: Nginx Configuration
```nginx
server {
    listen 80;
    server_name yourdomain.com;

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

### Step 5: Systemd Service
```ini
[Unit]
Description=Dealpha Backend
After=network.target

[Service]
User=ubuntu
WorkingDirectory=/var/www/dealpha/backend
Environment="PATH=/var/www/dealpha/backend/venv/bin"
ExecStart=/var/www/dealpha/backend/venv/bin/uvicorn server:app --host 127.0.0.1 --port 8001
Restart=always

[Install]
WantedBy=multi-user.target
```

### Step 6: SSL Certificate
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

---

## 6. MT5 BRIDGE SETUP

### Option A: MetaAPI Cloud (Easiest)
1. Sign up at https://metaapi.cloud
2. Connect your MT5 account
3. Use the provided SDK in your backend

### Option B: Windows VPS
1. Rent Windows VPS
2. Install MT5 + Python
3. Run bridge script connecting to your Linux backend

### Option C: Keep Mock Mode
Current implementation simulates MT5 - perfect for demos.

---

## 7. API REFERENCE

### Authentication
- POST /api/auth/signup
- POST /api/auth/login
- GET /api/auth/me

### Trading Bot
- GET /api/bot/status
- POST /api/bot/start
- POST /api/bot/stop
- POST /api/bot/scan-now

### Pool Trading (User)
- GET /api/pool/settings - Get pool configuration
- GET /api/pool/stats - Get pool statistics
- POST /api/pool/invest?amount={amount} - Invest in pool
- POST /api/pool/withdraw/{investment_id} - Withdraw investment
- GET /api/pool/investments/{user_id} - Get user investments
- GET /api/pool/transactions/{user_id} - Get transaction history
- GET /api/user/trade-mode/{user_id} - Get trade mode
- PUT /api/user/trade-mode/{user_id}?mode={live|pool} - Set trade mode

### Pool Trading (Admin)
- PUT /api/admin/pool/settings - Update pool settings
- POST /api/pool/calculate-returns - Trigger return calculation

### Rankings
- GET /api/ranking/{user_id}
- POST /api/ranking/{user_id}/claim-reward
- GET /api/ranking/leaderboard/top

### Admin
- GET /api/admin/users
- GET /api/admin/ranking-settings
- PUT /api/admin/ranking-settings
- GET /api/admin/downloads
- GET /api/admin/download/{filename}

---

## 8. DEFAULT CREDENTIALS

**Admin Login:**
- Email: admin@dealpha.com
- Password: Dealpha@2024

**MT5 Demo:**
- Server: MetaQuotes-Demo
- Login: 5043997125
- Password: 3vAxFc@p

---

## 9. DATABASE COLLECTIONS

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

### pool_settings
```json
{
  "id": "pool_settings",
  "pool_active": true,
  "pool_paused": false,
  "monday_percent": 2.0,
  "tuesday_percent": 1.5,
  "wednesday_percent": 2.0,
  "thursday_percent": 1.5,
  "friday_percent": 2.5,
  "saturday_percent": 1.0,
  "sunday_percent": 1.0,
  "min_deposit": 100,
  "max_deposit": 100000,
  "lock_period_days": 7,
  "withdrawal_fee_percent": 2.0,
  "compound_returns": false
}
```

### pool_investments
```json
{
  "id": "uuid",
  "user_id": "uuid",
  "capital": 1000.0,
  "current_value": 1050.0,
  "total_returns": 50.0,
  "status": "active|withdrawn",
  "joined_at": "datetime",
  "lock_until": "datetime"
}
```

### pool_transactions
```json
{
  "id": "uuid",
  "user_id": "uuid",
  "investment_id": "uuid",
  "type": "deposit|return|withdrawal|fee",
  "amount": 100.0,
  "description": "string",
  "created_at": "datetime"
}
```

---

## 10. TROUBLESHOOTING

### Common Issues

**1. Backend won't start**
- Check MongoDB is running: `sudo systemctl status mongod`
- Verify MONGO_URL in .env file
- Check port 8001 is not in use

**2. Frontend API errors**
- Verify REACT_APP_BACKEND_URL is correct
- Check CORS settings in backend
- Ensure backend is running

**3. Pool Trading not working**
- Check pool_active is true in settings
- Verify user has sufficient balance
- Check lock period hasn't passed for withdrawals

**4. Login issues**
- Clear browser localStorage
- Check JWT_SECRET is set
- Verify user exists in database

---

## SUPPORT

For issues or feature requests, please contact the development team.

Last Updated: December 2024
Version: 2.0 (with Pool Trading)
