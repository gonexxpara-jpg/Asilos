# Dealpha Frontend Architecture

## Directory Structure
```
/app/frontend/src/
├── App.js                 # Main application file (Contains all page definitions - NEEDS REFACTORING)
├── App.css               # Global styles
├── index.js              # Entry point
├── components/
│   ├── layout/           # Layout components (future)
│   ├── shared/           # Shared UI components
│   │   └── index.js      # StatCard, GradientStatCard, Sidebar, Header, etc.
│   └── ui/               # shadcn UI components
├── pages/                # Page components (being migrated from App.js)
│   ├── index.js          # Page exports
│   ├── DashboardPage.jsx # Dashboard (extracted)
│   ├── AdminDownloadsPage.jsx
│   ├── AdminPoolSettingsPage.jsx
│   ├── PoolTradingPage.jsx
│   └── RankingsPage.jsx
├── store/
│   └── useStore.js       # Zustand-like state management
├── hooks/
│   └── use-toast.js      # Toast notifications
├── utils/
│   └── api.js            # API utilities
└── lib/
    └── utils.js          # Utility functions
```

## Current State (As of Dec 2024)

### App.js (5800+ lines) - NEEDS REFACTORING
Contains the following components that should be extracted:
- **Layout Components**: Sidebar, Header
- **Shared UI**: StatCard, GradientStatCard, CircularProgress, CandleChart, SignalCard, AnalysisPanel, TradeCard
- **Page Components** (26 total):
  - User Pages: DashboardPage, SignalsPage, BotPage, TradesPage, CopyTradePage, ReferralsPage, RankingsPage, LicensesPage, WalletPage, SettingsPage, DepositPage, WithdrawPage, MT5SettingsPage, PoolTradingPage, CryptoTradingPage
  - Auth Pages: AuthPage, LandingPage
  - Admin Pages: AdminDashboardPage, AdminUsersPage, AdminWithdrawalsPage, AdminPaymentsPage, AdminSettingsPage, AdminLandingPage, AdminRankingsPage, AdminDownloadsPage, AdminPoolSettingsPage

### Extracted Components
- `/components/shared/index.js` - Contains shared UI components
- `/pages/DashboardPage.jsx` - Dashboard page (standalone)

## Refactoring Priority

### P1 (High Priority)
1. Extract layout components (Sidebar, Header) to `/components/layout/`
2. Extract remaining page components to `/pages/`
3. Update App.js imports

### P2 (Medium Priority)
1. Create proper routing with React Router
2. Implement proper state management with Zustand
3. Add TypeScript support

### P3 (Low Priority)
1. Add unit tests
2. Implement lazy loading for pages
3. Add performance optimizations

## API Configuration
- Backend URL: `process.env.REACT_APP_BACKEND_URL`
- All API calls use `/api` prefix
- Authentication: JWT Bearer tokens stored in localStorage

## State Management
- Currently using a custom `useStore` hook (Zustand-like pattern)
- State includes: user, settings, signals, trades, candles, analysis, dashboardStats, etc.
