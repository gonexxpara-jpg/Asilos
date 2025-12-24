# DEALPHA TRADING PLATFORM - COMPLETE DOCUMENTATION

## 📋 TABLE OF CONTENTS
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

---

## 2. FEATURES

### 🤖 AUTO TRADING BOT
- SMC Analysis: BOS, CHoCH, FVG, Order Blocks
- CRT (Displacement Candle) Detection
- TBS (Time-Based Structure) Confirmation
- AI-powered signal scoring (0-100)
- Configurable thresholds and risk management

### 🏆 RANKING SYSTEM
- 5 Tiers: Bronze → Silver → Gold → Platinum → Diamond
- Based on downline subscription count
- Configurable rewards per tier
- Leaderboard display

### 👥 REFERRAL SYSTEM
- 10-level deep referral tracking
- Commission rates: 10%, 5%, 3%, 2%, 1%, 1%, 0.5%, 0.5%, 0.25%, 0.25%

### 💰 WALLET & PAYMENTS
- Crypto deposits (USDT, BTC, ETH)
- Withdrawal requests with admin approval
- Balance, profit, and reward tracking

### 🔐 ADMIN PANEL
- User management (freeze/unfreeze)
- Withdrawal approvals
- Platform settings
- Ranking configuration
- Landing page editor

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

### Rankings
- GET /api/ranking/{user_id}
- POST /api/ranking/{user_id}/claim-reward
- GET /api/ranking/leaderboard/top

### Admin
- GET /api/admin/users
- GET /api/admin/ranking-settings
- PUT /api/admin/ranking-settings

---

## 8. DEFAULT CREDENTIALS

**Admin Login:**
- Email: admin@dealpha.com
- Password: Dealpha@2024

**MT5 Demo:**
- Server: MetaQuotes-Demo
- Login: 5043997125
- Password: 3vAxFc@p
