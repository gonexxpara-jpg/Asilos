# Dealpha Trading Platform - Product Requirements Document

## Overview
Dealpha is a full-stack trading platform featuring Smart Money Concepts (SMC) analysis, AI-powered signals, auto-trading bots for Forex and Crypto markets, subscription-based access, and a multi-level referral system.

## Tech Stack
- **Frontend**: React.js with TailwindCSS
- **Backend**: FastAPI (Python)
- **Database**: MongoDB
- **Authentication**: JWT-based auth

## Core Features

### 1. Authentication & User Management
- JWT-based authentication
- Admin and user roles
- User settings and profile management
- Withdrawal wallet configuration

### 2. Trading Features
- **Crypto Trading**: Binance, Bybit integration with SMC analysis
- **Forex Trading**: FXOpen and IC Markets integration with SMC auto-trading
- **Manual Trading**: Place trades with pair selection, volume, SL/TP
- **Auto-Trading Bot**: SMC-powered auto-trading with break-even and trailing stops

### 3. Broker Integration (FXOpen & IC Markets)
- API credential management (stored securely)
- **Test Connection**: Validates broker credentials
- **Dynamic Pair Fetching**: Gets available trading pairs from broker API
- Demo/Testnet mode support
- **Note**: Currently MOCKED - returns default pairs when no real credentials

### 4. Subscription System
- Multi-tiered plans (Free, Basic, Pro, VIP)
- Access control for bot features
- Payment tracking and confirmation

### 5. Commission & Referral System
- 10-level referral structure
- Separate commission for:
  - Bot subscription payments
  - Pool trading investments

### 6. Pool Trading
- Collective investment pool
- Admin-managed pool settings
- Investment and withdrawal tracking

## Current Status (December 2025)

### Completed
- ✅ Core platform with JWT auth
- ✅ Admin panel with user management
- ✅ Crypto and Forex trading pages
- ✅ SMC engine with signal generation
- ✅ Subscription system (backend + frontend)
- ✅ Broker credential management
- ✅ **Broker connection testing** (Test button in UI)
- ✅ **Dynamic broker pair fetching** (API + UI integration)
- ✅ **ForexTradingPage refactored** to separate file

### In Progress
- 🔄 Full broker API integration (currently mocked)
- 🔄 Frontend refactoring (App.js still ~7000 lines)
- 🔄 Backend refactoring (server.py still ~5700 lines)

### Backlog
- [ ] Extract SubscriptionPage to separate file
- [ ] Extract AdminSubscriptionsPage to separate file
- [ ] Modularize server.py into routers
- [ ] Implement ranking tier claim rewards
- [ ] Live broker credential testing
- [ ] Enhance landing page

## API Endpoints

### Broker Connection APIs
- `POST /api/forex/broker/test-connection?broker=<fxopen|icmarkets>` - Test broker connection
- `GET /api/forex/broker/pairs?broker=<fxopen|icmarkets>` - Get tradeable pairs from broker
- `GET /api/brokers/credentials` - Get user's saved broker credentials
- `POST /api/brokers/credentials` - Save broker API credentials

### Forex Auto-Trading APIs
- `POST /api/forex/auto-trader/start` - Start auto-trader
- `POST /api/forex/auto-trader/stop` - Stop auto-trader
- `GET /api/forex/auto-trader/status` - Get auto-trader status
- `POST /api/forex/auto-trader/scan` - Scan markets for signals

## File Structure

```
/app/
├── backend/
│   ├── server.py              # Main backend (5700+ lines - needs refactoring)
│   ├── execution/
│   │   ├── forex_brokers.py   # FXOpen & IC Markets integration
│   │   ├── forex_auto_trader.py
│   │   └── crypto_auto_trader.py
│   └── core/
│       └── smc_engine.py      # SMC analysis engine
└── frontend/
    └── src/
        ├── App.js             # Main app (~7000 lines - reduced from ~8000)
        ├── utils/api.js       # All API functions
        └── pages/
            ├── ForexTradingPage.jsx  # Refactored forex page (~900 lines)
            ├── CryptoTradingPage.jsx
            └── ...
```

## Test Credentials
- **Admin**: admin@dealpha.com / Dealpha@2024

## Notes
- Broker APIs are **MOCKED** - they return default forex pairs when no real credentials are configured
- The platform is functional for demo purposes but requires real broker API keys for live trading
