import { useEffect, useState, useCallback } from "react";
import "@/App.css";
import axios from "axios";
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Users,
  Wallet,
  Settings,
  BarChart3,
  Copy,
  Gift,
  Key,
  ChevronRight,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  XCircle,
  DollarSign,
  Target,
  Shield,
  Zap,
  Eye,
  Play,
  Pause,
  Menu,
  X,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  LogOut,
  LogIn,
  UserPlus,
  Lock,
  CreditCard,
  Download,
  Upload,
  Link,
  Unlink,
  Globe,
  Cpu,
  LineChart,
  PieChart,
  Bot,
  Sparkles,
  Star,
  Award,
  Rocket,
  ChevronDown,
  ArrowRight,
  LayoutDashboard,
  Edit3,
  Crown,
  Trophy,
  Medal,
  PiggyBank,
  Percent,
  Check,
  Calendar,
} from "lucide-react";

// Import modularized page components
import { CryptoTradingPage } from "./pages/CryptoTradingPage";
import { ForexTradingPage } from "./pages/ForexTradingPage";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Get stored auth token
const getToken = () => localStorage.getItem("dealpha_token");
const setToken = (token) => localStorage.setItem("dealpha_token", token);
const removeToken = () => localStorage.removeItem("dealpha_token");

// Axios interceptor for auth
axios.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Zustand-like simple state
const useStore = () => {
  const [state, setState] = useState({
    user: null,
    settings: null,
    signals: [],
    trades: [],
    candles: [],
    analysis: null,
    dashboardStats: null,
    selectedSymbol: "EURUSD",
    dataSource: "mock",
    loading: false,
    error: null,
    isAuthenticated: false,
    isAdmin: false,
  });

  const updateState = (updates) => setState((prev) => ({ ...prev, ...updates }));
  return { ...state, updateState };
};

// API Functions
const api = {
  // Auth
  signup: (username, email, password, referredBy) =>
    axios.post(`${API}/auth/signup?username=${username}&email=${email}&password=${password}${referredBy ? `&referred_by=${referredBy}` : ""}`),
  login: (email, password) =>
    axios.post(`${API}/auth/login?email=${email}&password=${password}`),
  getMe: () => axios.get(`${API}/auth/me`),
  changePassword: (oldPassword, newPassword) =>
    axios.put(`${API}/auth/password?old_password=${oldPassword}&new_password=${newPassword}`),
  
  // Dashboard
  getDashboardStats: () => axios.get(`${API}/dashboard/stats`),
  getMarketData: (symbol, source) =>
    axios.get(`${API}/market-data/${symbol}?source=${source}&count=100`),
  getAnalysis: (symbol, source) =>
    axios.get(`${API}/analysis/${symbol}?source=${source}`),
  getSignals: () => axios.get(`${API}/signals`),
  generateSignal: (symbol, source) =>
    axios.post(`${API}/signals/generate/${symbol}?source=${source}`),
  getTrades: (userId) =>
    axios.get(`${API}/trades${userId ? `?user_id=${userId}` : ""}`),
  createTrade: (data) =>
    axios.post(`${API}/trades`, null, { params: data }),
  closeTrade: (tradeId, closePrice) =>
    axios.post(`${API}/trades/${tradeId}/close?close_price=${closePrice}`),
  getUsers: () => axios.get(`${API}/users`),
  createUser: (username, email, referredBy) =>
    axios.post(`${API}/users?username=${username}&email=${email}${referredBy ? `&referred_by=${referredBy}` : ""}`),
  getWallet: (userId) => axios.get(`${API}/wallet/${userId}`),
  deposit: (userId, amount) =>
    axios.post(`${API}/wallet/${userId}/deposit?amount=${amount}`),
  withdraw: (userId, amount) =>
    axios.post(`${API}/wallet/${userId}/withdraw?amount=${amount}`),
  getMasters: () => axios.get(`${API}/copy-trade/masters`),
  followMaster: (followerId, masterId, ratio) =>
    axios.post(`${API}/copy-trade/follow?follower_id=${followerId}&master_id=${masterId}&ratio=${ratio}`),
  becomeMaster: (userId) => axios.post(`${API}/copy-trade/become-master/${userId}`),
  getFollowers: (masterId) => axios.get(`${API}/copy-trade/followers/${masterId}`),
  getReferrals: (userId) => axios.get(`${API}/referrals/${userId}`),
  getReferralStats: (userId) => axios.get(`${API}/referrals/stats/${userId}`),
  getLicenses: (userId) => axios.get(`${API}/licenses/${userId}`),
  createLicense: (userId, plan, days) =>
    axios.post(`${API}/licenses?user_id=${userId}&plan=${plan}&days=${days}`),
  validateLicense: (key) => axios.post(`${API}/licenses/validate?key=${key}`),
  getSettings: () => axios.get(`${API}/settings`),
  getMt5Status: () => axios.get(`${API}/settings/mt5-status`),
  // Bot APIs
  getBotStatus: () => axios.get(`${API}/bot/status`),
  startBot: (params) => axios.post(`${API}/bot/start`, null, { params }),
  stopBot: () => axios.post(`${API}/bot/stop`),
  scanNow: () => axios.post(`${API}/bot/scan-now`),
  updateBotConfig: (params) => axios.put(`${API}/bot/config`, null, { params }),
  // Admin APIs
  adminGetUsers: () => axios.get(`${API}/admin/users`),
  adminFreezeUser: (userId) => axios.post(`${API}/admin/users/${userId}/freeze`),
  adminUnfreezeUser: (userId) => axios.post(`${API}/admin/users/${userId}/unfreeze`),
  adminUpdateBalance: (userId, balance) => axios.put(`${API}/admin/users/${userId}/balance?balance=${balance}`),
  adminGetSettings: () => axios.get(`${API}/admin/settings`),
  adminUpdateSettings: (params) => axios.put(`${API}/admin/settings`, null, { params }),
  adminGetWithdrawals: (status) => axios.get(`${API}/admin/withdrawals${status ? `?status=${status}` : ""}`),
  adminApproveWithdrawal: (id, txHash) => axios.post(`${API}/admin/withdrawals/${id}/approve${txHash ? `?tx_hash=${txHash}` : ""}`),
  adminRejectWithdrawal: (id, reason) => axios.post(`${API}/admin/withdrawals/${id}/reject?reason=${reason}`),
  adminGetPayments: (status) => axios.get(`${API}/admin/payments${status ? `?status=${status}` : ""}`),
  adminConfirmPayment: (id) => axios.post(`${API}/admin/payments/${id}/confirm`),
  adminGetStats: () => axios.get(`${API}/admin/stats`),
  // Landing Page
  getLandingPage: () => axios.get(`${API}/landing-page`),
  adminGetLandingPage: () => axios.get(`${API}/admin/landing-page`),
  adminUpdateLandingPage: (params) => axios.put(`${API}/admin/landing-page`, null, { params }),
  getPublicStats: () => axios.get(`${API}/public/stats`),
  // Ranking System
  getUserRanking: (userId) => axios.get(`${API}/ranking/${userId}`),
  claimTierReward: (userId) => axios.post(`${API}/ranking/${userId}/claim-reward`),
  getRankingLeaderboard: (limit = 20) => axios.get(`${API}/ranking/leaderboard/top?limit=${limit}`),
  adminGetRankingSettings: () => axios.get(`${API}/admin/ranking-settings`),
  adminUpdateRankingSettings: (params) => axios.put(`${API}/admin/ranking-settings`, null, { params }),
  // Crypto Payments
  getPaymentAddresses: () => axios.get(`${API}/payments/addresses`),
  createDeposit: (amount, currency, network, txHash) =>
    axios.post(`${API}/payments/deposit?amount=${amount}&currency=${currency}&network=${network}${txHash ? `&tx_hash=${txHash}` : ""}`),
  getPaymentHistory: () => axios.get(`${API}/payments/history`),
  // Withdrawals
  getWithdrawalSettings: () => axios.get(`${API}/withdrawals/settings`),
  createWithdrawal: (amount, walletAddress, network) =>
    axios.post(`${API}/withdrawals/request?amount=${amount}&wallet_address=${walletAddress}&network=${network}`),
  getWithdrawalHistory: () => axios.get(`${API}/withdrawals/history`),
  // User MT5
  getUserMt5Settings: () => axios.get(`${API}/mt5/user-settings`),
  updateUserMt5Settings: (params) => axios.put(`${API}/mt5/user-settings`, null, { params }),
  connectMt5: () => axios.post(`${API}/mt5/connect`),
  disconnectMt5: () => axios.post(`${API}/mt5/disconnect`),
  updateWithdrawalWallet: (walletAddress, network) =>
    axios.put(`${API}/user/withdrawal-wallet?wallet_address=${walletAddress}&network=${network}`),
  
  // Subscription APIs
  getSubscriptionTiers: () => axios.get(`${API}/subscriptions/tiers`),
  getMySubscription: () => axios.get(`${API}/subscriptions/my`),
  subscribe: (tier, billingCycle, txHash) =>
    axios.post(`${API}/subscriptions/subscribe?tier=${tier}&billing_cycle=${billingCycle}${txHash ? `&tx_hash=${txHash}` : ""}`),
  checkBotAccess: () => axios.get(`${API}/subscriptions/check-access`),
  getSubscriptionHistory: () => axios.get(`${API}/subscriptions/history`),
  
  // Withdrawal APIs
  getRealWithdrawableBalance: () => axios.get(`${API}/withdrawals/real-balance`),
  
  // Broker APIs
  getSupportedBrokers: () => axios.get(`${API}/brokers/supported`),
  saveBrokerCredentials: (broker, apiKey, apiSecret, accountId, server, testnet) =>
    axios.post(`${API}/brokers/credentials?broker=${broker}&api_key=${apiKey}&api_secret=${apiSecret}${accountId ? `&account_id=${accountId}` : ""}${server ? `&server=${server}` : ""}&testnet=${testnet}`),
  getBrokerCredentials: () => axios.get(`${API}/brokers/credentials`),
  deleteBrokerCredentials: (broker) => axios.delete(`${API}/brokers/credentials/${broker}`),
  
  // Forex APIs
  getForexPairs: () => axios.get(`${API}/forex/pairs`),
  executeForexTrade: (userId, symbol, direction, volume, broker, orderType, stopLoss, takeProfit) =>
    axios.post(`${API}/forex/trade/${userId}?symbol=${symbol}&direction=${direction}&volume=${volume}&broker=${broker}&order_type=${orderType}${stopLoss ? `&stop_loss=${stopLoss}` : ""}${takeProfit ? `&take_profit=${takeProfit}` : ""}`),
  getForexPositions: (userId, broker) => axios.get(`${API}/forex/positions/${userId}?broker=${broker}`),
  closeForexPosition: (userId, positionId, broker) =>
    axios.post(`${API}/forex/close-position/${userId}?position_id=${positionId}&broker=${broker}`),
  getForexAccount: (userId, broker) => axios.get(`${API}/forex/account/${userId}?broker=${broker}`),
  getForexTrades: (userId) => axios.get(`${API}/forex/trades/${userId}`),
  
  // Broker Connection APIs
  testBrokerConnection: (broker) => axios.post(`${API}/forex/broker/test-connection?broker=${broker}`),
  getBrokerPairs: (broker) => axios.get(`${API}/forex/broker/pairs?broker=${broker}`),
  getBrokerAccountDetails: (broker) => axios.get(`${API}/forex/broker/account?broker=${broker}`),
  
  // Forex Auto-Trading APIs
  startForexAutoTrader: (broker, settings) => {
    const params = new URLSearchParams({ broker, ...settings });
    return axios.post(`${API}/forex/auto-trader/start?${params}`);
  },
  stopForexAutoTrader: (broker) => axios.post(`${API}/forex/auto-trader/stop?broker=${broker}`),
  getForexAutoTraderStatus: (broker) => axios.get(`${API}/forex/auto-trader/status?broker=${broker}`),
  scanForexMarkets: (broker, pairs) => 
    axios.post(`${API}/forex/auto-trader/scan?broker=${broker}${pairs ? `&pairs=${pairs}` : ""}`),
  executeForexSignal: (signalId, broker) => 
    axios.post(`${API}/forex/auto-trader/execute/${signalId}?broker=${broker}`),
  executeAllForexSignals: (broker) => axios.post(`${API}/forex/auto-trader/execute-all?broker=${broker}`),
  manageForexPositions: (broker) => axios.post(`${API}/forex/auto-trader/manage-positions?broker=${broker}`),
  updateForexAutoSettings: (broker, settings) => {
    const params = new URLSearchParams({ broker, ...settings });
    return axios.put(`${API}/forex/auto-trader/settings?${params}`);
  },
  getForexSignals: (broker) => axios.get(`${API}/forex/auto-trader/signals?broker=${broker}`),
  getForexMoneyManagement: (broker) => axios.get(`${API}/forex/money-management/status?broker=${broker}`),
  
  // Admin Subscription APIs
  adminGetSubscriptions: (status) => axios.get(`${API}/admin/subscriptions${status ? `?status=${status}` : ""}`),
  adminGetSubscriptionPayments: (status) => axios.get(`${API}/admin/subscription-payments${status ? `?status=${status}` : ""}`),
  adminConfirmSubscriptionPayment: (paymentId, txHash) =>
    axios.post(`${API}/subscriptions/confirm-payment/${paymentId}?tx_hash=${txHash}`),
  adminGetCommissionStats: () => axios.get(`${API}/admin/commission-stats`),
};

// Components
const Sidebar = ({ activeTab, setActiveTab, sidebarOpen, setSidebarOpen, botActive, isAdmin }) => {
  const userTabs = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "subscription", label: "Subscription", icon: Crown, highlight: true },
    { id: "bot", label: "Auto Bot", icon: Bot, highlight: botActive },
    { id: "pool", label: "Pool Trading", icon: PiggyBank },
    { id: "crypto", label: "Crypto Trading", icon: TrendingUp },
    { id: "forex", label: "Forex Trading", icon: Globe },
    { id: "signals", label: "Signals", icon: Zap },
    { id: "trades", label: "Trades", icon: Target },
    { id: "copytrade", label: "Copy Trade", icon: Copy },
    { id: "rankings", label: "Rankings", icon: Crown },
    { id: "referrals", label: "Referrals", icon: Gift },
    { id: "deposit", label: "Deposit", icon: Upload },
    { id: "withdraw", label: "Withdraw", icon: Download },
    { id: "wallet", label: "Wallet", icon: Wallet },
    { id: "mt5settings", label: "MT5 Settings", icon: Link },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const adminTabs = [
    { id: "admin-dashboard", label: "Admin Dashboard", icon: Shield },
    { id: "admin-users", label: "Manage Users", icon: Users },
    { id: "admin-withdrawals", label: "Withdrawals", icon: Download },
    { id: "admin-payments", label: "Payments", icon: CreditCard },
    { id: "admin-subscriptions", label: "Subscriptions", icon: Crown },
    { id: "admin-landing", label: "Edit Landing Page", icon: Edit3 },
    { id: "admin-rankings", label: "Ranking Settings", icon: Trophy },
    { id: "admin-pool", label: "Pool Settings", icon: PiggyBank },
    { id: "admin-downloads", label: "Downloads", icon: Rocket },
    { id: "admin-site", label: "Site Settings", icon: Globe },
    { id: "admin-settings", label: "Platform Settings", icon: Settings },
  ];

  const tabs = isAdmin ? [...adminTabs, ...userTabs] : userTabs;

  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-slate-900 border-r border-slate-700 transform transition-transform duration-300 lg:transform-none flex flex-col ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="p-4 border-b border-slate-700 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold text-white">Dealpha</span>
          </div>
          <button
            className="lg:hidden text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <nav className="p-4 space-y-1 overflow-y-auto flex-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              data-testid={`nav-${tab.id}`}
              onClick={() => {
                setActiveTab(tab.id);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all text-sm ${
                activeTab === tab.id
                  ? "bg-blue-600 text-white"
                  : tab.highlight
                  ? "text-green-400 hover:text-white hover:bg-slate-800 animate-pulse"
                  : "text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
            >
              <tab.icon className={`w-4 h-4 ${tab.highlight ? "text-green-400" : ""}`} />
              {tab.label}
              {tab.highlight && (
                <span className="ml-auto w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              )}
            </button>
          ))}
        </nav>
      </aside>
    </>
  );
};

const Header = ({ user, settings, setSidebarOpen, onLogout }) => (
  <header className="bg-slate-900 border-b border-slate-700 px-4 py-3">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        <button
          className="lg:hidden text-slate-400 hover:text-white"
          onClick={() => setSidebarOpen(true)}
        >
          <Menu className="w-6 h-6" />
        </button>
        <div className="hidden sm:flex items-center gap-2 text-sm">
          <span
            className={`px-2 py-1 rounded text-xs font-medium ${
              settings?.mt5_mode === "live"
                ? "bg-green-500/20 text-green-400"
                : "bg-yellow-500/20 text-yellow-400"
            }`}
          >
            {settings?.mt5_mode === "live" ? "LIVE" : "MOCK"}
          </span>
          <span className="text-slate-400">|</span>
          <span className="text-slate-300">{settings?.data_source?.toUpperCase()}</span>
        </div>
      </div>
      <div className="flex items-center gap-4">
        {user && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center">
                <span className="text-white text-sm font-medium">
                {user.username?.[0]?.toUpperCase() || "U"}
              </span>
            </div>
            <div className="hidden sm:block">
              <p className="text-sm font-medium text-white">{user.username}</p>
              <p className="text-xs text-slate-400">
                ${((user.balance || 0) + (user.profit || 0)).toFixed(2)}
              </p>
            </div>
          </div>
            {onLogout && (
              <button
                onClick={onLogout}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
                title="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  </header>
);

const StatCard = ({ title, value, icon: Icon, trend, color = "blue" }) => (
  <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
    <div className="flex items-center justify-between mb-2">
      <span className="text-slate-400 text-sm">{title}</span>
      <div className={`p-2 rounded-lg bg-${color}-500/20`}>
        <Icon className={`w-4 h-4 text-${color}-400`} />
      </div>
    </div>
    <p className="text-2xl font-bold text-white">{value}</p>
    {trend !== undefined && (
      <div className="flex items-center gap-1 mt-1">
        {trend >= 0 ? (
          <ArrowUpRight className="w-4 h-4 text-green-400" />
        ) : (
          <ArrowDownRight className="w-4 h-4 text-red-400" />
        )}
        <span
          className={`text-sm ${trend >= 0 ? "text-green-400" : "text-red-400"}`}
        >
          {Math.abs(trend)}%
        </span>
      </div>
    )}
  </div>
);

const CandleChart = ({ candles, analysis }) => {
  if (!candles || candles.length === 0) {
    return (
      <div className="bg-slate-800 rounded-xl p-4 border border-slate-700 h-64 flex items-center justify-center">
        <p className="text-slate-400">No data available</p>
      </div>
    );
  }

  const maxHigh = Math.max(...candles.map((c) => c.high));
  const minLow = Math.min(...candles.map((c) => c.low));
  const range = maxHigh - minLow;
  const chartHeight = 200;
  const chartWidth = 100;

  const scaleY = (value) => {
    return chartHeight - ((value - minLow) / range) * chartHeight;
  };

  return (
    <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-white font-medium">Price Chart</h3>
        {analysis && (
          <div className="flex items-center gap-2">
            <span
              className={`px-2 py-1 rounded text-xs font-medium ${
                analysis.structure?.includes("UP")
                  ? "bg-green-500/20 text-green-400"
                  : analysis.structure?.includes("DOWN")
                  ? "bg-red-500/20 text-red-400"
                  : "bg-yellow-500/20 text-yellow-400"
              }`}
            >
              {analysis.structure}
            </span>
            {analysis.liquidity && (
              <span className="px-2 py-1 rounded text-xs font-medium bg-purple-500/20 text-purple-400">
                {analysis.liquidity}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="relative h-52 overflow-hidden">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full h-full"
          preserveAspectRatio="none"
        >
          {candles.slice(-30).map((candle, i) => {
            const x = (i / 29) * (chartWidth - 4) + 2;
            const isGreen = candle.close >= candle.open;
            const bodyTop = scaleY(Math.max(candle.open, candle.close));
            const bodyBottom = scaleY(Math.min(candle.open, candle.close));
            const bodyHeight = Math.max(bodyBottom - bodyTop, 0.5);

            return (
              <g key={i}>
                {/* Wick */}
                <line
                  x1={x}
                  y1={scaleY(candle.high)}
                  x2={x}
                  y2={scaleY(candle.low)}
                  stroke={isGreen ? "#22c55e" : "#ef4444"}
                  strokeWidth="0.3"
                />
                {/* Body */}
                <rect
                  x={x - 1}
                  y={bodyTop}
                  width="2"
                  height={bodyHeight}
                  fill={isGreen ? "#22c55e" : "#ef4444"}
                />
              </g>
            );
          })}
          
          {/* Order Block visualization */}
          {analysis?.order_block && (
            <rect
              x="0"
              y={scaleY(analysis.order_block.high)}
              width={chartWidth}
              height={scaleY(analysis.order_block.low) - scaleY(analysis.order_block.high)}
              fill={analysis.order_block.type === "BULLISH" ? "rgba(34, 197, 94, 0.1)" : "rgba(239, 68, 68, 0.1)"}
              stroke={analysis.order_block.type === "BULLISH" ? "#22c55e" : "#ef4444"}
              strokeWidth="0.3"
              strokeDasharray="2"
            />
          )}
          
          {/* FVG visualization */}
          {analysis?.fvg && (
            <rect
              x="0"
              y={scaleY(analysis.fvg.top)}
              width={chartWidth}
              height={scaleY(analysis.fvg.bottom) - scaleY(analysis.fvg.top)}
              fill={analysis.fvg.type === "BULLISH" ? "rgba(59, 130, 246, 0.15)" : "rgba(249, 115, 22, 0.15)"}
              stroke={analysis.fvg.type === "BULLISH" ? "#3b82f6" : "#f97316"}
              strokeWidth="0.3"
            />
          )}
        </svg>
      </div>
      <div className="flex justify-between text-xs text-slate-400 mt-2">
        <span>L: {minLow.toFixed(5)}</span>
        <span>H: {maxHigh.toFixed(5)}</span>
      </div>
    </div>
  );
};

const SignalCard = ({ signal, onExecute }) => (
  <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2">
        <span className="text-white font-medium">{signal.symbol}</span>
        <span
          className={`px-2 py-0.5 rounded text-xs font-medium ${
            signal.direction === "BUY"
              ? "bg-green-500/20 text-green-400"
              : "bg-red-500/20 text-red-400"
          }`}
        >
          {signal.direction}
        </span>
        {signal.confirmation && (
          <span className="px-2 py-0.5 rounded text-xs font-medium bg-purple-500/20 text-purple-400 font-mono">
            {signal.confirmation}
          </span>
        )}
      </div>
      <div className="flex items-center gap-1">
        <Target className="w-4 h-4 text-blue-400" />
        <span className="text-blue-400 font-medium">{signal.ai_score}%</span>
      </div>
    </div>
    <div className="grid grid-cols-3 gap-2 text-sm mb-3">
      <div>
        <p className="text-slate-400 text-xs">Entry</p>
        <p className="text-white">{signal.entry?.toFixed(5)}</p>
      </div>
      <div>
        <p className="text-slate-400 text-xs">SL</p>
        <p className="text-red-400">{signal.stop_loss?.toFixed(5)}</p>
      </div>
      <div>
        <p className="text-slate-400 text-xs">TP</p>
        <p className="text-green-400">{signal.take_profit?.toFixed(5)}</p>
      </div>
    </div>
    {/* CRT & TBS indicators */}
    {(signal.crt || signal.tbs) && (
      <div className="flex items-center gap-2 mb-3 text-xs">
        {signal.crt && (
          <span className="px-2 py-0.5 bg-orange-500/20 text-orange-400 rounded">
            CRT {signal.crt.multiplier}x
          </span>
        )}
        {signal.tbs && (
          <span className="px-2 py-0.5 bg-cyan-500/20 text-cyan-400 rounded">
            TBS ✓
          </span>
        )}
      </div>
    )}
    <div className="flex items-center justify-between">
      <span className="text-xs text-slate-400">RR: {signal.risk_reward}:1</span>
      {onExecute && (
        <button
          onClick={() => onExecute(signal)}
          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition-colors"
          data-testid={`execute-signal-${signal.id}`}
        >
          Execute
        </button>
      )}
    </div>
  </div>
);

const AnalysisPanel = ({ analysis }) => {
  if (!analysis) return null;

  return (
    <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
      <h3 className="text-white font-medium mb-4">SMC Analysis</h3>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-slate-400">Structure</span>
          <span
            className={`px-2 py-1 rounded text-xs font-medium ${
              analysis.structure?.includes("UP")
                ? "bg-green-500/20 text-green-400"
                : analysis.structure?.includes("DOWN")
                ? "bg-red-500/20 text-red-400"
                : "bg-yellow-500/20 text-yellow-400"
            }`}
          >
            {analysis.structure}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-400">Liquidity</span>
          <span className="text-white">{analysis.liquidity || "None"}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-400">Order Block</span>
          <span
            className={`text-sm ${
              analysis.order_block?.type === "BULLISH"
                ? "text-green-400"
                : analysis.order_block?.type === "BEARISH"
                ? "text-red-400"
                : "text-slate-400"
            }`}
          >
            {analysis.order_block?.type || "None"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-400">FVG</span>
          <span
            className={`text-sm ${
              analysis.fvg?.type === "BULLISH"
                ? "text-green-400"
                : analysis.fvg?.type === "BEARISH"
                ? "text-red-400"
                : "text-slate-400"
            }`}
          >
            {analysis.fvg?.type || "None"}
          </span>
        </div>
        
        {/* CRT Displacement */}
        <div className="flex items-center justify-between">
          <span className="text-slate-400">CRT Displacement</span>
          <span
            className={`text-sm ${
              analysis.crt?.direction === "BULLISH"
                ? "text-green-400"
                : analysis.crt?.direction === "BEARISH"
                ? "text-red-400"
                : "text-slate-400"
            }`}
          >
            {analysis.crt ? `${analysis.crt.direction} (${analysis.crt.multiplier}x)` : "None"}
          </span>
        </div>
        
        {/* Time-Based Structure */}
        <div className="flex items-center justify-between">
          <span className="text-slate-400">TBS Confirmed</span>
          <span className={analysis.tbs ? "text-green-400" : "text-slate-400"}>
            {analysis.tbs ? "✓ Yes" : "✗ No"}
          </span>
        </div>
        
        {/* Confirmation Type */}
        {analysis.confirmation && (
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Confirmation</span>
            <span className="px-2 py-0.5 bg-purple-500/20 text-purple-400 text-xs rounded font-mono">
              {analysis.confirmation}
            </span>
          </div>
        )}
        
        <div className="border-t border-slate-700 pt-3 mt-3">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">AI Score</span>
            <div className="flex items-center gap-2">
              <div className="w-24 h-2 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    analysis.ai_score >= 80
                      ? "bg-green-500"
                      : analysis.ai_score >= 60
                      ? "bg-yellow-500"
                      : "bg-red-500"
                  }`}
                  style={{ width: `${analysis.ai_score}%` }}
                />
              </div>
              <span
                className={`font-medium ${
                  analysis.ai_score >= 80
                    ? "text-green-400"
                    : analysis.ai_score >= 60
                    ? "text-yellow-400"
                    : "text-red-400"
                }`}
              >
                {analysis.ai_score}%
              </span>
            </div>
          </div>
        </div>
        {analysis.signal && (
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3 mt-3">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="w-4 h-4 text-blue-400" />
              <span className="text-blue-400 font-medium">Signal Ready</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-slate-400">Direction: </span>
                <span
                  className={analysis.signal === "BUY" ? "text-green-400" : "text-red-400"}
                >
                  {analysis.signal}
                </span>
              </div>
              <div>
                <span className="text-slate-400">RR: </span>
                <span className="text-white">{analysis.risk_reward}:1</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const TradeCard = ({ trade, onClose }) => (
  <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
    <div className="flex items-center justify-between mb-2">
      <div className="flex items-center gap-2">
        <span className="text-white font-medium">{trade.symbol}</span>
        <span
          className={`px-2 py-0.5 rounded text-xs font-medium ${
            trade.direction === "BUY"
              ? "bg-green-500/20 text-green-400"
              : "bg-red-500/20 text-red-400"
          }`}
        >
          {trade.direction}
        </span>
        {trade.is_copy && (
          <span className="px-2 py-0.5 rounded text-xs font-medium bg-purple-500/20 text-purple-400">
            COPY
          </span>
        )}
      </div>
      <span
        className={`px-2 py-0.5 rounded text-xs font-medium ${
          trade.status === "open"
            ? "bg-blue-500/20 text-blue-400"
            : trade.pnl >= 0
            ? "bg-green-500/20 text-green-400"
            : "bg-red-500/20 text-red-400"
        }`}
      >
        {trade.status.toUpperCase()}
      </span>
    </div>
    <div className="grid grid-cols-4 gap-2 text-sm mb-2">
      <div>
        <p className="text-slate-400 text-xs">Entry</p>
        <p className="text-white">{trade.entry_price?.toFixed(5)}</p>
      </div>
      <div>
        <p className="text-slate-400 text-xs">Lot</p>
        <p className="text-white">{trade.lot_size}</p>
      </div>
      <div>
        <p className="text-slate-400 text-xs">SL</p>
        <p className="text-red-400">{trade.stop_loss?.toFixed(5)}</p>
      </div>
      <div>
        <p className="text-slate-400 text-xs">TP</p>
        <p className="text-green-400">{trade.take_profit?.toFixed(5)}</p>
      </div>
    </div>
    {trade.status === "closed" && (
      <div className="flex items-center justify-between pt-2 border-t border-slate-700">
        <span className="text-slate-400 text-sm">P&L</span>
        <span
          className={`font-medium ${
            trade.pnl >= 0 ? "text-green-400" : "text-red-400"
          }`}
        >
          {trade.pnl >= 0 ? "+" : ""}
          ${trade.pnl?.toFixed(2)}
        </span>
      </div>
    )}
    {trade.status === "open" && onClose && (
      <button
        onClick={() => onClose(trade)}
        className="w-full mt-2 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-sm rounded-lg transition-colors"
        data-testid={`close-trade-${trade.id}`}
      >
        Close Trade
      </button>
    )}
  </div>
);

// Beautiful Stat Card with Gradient
const GradientStatCard = ({ title, value, icon: Icon, gradient, trend, subtitle }) => (
  <div className={`relative overflow-hidden rounded-2xl p-5 ${gradient}`}>
    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-16 translate-x-16" />
    <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-y-12 -translate-x-12" />
    <div className="relative">
      <div className="flex items-center justify-between mb-3">
        <div className={`p-2.5 rounded-xl bg-white/20 backdrop-blur-sm`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
            trend >= 0 ? "bg-green-500/30 text-green-200" : "bg-red-500/30 text-red-200"
          }`}>
            {trend >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
            {Math.abs(trend)}%
          </div>
        )}
      </div>
      <p className="text-white/70 text-sm mb-1">{title}</p>
      <p className="text-2xl font-bold text-white">{value}</p>
      {subtitle && <p className="text-white/50 text-xs mt-1">{subtitle}</p>}
    </div>
  </div>
);

// Circular Progress Indicator
const CircularProgress = ({ value, max, label, color }) => {
  const percentage = Math.min((value / max) * 100, 100);
  const circumference = 2 * Math.PI * 40;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;
  
  return (
    <div className="flex flex-col items-center">
      <div className="relative w-24 h-24">
        <svg className="w-24 h-24 transform -rotate-90">
          <circle
            cx="48"
            cy="48"
            r="40"
            stroke="currentColor"
            strokeWidth="8"
            fill="none"
            className="text-slate-700"
          />
          <circle
            cx="48"
            cy="48"
            r="40"
            stroke={color}
            strokeWidth="8"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-1000"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-xl font-bold text-white">{value}%</span>
        </div>
      </div>
      <span className="text-slate-400 text-sm mt-2">{label}</span>
    </div>
  );
};

// Pages
const DashboardPage = ({ store, refreshData }) => {
  const { dashboardStats, candles, analysis, selectedSymbol, dataSource, loading, user } = store;

  const symbols = ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD", "BTCUSD", "AAPL", "MSFT", "SPY"];
  const sources = ["mock", "yahoo", "twelvedata", "alphavantage"];

  const totalBalance = (user?.balance || 0) + (user?.profit || 0) + (user?.reward || 0);
  const profitPercent = user?.balance > 0 ? ((user?.profit || 0) / user?.balance * 100).toFixed(1) : 0;

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-yellow-400" />
            Welcome back, {user?.username || "Trader"}!
          </h1>
          <p className="text-slate-400 mt-1">Here's your trading overview</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSymbol}
            onChange={(e) => {
              store.updateState({ selectedSymbol: e.target.value });
              refreshData(e.target.value, dataSource);
            }}
            className="bg-slate-800 border border-slate-600 text-white rounded-lg px-3 py-2 text-sm"
            data-testid="symbol-select"
          >
            {symbols.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={dataSource}
            onChange={(e) => {
              store.updateState({ dataSource: e.target.value });
              refreshData(selectedSymbol, e.target.value);
            }}
            className="bg-slate-800 border border-slate-600 text-white rounded-lg px-3 py-2 text-sm"
            data-testid="source-select"
          >
            {sources.map((s) => (
              <option key={s} value={s}>
                {s.toUpperCase()}
              </option>
            ))}
          </select>
          <button
            onClick={() => refreshData(selectedSymbol, dataSource)}
            className="p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
            data-testid="refresh-btn"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Beautiful Gradient Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <GradientStatCard
          title="Total Balance"
          value={`$${totalBalance.toFixed(2)}`}
          icon={Wallet}
          gradient="bg-gradient-to-br from-blue-600 to-blue-800"
          subtitle="Available funds"
        />
        <GradientStatCard
          title="Profit/Loss"
          value={`$${(user?.profit || 0).toFixed(2)}`}
          icon={TrendingUp}
          gradient="bg-gradient-to-br from-emerald-500 to-emerald-700"
          trend={parseFloat(profitPercent)}
          subtitle="Trading profit"
        />
        <GradientStatCard
          title="Rewards"
          value={`$${(user?.reward || 0).toFixed(2)}`}
          icon={Gift}
          gradient="bg-gradient-to-br from-purple-500 to-purple-700"
          subtitle="From referrals"
        />
        <GradientStatCard
          title="Open Trades"
          value={dashboardStats?.open_trades || 0}
          icon={Target}
          gradient="bg-gradient-to-br from-orange-500 to-orange-700"
          subtitle="Active positions"
        />
      </div>

      {/* Performance Indicators */}
      <div className="grid lg:grid-cols-4 gap-6">
        <div className="bg-slate-800 rounded-2xl p-6 border border-slate-700">
          <h3 className="text-white font-medium mb-4 flex items-center gap-2">
            <PieChart className="w-5 h-5 text-blue-400" />
            Performance
          </h3>
          <div className="flex justify-around">
            <CircularProgress 
              value={analysis?.ai_score || 0} 
              max={100} 
              label="AI Score" 
              color="#3b82f6" 
            />
            <CircularProgress 
              value={dashboardStats?.profitable_trades ? Math.round(dashboardStats.profitable_trades / Math.max(dashboardStats.total_trades, 1) * 100) : 0} 
              max={100} 
              label="Win Rate" 
              color="#22c55e" 
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <CandleChart candles={candles} analysis={analysis} />
        </div>
        
        <div>
          <AnalysisPanel analysis={analysis} />
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 flex items-center gap-3">
          <div className="p-3 rounded-xl bg-blue-500/20">
            <Users className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <p className="text-slate-400 text-xs">Total Users</p>
            <p className="text-white font-bold">{dashboardStats?.total_users || 0}</p>
          </div>
        </div>
        <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 flex items-center gap-3">
          <div className="p-3 rounded-xl bg-green-500/20">
            <Activity className="w-5 h-5 text-green-400" />
          </div>
          <div>
            <p className="text-slate-400 text-xs">Total Trades</p>
            <p className="text-white font-bold">{dashboardStats?.total_trades || 0}</p>
          </div>
        </div>
        <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 flex items-center gap-3">
          <div className="p-3 rounded-xl bg-purple-500/20">
            <Zap className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <p className="text-slate-400 text-xs">Signals</p>
            <p className="text-white font-bold">{dashboardStats?.total_signals || 0}</p>
          </div>
        </div>
        <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 flex items-center gap-3">
          <div className="p-3 rounded-xl bg-yellow-500/20">
            <Award className="w-5 h-5 text-yellow-400" />
          </div>
          <div>
            <p className="text-slate-400 text-xs">Win Rate</p>
            <p className="text-white font-bold">
              {dashboardStats?.profitable_trades && dashboardStats?.total_trades 
                ? `${Math.round(dashboardStats.profitable_trades / dashboardStats.total_trades * 100)}%`
                : "N/A"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const SignalsPage = ({ store, refreshData }) => {
  const { signals, selectedSymbol, dataSource, loading } = store;
  const [generating, setGenerating] = useState(false);

  const generateSignal = async () => {
    setGenerating(true);
    try {
      await api.generateSignal(selectedSymbol, dataSource);
      const res = await api.getSignals();
      store.updateState({ signals: res.data.signals });
    } catch (error) {
      console.error("Error generating signal:", error);
    }
    setGenerating(false);
  };

  const executeSignal = async (signal) => {
    try {
      const userId = store.user?.id;
      if (!userId) {
        alert("Please create a user first in Settings");
        return;
      }
      await api.createTrade({
        user_id: userId,
        symbol: signal.symbol,
        direction: signal.direction,
        lot_size: signal.lot_size,
        entry_price: signal.entry,
        stop_loss: signal.stop_loss,
        take_profit: signal.take_profit,
      });
      alert("Trade executed successfully!");
    } catch (error) {
      console.error("Error executing trade:", error);
      alert("Failed to execute trade");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Trading Signals</h1>
        <button
          onClick={generateSignal}
          disabled={generating}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
          data-testid="generate-signal-btn"
        >
          {generating ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Zap className="w-4 h-4" />
          )}
          Generate Signal
        </button>
      </div>

      {signals.length === 0 ? (
        <div className="bg-slate-800 rounded-xl p-8 border border-slate-700 text-center">
          <Zap className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400">No signals yet. Generate a signal to get started.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {signals.map((signal) => (
            <SignalCard key={signal.id} signal={signal} onExecute={executeSignal} />
          ))}
        </div>
      )}
    </div>
  );
};

// Auto Trading Bot Page
const BotPage = ({ store }) => {
  const [botStatus, setBotStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [scanResults, setScanResults] = useState(null);
  const [config, setConfig] = useState({
    symbols: "EURUSD,GBPUSD,USDJPY,XAUUSD",
    ai_threshold: 70,
    scan_interval: 60,
    max_positions: 5,
    risk_percent: 1.0,
    data_source: "mock"
  });

  const loadBotStatus = useCallback(async () => {
    try {
      const res = await api.getBotStatus();
      setBotStatus(res.data);
      if (res.data.active) {
        setConfig({
          symbols: res.data.symbols.join(","),
          ai_threshold: res.data.ai_threshold,
          scan_interval: res.data.scan_interval,
          max_positions: res.data.max_positions,
          risk_percent: res.data.risk_percent,
          data_source: res.data.data_source
        });
      }
    } catch (error) {
      console.error("Error loading bot status:", error);
    }
  }, []);

  useEffect(() => {
    loadBotStatus();
    const interval = setInterval(loadBotStatus, 5000);
    return () => clearInterval(interval);
  }, [loadBotStatus]);

  const startBot = async () => {
    if (!store.user?.id) {
      alert("Please create a user first in Settings");
      return;
    }
    setLoading(true);
    try {
      await api.startBot({
        user_id: store.user.id,
        ...config
      });
      await loadBotStatus();
      alert("Bot started! It will automatically scan for signals and open trades.");
    } catch (error) {
      console.error("Error starting bot:", error);
      alert("Failed to start bot");
    }
    setLoading(false);
  };

  const stopBot = async () => {
    setLoading(true);
    try {
      await api.stopBot();
      await loadBotStatus();
      alert("Bot stopped");
    } catch (error) {
      console.error("Error stopping bot:", error);
    }
    setLoading(false);
  };

  const scanNow = async () => {
    setLoading(true);
    try {
      const res = await api.scanNow();
      setScanResults(res.data);
    } catch (error) {
      console.error("Error scanning:", error);
      alert("Please start the bot first to configure user");
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Auto Trading Bot</h1>
        <div className="flex items-center gap-2">
          {botStatus?.active ? (
            <button
              onClick={stopBot}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
              data-testid="stop-bot-btn"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Pause className="w-4 h-4" />}
              Stop Bot
            </button>
          ) : (
            <button
              onClick={startBot}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
              data-testid="start-bot-btn"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Start Bot
            </button>
          )}
          <button
            onClick={scanNow}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
            data-testid="scan-now-btn"
          >
            <Eye className="w-4 h-4" />
            Scan Now
          </button>
        </div>
      </div>

      {/* Bot Status Card */}
      <div className={`bg-slate-800 rounded-xl p-6 border ${botStatus?.active ? "border-green-500" : "border-slate-700"}`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-medium text-white">Bot Status</h2>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${
            botStatus?.active 
              ? "bg-green-500/20 text-green-400 animate-pulse" 
              : "bg-slate-600 text-slate-300"
          }`}>
            {botStatus?.active ? "🟢 RUNNING" : "⚫ STOPPED"}
          </span>
        </div>
        
        {botStatus?.active && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div className="bg-slate-700/50 rounded-lg p-3">
              <p className="text-slate-400 text-xs">Trades Opened</p>
              <p className="text-2xl font-bold text-green-400">{botStatus.trades_opened}</p>
            </div>
            <div className="bg-slate-700/50 rounded-lg p-3">
              <p className="text-slate-400 text-xs">AI Threshold</p>
              <p className="text-2xl font-bold text-blue-400">{botStatus.ai_threshold}%</p>
            </div>
            <div className="bg-slate-700/50 rounded-lg p-3">
              <p className="text-slate-400 text-xs">Scan Interval</p>
              <p className="text-2xl font-bold text-purple-400">{botStatus.scan_interval}s</p>
            </div>
            <div className="bg-slate-700/50 rounded-lg p-3">
              <p className="text-slate-400 text-xs">Last Scan</p>
              <p className="text-sm font-medium text-white">
                {botStatus.last_scan ? new Date(botStatus.last_scan).toLocaleTimeString() : "Never"}
              </p>
            </div>
          </div>
        )}
        
        <div className="flex flex-wrap gap-2">
          {botStatus?.symbols?.map((symbol) => (
            <span key={symbol} className="px-2 py-1 bg-slate-700 text-slate-300 text-sm rounded">
              {symbol}
            </span>
          ))}
        </div>
      </div>

      {/* Configuration */}
      {!botStatus?.active && (
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Bot Configuration</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-400 text-sm mb-1">Symbols (comma-separated)</label>
              <input
                type="text"
                value={config.symbols}
                onChange={(e) => setConfig({ ...config, symbols: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                data-testid="bot-symbols-input"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">AI Threshold (%)</label>
              <input
                type="number"
                value={config.ai_threshold}
                onChange={(e) => setConfig({ ...config, ai_threshold: parseInt(e.target.value) })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                min="50"
                max="100"
                data-testid="bot-threshold-input"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">Scan Interval (seconds)</label>
              <input
                type="number"
                value={config.scan_interval}
                onChange={(e) => setConfig({ ...config, scan_interval: parseInt(e.target.value) })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                min="30"
                max="300"
                data-testid="bot-interval-input"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">Max Positions</label>
              <input
                type="number"
                value={config.max_positions}
                onChange={(e) => setConfig({ ...config, max_positions: parseInt(e.target.value) })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                min="1"
                max="20"
                data-testid="bot-positions-input"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">Risk Per Trade (%)</label>
              <input
                type="number"
                value={config.risk_percent}
                onChange={(e) => setConfig({ ...config, risk_percent: parseFloat(e.target.value) })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                min="0.1"
                max="5"
                step="0.1"
                data-testid="bot-risk-input"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">Data Source</label>
              <select
                value={config.data_source}
                onChange={(e) => setConfig({ ...config, data_source: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                data-testid="bot-source-select"
              >
                <option value="mock">Mock Data</option>
                <option value="yahoo">Yahoo Finance</option>
                <option value="twelvedata">Twelve Data</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Scan Results */}
      {scanResults && (
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Scan Results</h2>
          <p className="text-slate-400 text-sm mb-4">
            Scanned {scanResults.symbols_scanned} symbols at {new Date(scanResults.timestamp).toLocaleString()}
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {scanResults.results?.map((result) => (
              <div
                key={result.symbol}
                className={`p-4 rounded-lg border ${
                  result.meets_threshold
                    ? "bg-green-500/10 border-green-500/30"
                    : "bg-slate-700/50 border-slate-600"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-white font-medium">{result.symbol}</span>
                  {result.direction && (
                    <span className={`px-2 py-0.5 rounded text-xs ${
                      result.direction === "BUY" 
                        ? "bg-green-500/20 text-green-400" 
                        : "bg-red-500/20 text-red-400"
                    }`}>
                      {result.direction}
                    </span>
                  )}
                </div>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-400">AI Score</span>
                    <span className={`font-medium ${
                      result.ai_score >= 70 ? "text-green-400" : "text-yellow-400"
                    }`}>
                      {result.ai_score}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Structure</span>
                    <span className="text-white">{result.structure}</span>
                  </div>
                  {result.confirmation && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Confirm</span>
                      <span className="text-purple-400 font-mono text-xs">{result.confirmation}</span>
                    </div>
                  )}
                  {result.crt && (
                    <span className="inline-block px-2 py-0.5 bg-orange-500/20 text-orange-400 text-xs rounded">
                      CRT {result.crt.multiplier}x
                    </span>
                  )}
                  {result.tbs && (
                    <span className="inline-block px-2 py-0.5 bg-cyan-500/20 text-cyan-400 text-xs rounded ml-1">
                      TBS ✓
                    </span>
                  )}
                </div>
                {result.meets_threshold && (
                  <div className="mt-2 pt-2 border-t border-slate-600">
                    <span className="text-green-400 text-xs">✓ Meets threshold - Trade eligible</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Activity */}
      {botStatus?.scan_results?.length > 0 && (
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Recent Activity</h2>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {botStatus.scan_results.slice().reverse().map((result, idx) => (
              <div key={idx} className="flex items-center justify-between p-2 bg-slate-700/50 rounded-lg text-sm">
                <span className="text-slate-400">
                  {new Date(result.timestamp).toLocaleTimeString()}
                </span>
                {result.status === "skipped" ? (
                  <span className="text-yellow-400">{result.reason}</span>
                ) : result.status === "error" ? (
                  <span className="text-red-400">{result.error}</span>
                ) : (
                  <div className="flex items-center gap-4">
                    <span className="text-slate-300">
                      Scanned: {result.symbols_scanned}
                    </span>
                    <span className="text-blue-400">
                      Signals: {result.signals_found}
                    </span>
                    <span className="text-green-400">
                      Trades: {result.trades_executed}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4">How It Works</h2>
        <div className="grid md:grid-cols-2 gap-4 text-sm text-slate-300">
          <div className="space-y-2">
            <p className="flex items-start gap-2">
              <span className="text-blue-400">1.</span>
              Bot scans configured symbols at the set interval
            </p>
            <p className="flex items-start gap-2">
              <span className="text-blue-400">2.</span>
              Analyzes using SMC: Structure, Liquidity, OB, FVG, CRT, TBS
            </p>
            <p className="flex items-start gap-2">
              <span className="text-blue-400">3.</span>
              Calculates AI Score based on all confirmations
            </p>
          </div>
          <div className="space-y-2">
            <p className="flex items-start gap-2">
              <span className="text-green-400">4.</span>
              If score ≥ threshold, automatically opens position
            </p>
            <p className="flex items-start gap-2">
              <span className="text-green-400">5.</span>
              Respects kill zones (7-10 AM, 1-4 PM UTC)
            </p>
            <p className="flex items-start gap-2">
              <span className="text-green-400">6.</span>
              Enforces max positions and drawdown limits
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const TradesPage = ({ store }) => {
  const [trades, setTrades] = useState([]);
  const [signals, setSignals] = useState([]);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('table'); // 'table' or 'cards'
  const [livePrices, setLivePrices] = useState({}); // Simulated live prices
  const [tick, setTick] = useState(0); // Force re-render for animations

  const loadTrades = useCallback(async () => {
    setLoading(true);
    try {
      const [tradesRes, signalsRes] = await Promise.all([
        api.getTrades(),
        api.getSignals()
      ]);
      setTrades(tradesRes.data.trades);
      setSignals(signalsRes.data.signals || []);
      
      // Initialize live prices for open trades
      const openTrades = tradesRes.data.trades.filter(t => t.status === 'open');
      const initialPrices = {};
      openTrades.forEach(trade => {
        initialPrices[trade.id] = trade.entry_price;
      });
      setLivePrices(initialPrices);
    } catch (error) {
      console.error("Error loading trades:", error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadTrades();
  }, [loadTrades]);

  // Simulate live price movement every 1 second
  useEffect(() => {
    const interval = setInterval(() => {
      setLivePrices(prev => {
        const updated = { ...prev };
        Object.keys(updated).forEach(tradeId => {
          // Random price movement: -0.05% to +0.05%
          const movement = (Math.random() - 0.5) * 0.001;
          updated[tradeId] = updated[tradeId] * (1 + movement);
        });
        return updated;
      });
      setTick(t => t + 1);
    }, 1000);
    
    return () => clearInterval(interval);
  }, []);

  const closeTrade = async (trade) => {
    try {
      const closePrice = livePrices[trade.id] || trade.entry_price;
      await api.closeTrade(trade.id, closePrice);
      loadTrades();
    } catch (error) {
      console.error("Error closing trade:", error);
    }
  };

  // Calculate P&L for a trade
  const calculatePnL = (trade) => {
    const currentPrice = livePrices[trade.id] || trade.entry_price;
    const priceDiff = trade.direction === 'BUY' 
      ? currentPrice - trade.entry_price 
      : trade.entry_price - currentPrice;
    
    // P&L = price difference * lot size * 100000 (standard lot)
    const pnl = priceDiff * (trade.lot_size || 0.01) * 100000;
    const pips = priceDiff * 10000;
    const percentChange = (priceDiff / trade.entry_price) * 100;
    
    return { pnl, pips, currentPrice, percentChange };
  };

  const openTrades = trades.filter((t) => t.status === "open");
  const closedTrades = trades.filter((t) => t.status === "closed");

  // Create numbered array 1-300 for display slots
  const tradeSlots = Array.from({ length: 300 }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Trades & Signals</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode(viewMode === 'table' ? 'cards' : 'table')}
            className="px-3 py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm rounded-lg transition-colors"
          >
            {viewMode === 'table' ? 'Card View' : 'Table View'}
          </button>
          <button
            onClick={loadTrades}
            className="p-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
            data-testid="refresh-trades-btn"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Signals Observer Panel - 300 slots */}
      <div className="bg-gradient-to-r from-blue-900/50 to-purple-900/50 rounded-xl p-4 border border-blue-500/30">
        <div className="flex items-center gap-2 mb-3">
          <Zap className="w-5 h-5 text-yellow-400" />
          <h2 className="text-lg font-medium text-white">Signal Observer ({signals.length}/300)</h2>
          <span className="ml-auto px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded-full animate-pulse">
            LIVE
          </span>
        </div>
        <div className="bg-slate-800/50 rounded-lg border border-slate-700 overflow-hidden">
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-900">
                <tr className="text-slate-400 text-xs border-b border-slate-600">
                  <th className="text-left py-2 px-2 w-14">#</th>
                  <th className="text-left py-2 px-2">Symbol</th>
                  <th className="text-left py-2 px-2">Direction</th>
                  <th className="text-right py-2 px-2">Entry</th>
                  <th className="text-right py-2 px-2">SL</th>
                  <th className="text-right py-2 px-2">TP</th>
                  <th className="text-right py-2 px-2">AI Score</th>
                  <th className="text-center py-2 px-2">Confirm</th>
                  <th className="text-center py-2 px-2">RR</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 300 }, (_, i) => i + 1).map((slot) => {
                  const signal = signals[slot - 1];
                  return (
                    <tr 
                      key={slot} 
                      className={`border-b border-slate-700/30 ${signal ? 'bg-slate-800/80 hover:bg-slate-700/50' : 'bg-slate-800/20'}`}
                    >
                      <td className="py-1.5 px-2 text-slate-500 font-mono text-xs">{String(slot).padStart(3, '0')}</td>
                      {signal ? (
                        <>
                          <td className="py-1.5 px-2 text-white font-medium">{signal.symbol}</td>
                          <td className="py-1.5 px-2">
                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                              signal.direction === "BUY" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
                            }`}>
                              {signal.direction}
                            </span>
                          </td>
                          <td className="py-1.5 px-2 text-right text-white font-mono text-xs">{signal.entry?.toFixed(5)}</td>
                          <td className="py-1.5 px-2 text-right text-red-400 font-mono text-xs">{signal.stop_loss?.toFixed(5)}</td>
                          <td className="py-1.5 px-2 text-right text-green-400 font-mono text-xs">{signal.take_profit?.toFixed(5)}</td>
                          <td className="py-1.5 px-2 text-right">
                            <span className={`font-medium text-xs ${signal.ai_score >= 70 ? 'text-green-400' : signal.ai_score >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                              {signal.ai_score}%
                            </span>
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            {signal.crt && <span className="px-1 py-0.5 bg-purple-500/20 text-purple-400 text-xs rounded mr-1">CRT</span>}
                            {signal.tbs && <span className="px-1 py-0.5 bg-blue-500/20 text-blue-400 text-xs rounded">TBS</span>}
                          </td>
                          <td className="py-1.5 px-2 text-center text-yellow-400 font-mono text-xs">
                            {signal.risk_reward || '—'}:1
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="py-1.5 px-2 text-slate-600">—</td>
                          <td className="py-1.5 px-2 text-slate-600">—</td>
                          <td className="py-1.5 px-2 text-slate-600 text-right">—</td>
                          <td className="py-1.5 px-2 text-slate-600 text-right">—</td>
                          <td className="py-1.5 px-2 text-slate-600 text-right">—</td>
                          <td className="py-1.5 px-2 text-slate-600 text-right">—</td>
                          <td className="py-1.5 px-2 text-slate-600 text-center">—</td>
                          <td className="py-1.5 px-2 text-slate-600 text-center">—</td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Active Trades Table View */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-green-400" />
          <h2 className="text-lg font-medium text-white">Active Trades ({openTrades.length}/300)</h2>
          <span className="ml-2 px-2 py-0.5 bg-green-500/20 text-green-400 text-xs rounded-full animate-pulse">
            LIVE
          </span>
          <span className="text-slate-500 text-xs ml-auto">Updates every 1s</span>
        </div>
        
        {viewMode === 'table' ? (
          <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-900">
                  <tr className="text-slate-400 text-xs border-b border-slate-600">
                    <th className="text-left py-3 px-2 w-14">#</th>
                    <th className="text-left py-3 px-2">Symbol</th>
                    <th className="text-left py-3 px-2">Dir</th>
                    <th className="text-right py-3 px-2">Entry</th>
                    <th className="text-right py-3 px-2">Current</th>
                    <th className="text-right py-3 px-2">Lot</th>
                    <th className="text-right py-3 px-2">Pips</th>
                    <th className="text-right py-3 px-2">P&L ($)</th>
                    <th className="text-center py-3 px-2">Status</th>
                    <th className="text-center py-3 px-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {tradeSlots.map((slot) => {
                    const trade = openTrades[slot - 1];
                    const pnlData = trade ? calculatePnL(trade) : null;
                    return (
                      <tr 
                        key={slot} 
                        className={`border-b border-slate-700/30 ${trade ? (pnlData?.pnl >= 0 ? 'bg-green-900/10' : 'bg-red-900/10') : 'bg-slate-800/30'} hover:bg-slate-700/30 transition-colors`}
                      >
                        <td className="py-2 px-2 text-slate-500 font-mono text-xs">{String(slot).padStart(3, '0')}</td>
                        {trade ? (
                          <>
                            <td className="py-2 px-2 text-white font-medium">{trade.symbol}</td>
                            <td className="py-2 px-2">
                              <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                                trade.direction === "BUY" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
                              }`}>
                                {trade.direction === "BUY" ? "↑ BUY" : "↓ SELL"}
                              </span>
                            </td>
                            <td className="py-2 px-2 text-right text-slate-400 font-mono text-xs">{trade.entry_price?.toFixed(5)}</td>
                            <td className={`py-2 px-2 text-right font-mono text-xs font-medium ${pnlData?.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                              {pnlData?.currentPrice?.toFixed(5)}
                              <span className="ml-1 text-xs opacity-70">
                                {pnlData?.pnl >= 0 ? '▲' : '▼'}
                              </span>
                            </td>
                            <td className="py-2 px-2 text-right text-white font-mono text-xs">{trade.lot_size}</td>
                            <td className={`py-2 px-2 text-right font-mono text-xs font-medium ${pnlData?.pips >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                              {pnlData?.pips >= 0 ? '+' : ''}{pnlData?.pips?.toFixed(1)}
                            </td>
                            <td className={`py-2 px-2 text-right font-mono text-xs font-bold ${pnlData?.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                              {pnlData?.pnl >= 0 ? '+' : ''}${pnlData?.pnl?.toFixed(2)}
                            </td>
                            <td className="py-2 px-2 text-center">
                              <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${
                                pnlData?.pnl >= 0 
                                  ? 'bg-green-500/20 text-green-400' 
                                  : 'bg-red-500/20 text-red-400'
                              }`}>
                                {pnlData?.pnl >= 0 ? '🟢 PROFIT' : '🔴 LOSS'}
                              </span>
                            </td>
                            <td className="py-2 px-2 text-center">
                              <button
                                onClick={() => closeTrade(trade)}
                                className={`px-2 py-1 text-white text-xs rounded transition-colors ${
                                  pnlData?.pnl >= 0 
                                    ? 'bg-green-600 hover:bg-green-700' 
                                    : 'bg-red-600 hover:bg-red-700'
                                }`}
                                data-testid={`close-trade-${trade.id}`}
                              >
                                {pnlData?.pnl >= 0 ? 'Take Profit' : 'Stop Loss'}
                              </button>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-2 px-2 text-slate-600">—</td>
                            <td className="py-2 px-2 text-slate-600">—</td>
                            <td className="py-2 px-2 text-slate-600 text-right">—</td>
                            <td className="py-2 px-2 text-slate-600 text-right">—</td>
                            <td className="py-2 px-2 text-slate-600 text-right">—</td>
                            <td className="py-2 px-2 text-slate-600 text-right">—</td>
                            <td className="py-2 px-2 text-slate-600 text-right">—</td>
                            <td className="py-2 px-2 text-center">
                              <span className="text-slate-600 text-xs">Empty</span>
                            </td>
                            <td className="py-2 px-2"></td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          openTrades.length === 0 ? (
            <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 text-center">
              <p className="text-slate-400">No open positions</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {openTrades.map((trade, idx) => {
                const pnlData = calculatePnL(trade);
                return (
                  <div key={trade.id} className={`relative rounded-xl p-4 border ${pnlData.pnl >= 0 ? 'bg-green-900/20 border-green-500/30' : 'bg-red-900/20 border-red-500/30'}`}>
                    <span className="absolute -top-2 -left-2 bg-slate-900 text-slate-400 text-xs font-mono px-2 py-1 rounded border border-slate-600">
                      #{String(idx + 1).padStart(3, '0')}
                    </span>
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="text-white font-bold">{trade.symbol}</h3>
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                          trade.direction === "BUY" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
                        }`}>
                          {trade.direction === "BUY" ? "↑ BUY" : "↓ SELL"}
                        </span>
                      </div>
                      <span className={`px-2 py-1 rounded text-xs font-bold ${pnlData.pnl >= 0 ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                        {pnlData.pnl >= 0 ? '🟢 PROFIT' : '🔴 LOSS'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                      <div>
                        <span className="text-slate-400">Entry:</span>
                        <span className="text-white ml-1 font-mono">{trade.entry_price?.toFixed(5)}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Current:</span>
                        <span className={`ml-1 font-mono font-medium ${pnlData.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {pnlData.currentPrice?.toFixed(5)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">Lot:</span>
                        <span className="text-white ml-1 font-mono">{trade.lot_size}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Pips:</span>
                        <span className={`ml-1 font-mono font-medium ${pnlData.pips >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {pnlData.pips >= 0 ? '+' : ''}{pnlData.pips?.toFixed(1)}
                        </span>
                      </div>
                    </div>
                    <div className={`text-center py-2 rounded-lg mb-3 ${pnlData.pnl >= 0 ? 'bg-green-500/20' : 'bg-red-500/20'}`}>
                      <span className={`text-2xl font-bold ${pnlData.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {pnlData.pnl >= 0 ? '+' : ''}${pnlData.pnl?.toFixed(2)}
                      </span>
                    </div>
                    <button
                      onClick={() => closeTrade(trade)}
                      className={`w-full py-2 text-white text-sm rounded-lg font-medium transition-colors ${
                        pnlData.pnl >= 0 
                          ? 'bg-green-600 hover:bg-green-700' 
                          : 'bg-red-600 hover:bg-red-700'
                      }`}
                    >
                      {pnlData.pnl >= 0 ? '✓ Take Profit' : '✕ Stop Loss'}
                    </button>
                  </div>
                );
              })}
            </div>
          )
        )}
      </div>

      {/* Trade History */}
      <div>
        <h2 className="text-lg font-medium text-white mb-3">Trade History ({closedTrades.length})</h2>
        {closedTrades.length === 0 ? (
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 text-center">
            <p className="text-slate-400">No trade history</p>
          </div>
        ) : (
          <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-900">
                  <tr className="text-slate-400 text-xs border-b border-slate-600">
                    <th className="text-left py-3 px-3 w-16">#</th>
                    <th className="text-left py-3 px-3">Symbol</th>
                    <th className="text-left py-3 px-3">Direction</th>
                    <th className="text-right py-3 px-3">Entry</th>
                    <th className="text-right py-3 px-3">Close</th>
                    <th className="text-right py-3 px-3">Lot</th>
                    <th className="text-right py-3 px-3">P&L</th>
                  </tr>
                </thead>
                <tbody>
                  {closedTrades.map((trade, idx) => (
                    <tr key={trade.id} className="border-b border-slate-700/30 hover:bg-slate-700/30">
                      <td className="py-2 px-3 text-slate-500 font-mono text-xs">{String(idx + 1).padStart(3, '0')}</td>
                      <td className="py-2 px-3 text-white font-medium">{trade.symbol}</td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                          trade.direction === "BUY" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
                        }`}>
                          {trade.direction}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right text-white font-mono">{trade.entry_price?.toFixed(5)}</td>
                      <td className="py-2 px-3 text-right text-white font-mono">{trade.close_price?.toFixed(5)}</td>
                      <td className="py-2 px-3 text-right text-white font-mono">{trade.lot_size}</td>
                      <td className={`py-2 px-3 text-right font-medium ${trade.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {trade.pnl >= 0 ? '+' : ''}${trade.pnl?.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const CopyTradePage = ({ store }) => {
  const [masters, setMasters] = useState([]);
  const [followers, setFollowers] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const mastersRes = await api.getMasters();
      setMasters(mastersRes.data.masters);
      if (store.user?.id) {
        const followersRes = await api.getFollowers(store.user.id);
        setFollowers(followersRes.data.followers);
      }
    } catch (error) {
      console.error("Error loading copy trade data:", error);
    }
    setLoading(false);
  }, [store.user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const becomeMaster = async () => {
    if (!store.user?.id) {
      alert("Please create a user first");
      return;
    }
    try {
      await api.becomeMaster(store.user.id);
      alert("You are now a master trader!");
      loadData();
    } catch (error) {
      console.error("Error becoming master:", error);
    }
  };

  const followMaster = async (masterId) => {
    if (!store.user?.id) {
      alert("Please create a user first");
      return;
    }
    try {
      await api.followMaster(store.user.id, masterId, 1.0);
      alert("Now following master trader!");
      loadData();
    } catch (error) {
      console.error("Error following master:", error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Copy Trading</h1>
        <button
          onClick={becomeMaster}
          className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
          data-testid="become-master-btn"
        >
          <Users className="w-4 h-4" />
          Become Master
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Master Traders</h2>
          {masters.length === 0 ? (
            <p className="text-slate-400">No master traders yet</p>
          ) : (
            <div className="space-y-3">
              {masters.map((master) => (
                <div
                  key={master.id}
                  className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg"
                >
                  <div>
                    <p className="text-white font-medium">{master.username}</p>
                    <p className="text-slate-400 text-sm">
                      Balance: ${master.balance?.toFixed(2)}
                    </p>
                  </div>
                  <button
                    onClick={() => followMaster(master.id)}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition-colors"
                    data-testid={`follow-master-${master.id}`}
                  >
                    Follow
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Your Followers</h2>
          {followers.length === 0 ? (
            <p className="text-slate-400">No followers yet</p>
          ) : (
            <div className="space-y-3">
              {followers.map((follower) => (
                <div
                  key={follower.id}
                  className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg"
                >
                  <div>
                    <p className="text-white font-medium">Follower</p>
                    <p className="text-slate-400 text-sm">Ratio: {follower.ratio}x</p>
                  </div>
                  <span className="px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded">
                    Active
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ReferralsPage = ({ store }) => {
  const [referralData, setReferralData] = useState(null);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const loadReferrals = async () => {
      if (!store.user?.id) return;
      try {
        const [refRes, statsRes] = await Promise.all([
          api.getReferrals(store.user.id),
          api.getReferralStats(store.user.id),
        ]);
        setReferralData(refRes.data);
        setStats(statsRes.data);
      } catch (error) {
        console.error("Error loading referrals:", error);
      }
    };
    loadReferrals();
  }, [store.user?.id]);

  const levels = {
    1: 10, 2: 5, 3: 3, 4: 2, 5: 1, 6: 1, 7: 0.5, 8: 0.5, 9: 0.25, 10: 0.25,
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Referral Program</h1>

      <div className="grid md:grid-cols-3 gap-4">
        <StatCard
          title="Your Referral Code"
          value={stats?.referral_code || "N/A"}
          icon={Gift}
          color="purple"
        />
        <StatCard
          title="Total Referrals"
          value={stats?.total_referrals || 0}
          icon={Users}
          color="blue"
        />
        <StatCard
          title="Total Rewards"
          value={`$${(stats?.total_reward || 0).toFixed(2)}`}
          icon={DollarSign}
          color="green"
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">10-Level Commission Structure</h2>
          <div className="space-y-2">
            {Object.entries(levels).map(([level, percent]) => (
              <div
                key={level}
                className="flex items-center justify-between p-2 bg-slate-700/50 rounded-lg"
              >
                <span className="text-slate-300">Level {level}</span>
                <span className="text-green-400 font-medium">{percent}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Direct Referrals</h2>
          {referralData?.direct_referrals?.length === 0 ? (
            <p className="text-slate-400">No referrals yet. Share your code to earn rewards!</p>
          ) : (
            <div className="space-y-3">
              {referralData?.direct_referrals?.map((ref) => (
                <div
                  key={ref.id}
                  className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg"
                >
                  <div>
                    <p className="text-white font-medium">{ref.username}</p>
                    <p className="text-slate-400 text-sm">{ref.email}</p>
                  </div>
                  <span className="text-green-400 text-sm">
                    +${((ref.profit || 0) * 0.1).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============ RANKINGS PAGE ============
const RankingsPage = ({ store }) => {
  const [ranking, setRanking] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);

  const tierColors = {
    none: { bg: "bg-slate-600", text: "text-slate-400", border: "border-slate-500" },
    bronze: { bg: "bg-gradient-to-r from-amber-700 to-amber-900", text: "text-amber-400", border: "border-amber-500" },
    silver: { bg: "bg-gradient-to-r from-slate-400 to-slate-600", text: "text-slate-300", border: "border-slate-400" },
    gold: { bg: "bg-gradient-to-r from-yellow-500 to-yellow-700", text: "text-yellow-400", border: "border-yellow-500" },
    platinum: { bg: "bg-gradient-to-r from-cyan-400 to-cyan-600", text: "text-cyan-400", border: "border-cyan-400" },
    diamond: { bg: "bg-gradient-to-r from-purple-500 to-pink-500", text: "text-purple-400", border: "border-purple-500" },
  };

  const tierIcons = {
    none: "⭕",
    bronze: "🥉",
    silver: "🥈",
    gold: "🥇",
    platinum: "💎",
    diamond: "👑",
  };

  const loadData = useCallback(async () => {
    if (!store.user?.id) return;
    setLoading(true);
    try {
      const [rankRes, leaderRes] = await Promise.all([
        api.getUserRanking(store.user.id),
        api.getRankingLeaderboard(10)
      ]);
      setRanking(rankRes.data);
      setLeaderboard(leaderRes.data.leaderboard || []);
    } catch (error) {
      console.error("Error loading ranking data:", error);
    }
    setLoading(false);
  }, [store.user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const claimReward = async () => {
    if (!store.user?.id) return;
    setClaiming(true);
    try {
      const res = await api.claimTierReward(store.user.id);
      alert(res.data.message);
      loadData();
    } catch (error) {
      alert(error.response?.data?.detail || "Failed to claim reward");
    }
    setClaiming(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
      </div>
    );
  }

  if (ranking?.enabled === false) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-white">Rankings</h1>
        <div className="bg-slate-800 rounded-xl p-8 border border-slate-700 text-center">
          <Trophy className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400">Ranking system is currently disabled</p>
        </div>
      </div>
    );
  }

  const currentTier = ranking?.tier || "none";
  const tierColor = tierColors[currentTier];
  const progress = ranking?.settings?.[ranking?.next_tier] 
    ? ((ranking.downline_subscriptions - (ranking.settings[currentTier]?.min || 0)) / 
       ((ranking.settings[ranking.next_tier]?.min || 1) - (ranking.settings[currentTier]?.min || 0))) * 100
    : 100;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Crown className="w-6 h-6 text-yellow-400" />
          Rankings
        </h1>
        <button
          onClick={loadData}
          className="p-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Current Tier Card */}
      <div className={`${tierColor.bg} rounded-2xl p-6 border ${tierColor.border}`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-white/70 text-sm mb-1">Your Current Tier</p>
            <h2 className="text-3xl font-bold text-white flex items-center gap-3">
              <span className="text-4xl">{tierIcons[currentTier]}</span>
              {currentTier.toUpperCase()}
            </h2>
          </div>
          {currentTier !== "none" && !ranking?.reward_claimed && (
            <button
              onClick={claimReward}
              disabled={claiming}
              className="px-6 py-3 bg-white/20 hover:bg-white/30 text-white font-medium rounded-xl transition-colors flex items-center gap-2"
            >
              {claiming ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Gift className="w-4 h-4" />
              )}
              Claim ${ranking?.tier_reward} Reward
            </button>
          )}
          {ranking?.reward_claimed && (
            <span className="px-4 py-2 bg-green-500/20 text-green-400 rounded-lg flex items-center gap-2">
              <CheckCircle className="w-4 h-4" />
              Reward Claimed
            </span>
          )}
        </div>

        {/* Progress to Next Tier */}
        {ranking?.next_tier && (
          <div className="mt-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-white/70">Progress to {ranking.next_tier.toUpperCase()}</span>
              <span className="text-white font-medium">
                {ranking.subscriptions_to_next} more subscription{ranking.subscriptions_to_next !== 1 ? "s" : ""} needed
              </span>
            </div>
            <div className="h-3 bg-black/20 rounded-full overflow-hidden">
              <div 
                className="h-full bg-white/40 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(progress, 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-blue-500/20">
              <Users className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-slate-400 text-xs">Total Downlines</p>
              <p className="text-white text-xl font-bold">{ranking?.total_downlines || 0}</p>
            </div>
          </div>
        </div>
        <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-green-500/20">
              <Key className="w-5 h-5 text-green-400" />
            </div>
            <div>
              <p className="text-slate-400 text-xs">Downline Subscriptions</p>
              <p className="text-white text-xl font-bold">{ranking?.downline_subscriptions || 0}</p>
            </div>
          </div>
        </div>
        <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-yellow-500/20">
              <Trophy className="w-5 h-5 text-yellow-400" />
            </div>
            <div>
              <p className="text-slate-400 text-xs">Tier Reward</p>
              <p className="text-white text-xl font-bold">${ranking?.tier_reward || 0}</p>
            </div>
          </div>
        </div>
        <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-purple-500/20">
              <Medal className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <p className="text-slate-400 text-xs">Tiers Claimed</p>
              <p className="text-white text-xl font-bold">{ranking?.claimed_tiers?.length || 0}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tier Requirements */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <Star className="w-5 h-5 text-yellow-400" />
          Tier Requirements
        </h3>
        <div className="grid md:grid-cols-5 gap-3">
          {["bronze", "silver", "gold", "platinum", "diamond"].map((tier) => {
            const settings = ranking?.settings?.[tier];
            const isCurrentTier = currentTier === tier;
            const isClaimed = ranking?.claimed_tiers?.includes(tier);
            return (
              <div
                key={tier}
                className={`p-4 rounded-xl border ${
                  isCurrentTier 
                    ? `${tierColors[tier].bg} ${tierColors[tier].border}` 
                    : "bg-slate-700/50 border-slate-600"
                }`}
              >
                <div className="text-center">
                  <span className="text-3xl">{tierIcons[tier]}</span>
                  <p className={`font-bold mt-2 ${isCurrentTier ? "text-white" : tierColors[tier].text}`}>
                    {tier.toUpperCase()}
                  </p>
                  <p className="text-slate-400 text-xs mt-1">
                    {settings?.min}{settings?.max ? `-${settings.max}` : "+"} subs
                  </p>
                  <p className={`font-medium mt-2 ${isCurrentTier ? "text-white" : "text-green-400"}`}>
                    ${settings?.reward} reward
                  </p>
                  {isClaimed && (
                    <span className="inline-block mt-2 px-2 py-0.5 bg-green-500/20 text-green-400 text-xs rounded">
                      ✓ Claimed
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Leaderboard */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <Trophy className="w-5 h-5 text-yellow-400" />
          Top Ranked Users
        </h3>
        {leaderboard.length === 0 ? (
          <p className="text-slate-400 text-center py-4">No ranked users yet. Be the first!</p>
        ) : (
          <div className="space-y-2">
            {leaderboard.map((entry, index) => (
              <div
                key={entry.user_id}
                className={`flex items-center justify-between p-3 rounded-lg ${
                  entry.user_id === store.user?.id 
                    ? "bg-blue-500/20 border border-blue-500/30" 
                    : "bg-slate-700/50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={`w-8 h-8 flex items-center justify-center rounded-full font-bold ${
                    index === 0 ? "bg-yellow-500 text-black" :
                    index === 1 ? "bg-slate-400 text-black" :
                    index === 2 ? "bg-amber-700 text-white" :
                    "bg-slate-600 text-white"
                  }`}>
                    {entry.rank}
                  </span>
                  <div>
                    <p className="text-white font-medium">{entry.username}</p>
                    <p className="text-slate-400 text-xs">{entry.total_downlines} downlines</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${tierColors[entry.tier].text} bg-slate-600/50`}>
                    {tierIcons[entry.tier]} {entry.tier.toUpperCase()}
                  </span>
                  <span className="text-green-400 font-medium">{entry.downline_subscriptions} subs</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const LicensesPage = ({ store }) => {
  const [licenses, setLicenses] = useState([]);
  const [validateKey, setValidateKey] = useState("");
  const [validationResult, setValidationResult] = useState(null);

  useEffect(() => {
    const loadLicenses = async () => {
      if (!store.user?.id) return;
      try {
        const res = await api.getLicenses(store.user.id);
        setLicenses(res.data.licenses);
      } catch (error) {
        console.error("Error loading licenses:", error);
      }
    };
    loadLicenses();
  }, [store.user?.id]);

  const createLicense = async (plan, days) => {
    if (!store.user?.id) {
      alert("Please create a user first");
      return;
    }
    try {
      await api.createLicense(store.user.id, plan, days);
      const res = await api.getLicenses(store.user.id);
      setLicenses(res.data.licenses);
      alert("License created successfully!");
    } catch (error) {
      console.error("Error creating license:", error);
    }
  };

  const validateLicense = async () => {
    try {
      const res = await api.validateLicense(validateKey);
      setValidationResult(res.data);
    } catch (error) {
      setValidationResult({ valid: false, error: "Validation failed" });
    }
  };

  const plans = [
    { name: "Basic", days: 30, price: 29 },
    { name: "Pro", days: 90, price: 79 },
    { name: "Enterprise", days: 365, price: 249 },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Licenses</h1>

      <div className="grid md:grid-cols-3 gap-4">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className="bg-slate-800 rounded-xl p-6 border border-slate-700"
          >
            <h3 className="text-xl font-bold text-white mb-2">{plan.name}</h3>
            <p className="text-3xl font-bold text-blue-400 mb-4">${plan.price}</p>
            <p className="text-slate-400 mb-4">{plan.days} days access</p>
            <button
              onClick={() => createLicense(plan.name.toLowerCase(), plan.days)}
              className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
              data-testid={`buy-${plan.name.toLowerCase()}-btn`}
            >
              Get License
            </button>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Your Licenses</h2>
          {licenses.length === 0 ? (
            <p className="text-slate-400">No licenses yet</p>
          ) : (
            <div className="space-y-3">
              {licenses.map((license) => (
                <div
                  key={license.id}
                  className="p-3 bg-slate-700/50 rounded-lg"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-white font-medium">
                      {license.plan?.toUpperCase()}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-xs ${
                        license.active
                          ? "bg-green-500/20 text-green-400"
                          : "bg-red-500/20 text-red-400"
                      }`}
                    >
                      {license.active ? "Active" : "Expired"}
                    </span>
                  </div>
                  <p className="text-slate-400 text-xs break-all">
                    Key: {license.key}
                  </p>
                  <p className="text-slate-400 text-xs mt-1">
                    Expires: {new Date(license.expires_at).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Validate License</h2>
          <div className="space-y-4">
            <input
              type="text"
              value={validateKey}
              onChange={(e) => setValidateKey(e.target.value)}
              placeholder="Enter license key"
              className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              data-testid="validate-key-input"
            />
            <button
              onClick={validateLicense}
              className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
              data-testid="validate-btn"
            >
              Validate
            </button>
            {validationResult && (
              <div
                className={`p-3 rounded-lg ${
                  validationResult.valid
                    ? "bg-green-500/20 text-green-400"
                    : "bg-red-500/20 text-red-400"
                }`}
              >
                {validationResult.valid ? (
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <span>License is valid!</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <XCircle className="w-4 h-4" />
                    <span>{validationResult.error}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const WalletPage = ({ store }) => {
  const [wallet, setWallet] = useState(null);
  const [amount, setAmount] = useState("");

  useEffect(() => {
    const loadWallet = async () => {
      if (!store.user?.id) return;
      try {
        const res = await api.getWallet(store.user.id);
        setWallet(res.data);
      } catch (error) {
        console.error("Error loading wallet:", error);
      }
    };
    loadWallet();
  }, [store.user?.id]);

  const handleDeposit = async () => {
    if (!store.user?.id || !amount) return;
    try {
      await api.deposit(store.user.id, parseFloat(amount));
      const res = await api.getWallet(store.user.id);
      setWallet(res.data);
      setAmount("");
      alert("Deposit successful!");
    } catch (error) {
      console.error("Error depositing:", error);
    }
  };

  const handleWithdraw = async () => {
    if (!store.user?.id || !amount) return;
    try {
      await api.withdraw(store.user.id, parseFloat(amount));
      const res = await api.getWallet(store.user.id);
      setWallet(res.data);
      setAmount("");
      alert("Withdrawal successful!");
    } catch (error) {
      console.error("Error withdrawing:", error);
      alert("Withdrawal failed - insufficient funds");
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Wallet</h1>

      <div className="grid md:grid-cols-4 gap-4">
        <StatCard
          title="Balance"
          value={`$${(wallet?.balance || 0).toFixed(2)}`}
          icon={Wallet}
          color="blue"
        />
        <StatCard
          title="Profit"
          value={`$${(wallet?.profit || 0).toFixed(2)}`}
          icon={TrendingUp}
          color="green"
        />
        <StatCard
          title="Rewards"
          value={`$${(wallet?.reward || 0).toFixed(2)}`}
          icon={Gift}
          color="purple"
        />
        <StatCard
          title="Total"
          value={`$${(wallet?.total || 0).toFixed(2)}`}
          icon={DollarSign}
          color="yellow"
        />
      </div>

      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4">Deposit / Withdraw</h2>
        <div className="flex flex-col sm:flex-row gap-4">
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount"
            className="flex-1 bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
            data-testid="wallet-amount-input"
          />
          <button
            onClick={handleDeposit}
            className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
            data-testid="deposit-btn"
          >
            Deposit
          </button>
          <button
            onClick={handleWithdraw}
            className="px-6 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
            data-testid="withdraw-btn"
          >
            Withdraw
          </button>
        </div>
      </div>
    </div>
  );
};

const SettingsPage = ({ store }) => {
  const [mt5Status, setMt5Status] = useState(null);
  const [newUser, setNewUser] = useState({ username: "", email: "", referredBy: "" });
  const [users, setUsers] = useState([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [mt5Res, usersRes] = await Promise.all([
          api.getMt5Status(),
          api.getUsers(),
        ]);
        setMt5Status(mt5Res.data);
        setUsers(usersRes.data.users);
      } catch (error) {
        console.error("Error loading settings:", error);
      }
    };
    loadData();
  }, []);

  const createUser = async () => {
    if (!newUser.username || !newUser.email) {
      alert("Please enter username and email");
      return;
    }
    try {
      const res = await api.createUser(
        newUser.username,
        newUser.email,
        newUser.referredBy || undefined
      );
      store.updateState({ user: res.data });
      setNewUser({ username: "", email: "", referredBy: "" });
      const usersRes = await api.getUsers();
      setUsers(usersRes.data.users);
      alert("User created successfully!");
    } catch (error) {
      console.error("Error creating user:", error);
      alert("Failed to create user - email may already exist");
    }
  };

  const selectUser = (user) => {
    store.updateState({ user });
    alert(`Switched to user: ${user.username}`);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Settings</h1>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">MT5 Status</h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Mode</span>
              <span
                className={`px-2 py-1 rounded text-xs font-medium ${
                  mt5Status?.mode === "live"
                    ? "bg-green-500/20 text-green-400"
                    : "bg-yellow-500/20 text-yellow-400"
                }`}
              >
                {mt5Status?.mode?.toUpperCase()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Connected</span>
              <span
                className={`${
                  mt5Status?.connected ? "text-green-400" : "text-red-400"
                }`}
              >
                {mt5Status?.connected ? "Yes" : "No"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Open Positions</span>
              <span className="text-white">{mt5Status?.positions?.length || 0}</span>
            </div>
          </div>
          
          {/* MT5 Configuration Display */}
          {mt5Status?.config && (
            <div className="mt-4 space-y-2">
              <h3 className="text-sm font-medium text-slate-300">MT5 Configuration</h3>
              <div className="p-3 bg-slate-700/50 rounded-lg space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Server</span>
                  <span className="text-white font-mono">{mt5Status.config.server || "Not Set"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Company</span>
                  <span className="text-white">{mt5Status.config.company || "Not Set"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Login</span>
                  <span className="text-white font-mono">{mt5Status.config.login || "Not Set"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Password</span>
                  <span className={mt5Status.config.password_set ? "text-green-400" : "text-red-400"}>
                    {mt5Status.config.password_set ? "✓ Set" : "✗ Not Set"}
                  </span>
                </div>
              </div>
            </div>
          )}
          
          <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
            <p className="text-blue-400 text-sm">
              <strong>Note:</strong> Live MT5 trading requires a Windows environment. Currently running in mock mode for demo purposes.
            </p>
          </div>
        </div>

        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Create User</h2>
          <div className="space-y-3">
            <input
              type="text"
              value={newUser.username}
              onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
              placeholder="Username"
              className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              data-testid="new-user-username"
            />
            <input
              type="email"
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              placeholder="Email"
              className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              data-testid="new-user-email"
            />
            <input
              type="text"
              value={newUser.referredBy}
              onChange={(e) => setNewUser({ ...newUser, referredBy: e.target.value })}
              placeholder="Referral Code (optional)"
              className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              data-testid="new-user-referral"
            />
            <button
              onClick={createUser}
              className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
              data-testid="create-user-btn"
            >
              Create User
            </button>
          </div>
        </div>
      </div>

      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4">Users</h2>
        {users.length === 0 ? (
          <p className="text-slate-400">No users yet. Create one above.</p>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {users.map((user) => (
              <div
                key={user.id}
                className={`p-4 rounded-lg border cursor-pointer transition-all ${
                  store.user?.id === user.id
                    ? "bg-blue-500/20 border-blue-500"
                    : "bg-slate-700/50 border-slate-600 hover:border-slate-500"
                }`}
                onClick={() => selectUser(user)}
                data-testid={`user-card-${user.id}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center">
                    <span className="text-white font-medium">
                      {user.username?.[0]?.toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <p className="text-white font-medium">{user.username}</p>
                    <p className="text-slate-400 text-sm">{user.email}</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-slate-400">Balance</span>
                  <span className="text-green-400">${user.balance?.toFixed(2)}</span>
                </div>
                {user.is_master && (
                  <span className="mt-2 inline-block px-2 py-0.5 bg-purple-500/20 text-purple-400 text-xs rounded">
                    Master Trader
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4">API Configuration</h2>
        <div className="space-y-3 text-sm">
          <div className="p-3 bg-slate-700/50 rounded-lg">
            <p className="text-slate-300 font-medium">Data Source API Keys</p>
            <p className="text-slate-400 mt-1">
              Add your API keys in <code className="text-blue-400">backend/.env</code>:
            </p>
            <ul className="text-slate-400 mt-2 space-y-1">
              <li>• TWELVE_DATA_API_KEY</li>
              <li>• ALPHA_VANTAGE_API_KEY</li>
            </ul>
          </div>
          <div className="p-3 bg-slate-700/50 rounded-lg">
            <p className="text-slate-300 font-medium">MT5 Credentials</p>
            <p className="text-slate-400 mt-1">
              Add your MT5 credentials in <code className="text-blue-400">backend/.env</code>:
            </p>
            <ul className="text-slate-400 mt-2 space-y-1">
              <li>• MT5_SERVER</li>
              <li>• MT5_LOGIN</li>
              <li>• MT5_PASSWORD</li>
              <li>• MT5_MODE=live (to enable live trading)</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

// User Settings Page - For regular users to manage their account
const UserSettingsPage = ({ store }) => {
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [walletForm, setWalletForm] = useState({
    walletAddress: store.user?.withdrawal_wallet || "",
    network: store.user?.withdrawal_network || "TRC20"
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  const handleChangePassword = async () => {
    if (!passwordForm.oldPassword || !passwordForm.newPassword) {
      setMessage({ type: "error", text: "Please fill in all password fields" });
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setMessage({ type: "error", text: "New passwords do not match" });
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      setMessage({ type: "error", text: "Password must be at least 6 characters" });
      return;
    }

    setLoading(true);
    try {
      await api.changePassword(passwordForm.oldPassword, passwordForm.newPassword);
      setMessage({ type: "success", text: "Password changed successfully!" });
      setPasswordForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
    } catch (error) {
      setMessage({ type: "error", text: error.response?.data?.detail || "Failed to change password" });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateWallet = async () => {
    if (!walletForm.walletAddress) {
      setMessage({ type: "error", text: "Please enter a wallet address" });
      return;
    }

    setLoading(true);
    try {
      await api.updateWithdrawalWallet(walletForm.walletAddress, walletForm.network);
      setMessage({ type: "success", text: "Withdrawal wallet updated successfully!" });
      // Update local user state
      store.updateState({
        user: {
          ...store.user,
          withdrawal_wallet: walletForm.walletAddress,
          withdrawal_network: walletForm.network
        }
      });
    } catch (error) {
      setMessage({ type: "error", text: error.response?.data?.detail || "Failed to update wallet" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl">
          <Settings className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Account Settings</h1>
          <p className="text-slate-400">Manage your profile and security</p>
        </div>
      </div>

      {/* Status Message */}
      {message.text && (
        <div className={`p-4 rounded-xl border ${
          message.type === "success" 
            ? "bg-green-500/10 border-green-500/30 text-green-400" 
            : "bg-red-500/10 border-red-500/30 text-red-400"
        }`}>
          <div className="flex items-center gap-2">
            {message.type === "success" ? (
              <CheckCircle className="w-5 h-5" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )}
            <span>{message.text}</span>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Profile Information */}
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-400" />
            Profile Information
          </h2>
          <div className="space-y-4">
            <div className="flex items-center gap-4 p-4 bg-slate-700/50 rounded-lg">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                <span className="text-2xl font-bold text-white">
                  {store.user?.username?.[0]?.toUpperCase() || "U"}
                </span>
              </div>
              <div>
                <p className="text-lg font-medium text-white">{store.user?.username || "User"}</p>
                <p className="text-slate-400">{store.user?.email || "No email"}</p>
              </div>
            </div>
            
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-slate-700/30 rounded-lg">
                <span className="text-slate-400">User ID</span>
                <span className="text-white font-mono text-sm">{store.user?.id?.slice(0, 8) || "N/A"}...</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-700/30 rounded-lg">
                <span className="text-slate-400">Referral Code</span>
                <div className="flex items-center gap-2">
                  <span className="text-blue-400 font-mono">{store.user?.referral_code || "N/A"}</span>
                  {store.user?.referral_code && (
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(store.user.referral_code);
                        setMessage({ type: "success", text: "Referral code copied!" });
                      }}
                      className="p-1 hover:bg-slate-600 rounded"
                    >
                      <Copy className="w-4 h-4 text-slate-400" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-700/30 rounded-lg">
                <span className="text-slate-400">Account Status</span>
                <span className={`px-2 py-1 rounded text-xs font-medium ${
                  store.user?.active !== false 
                    ? "bg-green-500/20 text-green-400" 
                    : "bg-red-500/20 text-red-400"
                }`}>
                  {store.user?.active !== false ? "Active" : "Frozen"}
                </span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-700/30 rounded-lg">
                <span className="text-slate-400">Member Since</span>
                <span className="text-white">
                  {store.user?.created_at 
                    ? new Date(store.user.created_at).toLocaleDateString() 
                    : "N/A"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Change Password */}
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <Lock className="w-5 h-5 text-yellow-400" />
            Change Password
          </h2>
          <div className="space-y-4">
            <div>
              <label className="block text-slate-400 text-sm mb-2">Current Password</label>
              <input
                type="password"
                value={passwordForm.oldPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, oldPassword: e.target.value })}
                placeholder="Enter current password"
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2.5 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-2">New Password</label>
              <input
                type="password"
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                placeholder="Enter new password"
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2.5 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-2">Confirm New Password</label>
              <input
                type="password"
                value={passwordForm.confirmPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                placeholder="Confirm new password"
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2.5 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <button
              onClick={handleChangePassword}
              disabled={loading}
              className="w-full px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              Update Password
            </button>
          </div>
        </div>

        {/* Default Withdrawal Wallet */}
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <Wallet className="w-5 h-5 text-green-400" />
            Default Withdrawal Wallet
          </h2>
          <p className="text-slate-400 text-sm mb-4">
            Set your default wallet address for faster withdrawals.
          </p>
          <div className="space-y-4">
            <div>
              <label className="block text-slate-400 text-sm mb-2">Wallet Address</label>
              <input
                type="text"
                value={walletForm.walletAddress}
                onChange={(e) => setWalletForm({ ...walletForm, walletAddress: e.target.value })}
                placeholder="Enter your wallet address"
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2.5 focus:border-blue-500 focus:outline-none font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-2">Network</label>
              <select
                value={walletForm.network}
                onChange={(e) => setWalletForm({ ...walletForm, network: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2.5 focus:border-blue-500 focus:outline-none"
              >
                <option value="TRC20">TRC20 (USDT)</option>
                <option value="ERC20">ERC20 (USDT/ETH)</option>
                <option value="BTC">Bitcoin</option>
              </select>
            </div>
            <button
              onClick={handleUpdateWallet}
              disabled={loading}
              className="w-full px-4 py-2.5 bg-green-600 hover:bg-green-700 disabled:bg-slate-600 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Wallet className="w-4 h-4" />
              )}
              Save Wallet
            </button>
          </div>
        </div>

        {/* Account Statistics */}
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-purple-400" />
            Account Overview
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-gradient-to-br from-blue-500/10 to-blue-600/5 border border-blue-500/20 rounded-xl">
              <p className="text-slate-400 text-sm">Balance</p>
              <p className="text-xl font-bold text-blue-400">${(store.user?.balance || 0).toFixed(2)}</p>
            </div>
            <div className="p-4 bg-gradient-to-br from-green-500/10 to-green-600/5 border border-green-500/20 rounded-xl">
              <p className="text-slate-400 text-sm">Profit</p>
              <p className="text-xl font-bold text-green-400">${(store.user?.profit || 0).toFixed(2)}</p>
            </div>
            <div className="p-4 bg-gradient-to-br from-yellow-500/10 to-yellow-600/5 border border-yellow-500/20 rounded-xl">
              <p className="text-slate-400 text-sm">Rewards</p>
              <p className="text-xl font-bold text-yellow-400">${(store.user?.reward || 0).toFixed(2)}</p>
            </div>
            <div className="p-4 bg-gradient-to-br from-purple-500/10 to-purple-600/5 border border-purple-500/20 rounded-xl">
              <p className="text-slate-400 text-sm">Referrals</p>
              <p className="text-xl font-bold text-purple-400">{store.user?.referral_count || 0}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Subscription Page - User subscription management
const SubscriptionPage = ({ store }) => {
  const [tiers, setTiers] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState(false);
  const [selectedTier, setSelectedTier] = useState(null);
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [txHash, setTxHash] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tiersRes, subRes] = await Promise.all([
        api.getSubscriptionTiers(),
        api.getMySubscription()
      ]);
      setTiers(tiersRes.data.tiers || []);
      setSubscription(subRes.data);
    } catch (error) {
      console.error("Error loading subscription data:", error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubscribe = async () => {
    if (!selectedTier) return;
    
    setSubscribing(true);
    try {
      const res = await api.subscribe(selectedTier, billingCycle, txHash || undefined);
      setMessage({ type: "success", text: res.data.message });
      setShowPaymentModal(false);
      setSelectedTier(null);
      setTxHash("");
      loadData();
    } catch (error) {
      setMessage({ type: "error", text: error.response?.data?.detail || "Subscription failed" });
    }
    setSubscribing(false);
  };

  const tierColors = {
    free: "slate",
    basic: "blue",
    pro: "purple",
    vip: "yellow"
  };

  const currentTier = subscription?.tier || "free";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl">
          <Crown className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Subscription Plans</h1>
          <p className="text-slate-400">Choose a plan to access the trading bot</p>
        </div>
      </div>

      {/* Current Subscription Banner */}
      {subscription?.subscription && (
        <div className={`bg-${tierColors[currentTier]}-500/10 border border-${tierColors[currentTier]}-500/30 rounded-xl p-4`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Crown className={`w-6 h-6 text-${tierColors[currentTier]}-400`} />
              <div>
                <p className={`text-${tierColors[currentTier]}-400 font-medium`}>
                  Current Plan: {subscription?.tier_info?.name || "Free"}
                </p>
                <p className="text-slate-400 text-sm">
                  {subscription?.subscription?.expires_at 
                    ? `Expires: ${new Date(subscription.subscription.expires_at).toLocaleDateString()}`
                    : "No expiration"}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className={`font-medium ${subscription?.has_bot_access ? "text-green-400" : "text-red-400"}`}>
                {subscription?.has_bot_access ? "✓ Bot Access Active" : "✗ No Bot Access"}
              </p>
              <p className="text-slate-400 text-sm">
                Trades today: {subscription?.trades_today || 0} / {subscription?.max_trades_per_day === -1 ? "∞" : subscription?.max_trades_per_day || 0}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Status Message */}
      {message.text && (
        <div className={`p-4 rounded-xl border ${
          message.type === "success" 
            ? "bg-green-500/10 border-green-500/30 text-green-400" 
            : "bg-red-500/10 border-red-500/30 text-red-400"
        }`}>
          <div className="flex items-center gap-2">
            {message.type === "success" ? <CheckCircle className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
            <span>{message.text}</span>
          </div>
        </div>
      )}

      {/* Billing Toggle */}
      <div className="flex justify-center">
        <div className="bg-slate-800 rounded-lg p-1 flex">
          <button
            onClick={() => setBillingCycle("monthly")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              billingCycle === "monthly" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Monthly
          </button>
          <button
            onClick={() => setBillingCycle("yearly")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              billingCycle === "yearly" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Yearly (Save 20%)
          </button>
        </div>
      </div>

      {/* Subscription Tiers */}
      {loading ? (
        <div className="flex justify-center py-12">
          <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {tiers.map((tier) => {
            const isCurrentTier = currentTier === tier.id;
            const price = billingCycle === "yearly" ? tier.price_yearly : tier.price_monthly;
            const color = tierColors[tier.id] || "blue";
            
            return (
              <div 
                key={tier.id}
                className={`bg-slate-800 rounded-xl p-6 border-2 transition-all ${
                  isCurrentTier 
                    ? `border-${color}-500 ring-2 ring-${color}-500/20` 
                    : "border-slate-700 hover:border-slate-600"
                }`}
              >
                {/* Tier Header */}
                <div className="text-center mb-4">
                  {tier.id === "vip" && (
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-yellow-500/20 text-yellow-400 text-xs rounded-full mb-2">
                      <Star className="w-3 h-3" />
                      Most Popular
                    </div>
                  )}
                  <h3 className={`text-xl font-bold text-${color}-400`}>{tier.name}</h3>
                  <div className="mt-2">
                    <span className="text-3xl font-bold text-white">${price}</span>
                    <span className="text-slate-400">/{billingCycle === "yearly" ? "year" : "mo"}</span>
                  </div>
                </div>

                {/* Features */}
                <ul className="space-y-3 mb-6">
                  {tier.features?.map((feature, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <Check className={`w-4 h-4 text-${color}-400 flex-shrink-0 mt-0.5`} />
                      <span className="text-slate-300">{feature}</span>
                    </li>
                  ))}
                  <li className="flex items-start gap-2 text-sm">
                    {tier.bot_access ? (
                      <>
                        <Check className="w-4 h-4 text-green-400 flex-shrink-0 mt-0.5" />
                        <span className="text-green-400">Bot Access</span>
                      </>
                    ) : (
                      <>
                        <X className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                        <span className="text-red-400">No Bot Access</span>
                      </>
                    )}
                  </li>
                  <li className="flex items-start gap-2 text-sm">
                    <span className="text-slate-400">Trades/day:</span>
                    <span className="text-white font-medium">
                      {tier.max_trades_per_day === -1 ? "Unlimited" : tier.max_trades_per_day}
                    </span>
                  </li>
                </ul>

                {/* Action Button */}
                {tier.id === "free" ? (
                  <button
                    disabled
                    className="w-full py-3 bg-slate-700 text-slate-400 rounded-lg cursor-not-allowed"
                  >
                    {isCurrentTier ? "Current Plan" : "Default Plan"}
                  </button>
                ) : isCurrentTier ? (
                  <button
                    disabled
                    className={`w-full py-3 bg-${color}-600/20 text-${color}-400 rounded-lg cursor-not-allowed`}
                  >
                    Current Plan
                  </button>
                ) : (
                  <button
                    onClick={() => { setSelectedTier(tier.id); setShowPaymentModal(true); }}
                    className={`w-full py-3 bg-${color}-600 hover:bg-${color}-700 text-white rounded-lg font-medium transition-colors`}
                  >
                    {currentTier !== "free" && tiers.findIndex(t => t.id === tier.id) < tiers.findIndex(t => t.id === currentTier) 
                      ? "Downgrade" 
                      : "Upgrade"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Payment Modal */}
      {showPaymentModal && selectedTier && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-xl p-6 w-full max-w-md border border-slate-700">
            <h2 className="text-xl font-bold text-white mb-4">
              Subscribe to {selectedTier.charAt(0).toUpperCase() + selectedTier.slice(1)}
            </h2>
            
            <div className="space-y-4">
              <div className="bg-slate-700/50 rounded-lg p-4">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-slate-400">Plan:</span>
                  <span className="text-white">{selectedTier.charAt(0).toUpperCase() + selectedTier.slice(1)}</span>
                </div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-slate-400">Billing:</span>
                  <span className="text-white">{billingCycle === "yearly" ? "Yearly" : "Monthly"}</span>
                </div>
                <div className="flex justify-between text-lg font-bold border-t border-slate-600 pt-2 mt-2">
                  <span className="text-slate-400">Total:</span>
                  <span className="text-green-400">
                    ${tiers.find(t => t.id === selectedTier)?.[billingCycle === "yearly" ? "price_yearly" : "price_monthly"]} USDT
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 text-sm mb-2">Payment Address (USDT TRC20)</label>
                <div className="bg-slate-700 rounded-lg p-3 font-mono text-sm text-white break-all">
                  TXYZabc123...dealpha
                </div>
                <p className="text-xs text-slate-500 mt-1">Send exact amount to this address</p>
              </div>

              <div>
                <label className="block text-slate-400 text-sm mb-2">Transaction Hash (Optional)</label>
                <input
                  type="text"
                  value={txHash}
                  onChange={(e) => setTxHash(e.target.value)}
                  placeholder="Enter transaction hash after payment"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2.5 focus:border-blue-500 focus:outline-none"
                />
                <p className="text-xs text-slate-500 mt-1">Leave empty for manual verification by admin</p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => { setShowPaymentModal(false); setSelectedTier(null); setTxHash(""); }}
                  className="flex-1 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubscribe}
                  disabled={subscribing}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg flex items-center justify-center gap-2"
                >
                  {subscribing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                  {subscribing ? "Processing..." : "Subscribe"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Commission Info */}
      <div className="bg-slate-800/50 rounded-xl p-6 border border-slate-700">
        <h3 className="text-lg font-medium text-white mb-3 flex items-center gap-2">
          <Gift className="w-5 h-5 text-green-400" />
          Referral Commissions
        </h3>
        <div className="grid md:grid-cols-2 gap-4 text-sm">
          <div className="bg-slate-700/50 rounded-lg p-4">
            <p className="text-green-400 font-medium mb-1">Subscription Referrals</p>
            <p className="text-slate-300">Earn <span className="text-white font-bold">10%</span> commission when your referrals subscribe</p>
            <p className="text-slate-500 text-xs mt-1">Distributed across 10 levels</p>
          </div>
          <div className="bg-slate-700/50 rounded-lg p-4">
            <p className="text-blue-400 font-medium mb-1">Pool Investment Referrals</p>
            <p className="text-slate-300">Earn <span className="text-white font-bold">2%</span> commission on pool investments</p>
            <p className="text-slate-500 text-xs mt-1">Distributed across 10 levels</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Forex Trading Page
const ForexTradingPage = ({ store }) => {
  const [pairs, setPairs] = useState([]);
  const [selectedBroker, setSelectedBroker] = useState("fxopen");
  const [selectedPair, setSelectedPair] = useState("EURUSD");
  const [direction, setDirection] = useState("BUY");
  const [volume, setVolume] = useState("0.01");
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfit, setTakeProfit] = useState("");
  const [loading, setLoading] = useState(false);
  const [positions, setPositions] = useState([]);
  const [trades, setTrades] = useState([]);
  const [account, setAccount] = useState(null);
  const [credentials, setCredentials] = useState([]);
  const [showCredentialsModal, setShowCredentialsModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [botAccess, setBotAccess] = useState(null);
  const [activeTab, setActiveTab] = useState("signals");
  
  // Auto-trading state
  const [autoTraderStatus, setAutoTraderStatus] = useState(null);
  const [autoTradeEnabled, setAutoTradeEnabled] = useState(false);
  const [signals, setSignals] = useState([]);
  const [autoSettings, setAutoSettings] = useState({
    risk_per_trade: 1.0,
    max_positions: 3,
    max_daily_loss: 3.0,
    min_rr_ratio: 2.0,
    breakeven_rr: 1.0,
    trailing_activation: 1.5,
    ai_threshold: 70,
    session_filter: true
  });
  
  // Broker connection state
  const [brokerConnection, setBrokerConnection] = useState(null);
  const [brokerPairs, setBrokerPairs] = useState([]);
  const [connectionLoading, setConnectionLoading] = useState(false);

  // Credential form
  const [credForm, setCredForm] = useState({
    broker: "fxopen",
    accountId: "",
    apiKey: "",
    apiSecret: "",
    server: "",
    testnet: true
  });

  const loadData = useCallback(async () => {
    try {
      const [pairsRes, accessRes, credsRes] = await Promise.all([
        api.getForexPairs(),
        api.checkBotAccess(),
        api.getBrokerCredentials()
      ]);
      setPairs(pairsRes.data.pairs || []);
      setBotAccess(accessRes.data);
      setCredentials(credsRes.data.credentials || []);
    } catch (error) {
      console.error("Error loading forex data:", error);
    }
  }, []);

  const loadAutoStatus = useCallback(async () => {
    try {
      const [statusRes, signalsRes] = await Promise.all([
        api.getForexAutoTraderStatus(selectedBroker),
        api.getForexSignals(selectedBroker)
      ]);
      setAutoTraderStatus(statusRes.data);
      setAutoTradeEnabled(statusRes.data.active);
      setSignals(signalsRes.data.signals || []);
      if (statusRes.data.settings) {
        setAutoSettings(prev => ({ ...prev, ...statusRes.data.settings }));
      }
    } catch (error) {
      console.error("Error loading auto-trader status:", error);
    }
  }, [selectedBroker]);

  const loadPositions = useCallback(async () => {
    if (!store.user?.id) return;
    try {
      const [posRes, tradesRes, accRes] = await Promise.all([
        api.getForexPositions(store.user.id, selectedBroker),
        api.getForexTrades(store.user.id),
        api.getForexAccount(store.user.id, selectedBroker)
      ]);
      setPositions(posRes.data.positions || []);
      setTrades(tradesRes.data.trades || []);
      setAccount(accRes.data.account);
    } catch (error) {
      console.error("Error loading positions:", error);
    }
  }, [store.user?.id, selectedBroker]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => { loadAutoStatus(); }, [loadAutoStatus]);
  useEffect(() => { if (store.user?.id) loadPositions(); }, [loadPositions, store.user?.id]);
  
  // Refresh auto-trader status periodically
  useEffect(() => {
    if (autoTradeEnabled) {
      const interval = setInterval(loadAutoStatus, 15000);
      return () => clearInterval(interval);
    }
  }, [autoTradeEnabled, loadAutoStatus]);

  const saveCredentials = async () => {
    setLoading(true);
    try {
      await api.saveBrokerCredentials(credForm.broker, credForm.apiKey, credForm.apiSecret, credForm.accountId || undefined, credForm.server || undefined, credForm.testnet);
      alert("Credentials saved successfully!");
      setShowCredentialsModal(false);
      setCredForm({ broker: "fxopen", accountId: "", apiKey: "", apiSecret: "", server: "", testnet: true });
      loadData();
      // Auto-test connection after saving
      testBrokerConnection();
    } catch (error) {
      alert("Error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  // Test broker connection
  const testBrokerConnection = async () => {
    setConnectionLoading(true);
    setBrokerConnection(null);
    try {
      const res = await api.testBrokerConnection(selectedBroker);
      setBrokerConnection(res.data);
      if (res.data.success) {
        // Fetch pairs from broker if connection successful
        fetchBrokerPairs();
      }
    } catch (error) {
      setBrokerConnection({
        success: false,
        error: error.response?.data?.detail || error.message
      });
    }
    setConnectionLoading(false);
  };

  // Fetch trading pairs from broker
  const fetchBrokerPairs = async () => {
    try {
      const res = await api.getBrokerPairs(selectedBroker);
      setBrokerPairs(res.data.pairs || []);
      // Update pairs dropdown with broker pairs
      if (res.data.pairs?.length > 0) {
        const symbols = res.data.pairs.map(p => typeof p === 'string' ? p : p.symbol);
        setPairs(symbols);
      }
    } catch (error) {
      console.error("Error fetching broker pairs:", error);
    }
  };

  // Test connection when broker changes
  useEffect(() => {
    if (credentials.some(c => c.broker === selectedBroker)) {
      testBrokerConnection();
    } else {
      setBrokerConnection(null);
      setBrokerPairs([]);
    }
  }, [selectedBroker, credentials]);

  const executeTrade = async () => {
    if (!botAccess?.has_access) {
      alert("Bot access required. Please subscribe to a plan.");
      return;
    }
    
    const hasCreds = credentials.some(c => c.broker === selectedBroker);
    if (!hasCreds) {
      alert(`Please configure your ${selectedBroker.toUpperCase()} API credentials first.`);
      setShowCredentialsModal(true);
      return;
    }

    setLoading(true);
    try {
      await api.executeForexTrade(
        store.user.id,
        selectedPair,
        direction,
        parseFloat(volume),
        selectedBroker,
        "market",
        stopLoss ? parseFloat(stopLoss) : undefined,
        takeProfit ? parseFloat(takeProfit) : undefined
      );
      alert("Trade executed successfully!");
      loadPositions();
    } catch (error) {
      alert("Trade error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  // Auto-trading functions
  const toggleAutoTrader = async () => {
    setLoading(true);
    try {
      if (autoTradeEnabled) {
        await api.stopForexAutoTrader(selectedBroker);
        setAutoTradeEnabled(false);
        alert("Forex auto-trader stopped");
      } else {
        await api.startForexAutoTrader(selectedBroker, autoSettings);
        setAutoTradeEnabled(true);
        alert("Forex auto-trader started! Will scan markets and execute trades.");
      }
      loadAutoStatus();
    } catch (error) {
      alert("Error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  const scanMarkets = async () => {
    setLoading(true);
    try {
      const res = await api.scanForexMarkets(selectedBroker);
      setSignals(res.data.signals || []);
      alert(`Scan complete! Found ${res.data.valid_signals} valid signals out of ${res.data.total} pairs.`);
    } catch (error) {
      alert("Error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  const executeSignal = async (signalId) => {
    setLoading(true);
    try {
      const res = await api.executeForexSignal(signalId, selectedBroker);
      if (res.data.success) {
        alert(`Trade executed: ${res.data.message}`);
        loadPositions();
        loadAutoStatus();
      } else {
        alert(`Trade blocked: ${res.data.reason}`);
      }
    } catch (error) {
      alert("Error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  const executeAllSignals = async () => {
    if (!window.confirm("Execute all valid signals? This will open multiple trades based on money management.")) return;
    setLoading(true);
    try {
      const res = await api.executeAllForexSignals(selectedBroker);
      alert(`Executed ${res.data.executed} trades, ${res.data.failed} failed.`);
      loadPositions();
      loadAutoStatus();
    } catch (error) {
      alert("Error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  const managePositions = async () => {
    setLoading(true);
    try {
      const res = await api.manageForexPositions(selectedBroker);
      if (res.data.actions?.length > 0) {
        alert(`Position management: ${res.data.actions.map(a => `${a.type} on ${a.symbol}`).join(", ")}`);
      } else {
        alert("No position adjustments needed.");
      }
    } catch (error) {
      alert("Error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  const saveAutoSettings = async () => {
    setLoading(true);
    try {
      await api.updateForexAutoSettings(selectedBroker, autoSettings);
      setShowSettingsModal(false);
      alert("Settings saved!");
    } catch (error) {
      alert("Error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  const hasCredentials = credentials.some(c => c.broker === selectedBroker);
  const validSignals = signals.filter(s => s.valid);

  return (
    <div className="space-y-6">
      {/* Header with Auto-Trade Controls */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Globe className="w-6 h-6 text-green-400" />
            Forex Auto-Trading
          </h1>
          <p className="text-slate-400 text-sm">SMC Engine with Break-Even & Trailing Stop | FXOpen / IC Markets</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedBroker}
            onChange={(e) => setSelectedBroker(e.target.value)}
            className="bg-slate-700 text-white px-3 py-2 rounded-lg text-sm"
          >
            <option value="fxopen">FXOpen</option>
            <option value="icmarkets">IC Markets</option>
          </select>
          <button
            onClick={toggleAutoTrader}
            disabled={loading || !hasCredentials}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 ${
              autoTradeEnabled 
                ? "bg-green-600 hover:bg-green-700 text-white animate-pulse" 
                : "bg-slate-700 hover:bg-slate-600 text-slate-300"
            }`}
          >
            {autoTradeEnabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {autoTradeEnabled ? "Auto ON" : "Auto OFF"}
          </button>
          <button
            onClick={() => setShowSettingsModal(true)}
            className="p-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg"
            title="Money Management Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowCredentialsModal(true)}
            className={`px-3 py-2 text-sm rounded-lg ${
              hasCredentials 
                ? "bg-green-600 hover:bg-green-700 text-white" 
                : "bg-blue-600 hover:bg-blue-700 text-white"
            }`}
          >
            {hasCredentials ? "Update Keys" : "Add API Keys"}
          </button>
        </div>
      </div>

      {/* Auto-Trader Status Banner */}
      {autoTradeEnabled && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse" />
              <div>
                <p className="text-green-400 font-medium">Forex Auto-Trader Active</p>
                <p className="text-slate-400 text-xs">
                  Risk: {autoSettings.risk_per_trade}% | Max Positions: {autoSettings.max_positions} | 
                  Break-Even: {autoSettings.breakeven_rr}R | Trailing: {autoSettings.trailing_activation}R
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-white font-medium">{autoTraderStatus?.trades_executed || 0} trades</p>
                <p className="text-slate-400 text-xs">
                  {autoTraderStatus?.last_scan ? new Date(autoTraderStatus.last_scan).toLocaleTimeString() : "—"}
                </p>
              </div>
              <button onClick={managePositions} className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg">
                Manage
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bot Access Warning */}
      {botAccess && !botAccess.has_access && (
        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 text-yellow-400" />
            <div>
              <p className="text-yellow-400 font-medium">Subscription Required</p>
              <p className="text-slate-400 text-sm">{botAccess.reason || "Please subscribe to access the trading bot."}</p>
            </div>
          </div>
        </div>
      )}

      {/* Broker Connection Status */}
      {hasCredentials && (
        <div className={`rounded-xl p-4 border ${
          brokerConnection?.success ? 'bg-green-500/10 border-green-500/30' : 
          brokerConnection?.error ? 'bg-red-500/10 border-red-500/30' : 
          'bg-slate-800 border-slate-700'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full ${
                connectionLoading ? 'bg-yellow-500 animate-pulse' :
                brokerConnection?.success ? 'bg-green-500' : 
                brokerConnection?.error ? 'bg-red-500' : 'bg-slate-500'
              }`} />
              <div>
                <span className="text-white font-medium">{selectedBroker.toUpperCase()} Connection</span>
                {brokerConnection?.success && (
                  <p className="text-green-400 text-xs">
                    Connected • {brokerConnection.available_symbols || 0} pairs available
                    {brokerConnection.testnet && ' • Demo Mode'}
                  </p>
                )}
                {brokerConnection?.error && (
                  <p className="text-red-400 text-xs">{brokerConnection.error}</p>
                )}
                {!brokerConnection && !connectionLoading && (
                  <p className="text-slate-400 text-xs">Click to test connection</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {brokerConnection?.success && brokerConnection.balance && (
                <div className="text-right mr-4">
                  <p className="text-white font-bold">${brokerConnection.balance?.toFixed(2)}</p>
                  <p className="text-slate-400 text-xs">Balance</p>
                </div>
              )}
              <button
                onClick={testBrokerConnection}
                disabled={connectionLoading}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white text-sm rounded-lg flex items-center gap-2"
                data-testid="test-broker-connection-btn"
              >
                <RefreshCw className={`w-4 h-4 ${connectionLoading ? 'animate-spin' : ''}`} />
                {connectionLoading ? 'Testing...' : 'Test'}
              </button>
            </div>
          </div>
          {brokerConnection?.symbols_sample?.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-700/50">
              <p className="text-slate-400 text-xs mb-2">Sample pairs from broker:</p>
              <div className="flex flex-wrap gap-1">
                {brokerConnection.symbols_sample.map((symbol, idx) => (
                  <span key={idx} className="px-2 py-0.5 bg-slate-700 text-slate-300 text-xs rounded">{symbol}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Account Info */}
      {account && (
        <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full ${account.error ? "bg-red-500" : "bg-green-500"}`} />
              <span className="text-white font-medium">{selectedBroker.toUpperCase()} Account</span>
            </div>
            <div className="text-right">
              <p className="text-white font-bold">${account.balance?.toFixed(2) || "—"}</p>
              <p className="text-slate-400 text-xs">Balance</p>
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-700 pb-2">
        {["signals", "trade", "positions", "history"].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-t-lg capitalize transition-colors ${
              activeTab === tab ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            {tab === "signals" ? `SMC Signals (${validSignals.length})` : 
             tab === "positions" ? `Positions (${positions.length})` : 
             tab === "history" ? `History (${trades.length})` : tab}
          </button>
        ))}
      </div>

      {/* SMC Signals Tab */}
      {activeTab === "signals" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={scanMarkets}
                disabled={loading}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm flex items-center gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                Scan All Markets
              </button>
              <button
                onClick={executeAllSignals}
                disabled={loading || validSignals.length === 0}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-slate-600 text-white rounded-lg text-sm flex items-center gap-2"
              >
                <Zap className="w-4 h-4" />
                Execute All ({validSignals.length})
              </button>
            </div>
            <span className="text-slate-400 text-sm">
              {autoTraderStatus?.last_scan ? `Last scan: ${new Date(autoTraderStatus.last_scan).toLocaleTimeString()}` : ""}
            </span>
          </div>

          {/* Signals Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {signals.length === 0 ? (
              <div className="col-span-full text-center py-12">
                <Zap className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <p className="text-slate-400">No signals. Click "Scan All Markets" to analyze forex pairs with SMC.</p>
              </div>
            ) : (
              signals.slice(0, 18).map((signal, idx) => (
                <div 
                  key={signal.id || idx}
                  className={`bg-slate-800 rounded-xl p-4 border ${
                    signal.valid ? 'border-green-500/50' : 'border-slate-700'
                  }`}
                >
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <span className="text-white font-bold text-lg">{signal.symbol}</span>
                      {signal.valid && <span className="ml-2 px-2 py-0.5 bg-green-500/20 text-green-400 text-xs rounded">VALID</span>}
                      {signal.signal_strength && (
                        <span className={`ml-1 px-2 py-0.5 text-xs rounded ${
                          signal.signal_strength === "STRONG" ? "bg-green-500/20 text-green-400" :
                          signal.signal_strength === "MODERATE" ? "bg-yellow-500/20 text-yellow-400" :
                          "bg-slate-500/20 text-slate-400"
                        }`}>{signal.signal_strength}</span>
                      )}
                    </div>
                    <span className={`px-2 py-1 rounded text-sm font-medium ${
                      signal.direction === "BUY" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
                    }`}>
                      {signal.direction}
                    </span>
                  </div>
                  
                  {/* SMC Analysis */}
                  <div className="grid grid-cols-3 gap-2 text-xs mb-3">
                    <div>
                      <p className="text-slate-500">Structure</p>
                      <p className={`font-medium ${signal.structure?.includes("UP") ? "text-green-400" : signal.structure?.includes("DOWN") ? "text-red-400" : "text-yellow-400"}`}>
                        {signal.structure || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Liquidity</p>
                      <p className="text-purple-400 font-medium">{signal.liquidity || "—"}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">AI Score</p>
                      <p className={`font-bold ${signal.ai_score >= 70 ? "text-green-400" : signal.ai_score >= 50 ? "text-yellow-400" : "text-red-400"}`}>
                        {signal.ai_score}%
                      </p>
                    </div>
                  </div>

                  {/* Confirmations */}
                  <div className="flex flex-wrap gap-1 mb-3">
                    {signal.confirmation?.split("+").map((conf, i) => (
                      <span key={i} className="px-2 py-0.5 bg-blue-500/20 text-blue-400 text-xs rounded">{conf}</span>
                    ))}
                    {signal.crt && <span className="px-2 py-0.5 bg-orange-500/20 text-orange-400 text-xs rounded">CRT</span>}
                    {signal.tbs && <span className="px-2 py-0.5 bg-cyan-500/20 text-cyan-400 text-xs rounded">TBS</span>}
                    {signal.order_block && <span className="px-2 py-0.5 bg-purple-500/20 text-purple-400 text-xs rounded">OB</span>}
                    {signal.fvg && <span className="px-2 py-0.5 bg-pink-500/20 text-pink-400 text-xs rounded">FVG</span>}
                  </div>

                  {/* Entry/SL/TP */}
                  <div className="grid grid-cols-3 gap-2 text-xs mb-3 bg-slate-700/50 rounded-lg p-2">
                    <div>
                      <p className="text-slate-500">Entry</p>
                      <p className="text-white font-mono">{signal.entry?.toFixed(5)}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">SL</p>
                      <p className="text-red-400 font-mono">{signal.stop_loss?.toFixed(5)}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">TP</p>
                      <p className="text-green-400 font-mono">{signal.take_profit?.toFixed(5)}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-xs">R:R {signal.risk_reward || 0}:1</span>
                    <button
                      onClick={() => executeSignal(signal.id)}
                      disabled={loading || !signal.valid}
                      className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white text-sm rounded-lg"
                    >
                      Execute
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Trade Tab */}
      {activeTab === "trade" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h2 className="text-lg font-medium text-white mb-4">Manual Trade</h2>
            <div className="space-y-4">
              <div>
                <label className="text-slate-400 text-sm">Pair</label>
                <select
                  value={selectedPair}
                  onChange={(e) => setSelectedPair(e.target.value)}
                  className="w-full bg-slate-700 text-white px-3 py-2 rounded-lg mt-1"
                >
                  {pairs.map(pair => (
                    <option key={pair} value={pair}>{pair}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-slate-400 text-sm">Direction</label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    onClick={() => setDirection("BUY")}
                    className={`px-3 py-2 rounded-lg text-sm font-medium ${
                      direction === "BUY" ? "bg-green-600 text-white" : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    ↑ BUY
                  </button>
                  <button
                    onClick={() => setDirection("SELL")}
                    className={`px-3 py-2 rounded-lg text-sm font-medium ${
                      direction === "SELL" ? "bg-red-600 text-white" : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    ↓ SELL
                  </button>
                </div>
              </div>

              <div>
                <label className="text-slate-400 text-sm">Volume (Lots)</label>
                <input
                  type="number"
                  step="0.01"
                  value={volume}
                  onChange={(e) => setVolume(e.target.value)}
                  className="w-full bg-slate-700 text-white px-3 py-2 rounded-lg mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-slate-400 text-sm">Stop Loss</label>
                  <input
                    type="number"
                    step="0.00001"
                    value={stopLoss}
                    onChange={(e) => setStopLoss(e.target.value)}
                    placeholder="Optional"
                    className="w-full bg-slate-700 text-white px-3 py-2 rounded-lg mt-1"
                  />
                </div>
                <div>
                  <label className="text-slate-400 text-sm">Take Profit</label>
                  <input
                    type="number"
                    step="0.00001"
                    value={takeProfit}
                    onChange={(e) => setTakeProfit(e.target.value)}
                    placeholder="Optional"
                    className="w-full bg-slate-700 text-white px-3 py-2 rounded-lg mt-1"
                  />
                </div>
              </div>

              <button
                onClick={executeTrade}
                disabled={loading || !botAccess?.has_access}
                className={`w-full py-3 rounded-lg font-medium transition-colors ${
                  direction === "BUY" 
                    ? "bg-green-600 hover:bg-green-700" 
                    : "bg-red-600 hover:bg-red-700"
                } text-white disabled:opacity-50`}
              >
                {loading ? "Executing..." : `${direction} ${selectedPair}`}
              </button>
            </div>
          </div>

          {/* Broker Info & Available Pairs */}
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h2 className="text-lg font-medium text-white mb-4">Broker Information</h2>
            <div className="space-y-4">
              {/* Connection Status */}
              {brokerConnection?.success && (
                <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full" />
                    <span className="text-green-400 font-medium">Connected to {selectedBroker.toUpperCase()}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-slate-400">Balance</p>
                      <p className="text-white font-bold">${brokerConnection.balance?.toFixed(2) || '—'}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Equity</p>
                      <p className="text-white font-bold">${brokerConnection.equity?.toFixed(2) || '—'}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Free Margin</p>
                      <p className="text-white">${brokerConnection.margin_free?.toFixed(2) || '—'}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Mode</p>
                      <p className={brokerConnection.testnet ? 'text-yellow-400' : 'text-green-400'}>
                        {brokerConnection.testnet ? 'Demo' : 'Live'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Available Pairs from Broker */}
              {brokerPairs.length > 0 && (
                <div className="bg-slate-700/50 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-white font-medium">Available Pairs ({brokerPairs.length})</p>
                    <button
                      onClick={fetchBrokerPairs}
                      className="text-blue-400 hover:text-blue-300 text-xs flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> Refresh
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                    {brokerPairs.slice(0, 50).map((pair, idx) => {
                      const symbol = typeof pair === 'string' ? pair : pair.symbol;
                      return (
                        <button
                          key={idx}
                          onClick={() => setSelectedPair(symbol)}
                          className={`px-2 py-1 text-xs rounded transition-colors ${
                            selectedPair === symbol 
                              ? 'bg-blue-600 text-white' 
                              : 'bg-slate-600 text-slate-300 hover:bg-slate-500'
                          }`}
                        >
                          {symbol}
                        </button>
                      );
                    })}
                  </div>
                  {brokerPairs.length > 50 && (
                    <p className="text-slate-500 text-xs mt-2">+{brokerPairs.length - 50} more pairs</p>
                  )}
                </div>
              )}

              {/* Static Broker Info */}
              <div className="bg-slate-700/50 rounded-lg p-4">
                <p className="text-white font-medium">FXOpen</p>
                <p className="text-slate-400 text-sm">ECN/STP forex broker with tight spreads</p>
                <ul className="mt-2 space-y-1 text-xs text-slate-500">
                  <li>• Minimum deposit: $10</li>
                  <li>• Leverage: Up to 1:500</li>
                  <li>• Spreads from 0.0 pips</li>
                </ul>
              </div>
              <div className="bg-slate-700/50 rounded-lg p-4">
                <p className="text-white font-medium">IC Markets</p>
                <p className="text-slate-400 text-sm">True ECN broker with raw spreads</p>
                <ul className="mt-2 space-y-1 text-xs text-slate-500">
                  <li>• Minimum deposit: $200</li>
                  <li>• Leverage: Up to 1:500</li>
                  <li>• Commission: $3.50/lot</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Positions Tab */}
      {activeTab === "positions" && (
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Open Positions</h2>
          {positions.length === 0 ? (
            <p className="text-slate-400 text-center py-8">No open positions</p>
          ) : (
            <div className="space-y-2">
              {positions.map((pos, idx) => (
                <div key={pos.id || idx} className="bg-slate-700/50 p-4 rounded-lg flex justify-between items-center">
                  <div>
                    <p className="text-white font-medium">{pos.symbol}</p>
                    <p className={`text-sm ${pos.side === "buy" ? "text-green-400" : "text-red-400"}`}>
                      {pos.side?.toUpperCase()} • {pos.volume} lots
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`font-medium ${(pos.pnl || 0) >= 0 ? "text-green-400" : "text-red-400"}`}>
                      ${pos.pnl?.toFixed(2) || "0.00"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* History Tab */}
      {activeTab === "history" && (
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Trade History</h2>
          {trades.length === 0 ? (
            <p className="text-slate-400 text-center py-8">No trades yet</p>
          ) : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {trades.map((trade, idx) => (
                <div key={trade.id || idx} className="bg-slate-700/50 p-4 rounded-lg">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="text-white font-medium">{trade.symbol}</p>
                      <p className={`text-sm ${trade.direction === "BUY" ? "text-green-400" : "text-red-400"}`}>
                        {trade.direction} • {trade.volume} lots • {trade.broker}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm ${trade.status === "open" ? "text-blue-400" : "text-slate-400"}`}>
                        {trade.status}
                      </p>
                      <p className="text-xs text-slate-500">{new Date(trade.created_at).toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Credentials Modal */}
      {showCredentialsModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-xl p-6 w-full max-w-md border border-slate-700">
            <h2 className="text-xl font-bold text-white mb-4">Broker API Credentials</h2>
            <div className="space-y-4">
              <div>
                <label className="text-slate-400 text-sm">Broker</label>
                <select
                  value={credForm.broker}
                  onChange={(e) => setCredForm({...credForm, broker: e.target.value})}
                  className="w-full bg-slate-700 text-white px-3 py-2 rounded-lg mt-1"
                >
                  <option value="fxopen">FXOpen</option>
                  <option value="icmarkets">IC Markets</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 text-sm">Account ID</label>
                <input
                  type="text"
                  value={credForm.accountId}
                  onChange={(e) => setCredForm({...credForm, accountId: e.target.value})}
                  placeholder="Your broker account ID"
                  className="w-full bg-slate-700 text-white px-3 py-2 rounded-lg mt-1"
                />
              </div>
              <div>
                <label className="text-slate-400 text-sm">API Key</label>
                <input
                  type="text"
                  value={credForm.apiKey}
                  onChange={(e) => setCredForm({...credForm, apiKey: e.target.value})}
                  placeholder="Enter API Key"
                  className="w-full bg-slate-700 text-white px-3 py-2 rounded-lg mt-1"
                />
              </div>
              <div>
                <label className="text-slate-400 text-sm">API Secret</label>
                <input
                  type="password"
                  value={credForm.apiSecret}
                  onChange={(e) => setCredForm({...credForm, apiSecret: e.target.value})}
                  placeholder="Enter API Secret"
                  className="w-full bg-slate-700 text-white px-3 py-2 rounded-lg mt-1"
                />
              </div>
              {credForm.broker === "icmarkets" && (
                <div>
                  <label className="text-slate-400 text-sm">Server</label>
                  <input
                    type="text"
                    value={credForm.server}
                    onChange={(e) => setCredForm({...credForm, server: e.target.value})}
                    placeholder="e.g., ICMarketsSC-Demo"
                    className="w-full bg-slate-700 text-white px-3 py-2 rounded-lg mt-1"
                  />
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={credForm.testnet}
                  onChange={(e) => setCredForm({...credForm, testnet: e.target.checked})}
                  className="rounded"
                />
                <label className="text-slate-400 text-sm">Use Demo/Testnet Account</label>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowCredentialsModal(false)}
                  className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={saveCredentials}
                  disabled={loading}
                  className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
                >
                  {loading ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Money Management Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-xl p-6 w-full max-w-lg border border-slate-700 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-400" />
              Money Management Settings
            </h2>
            <div className="space-y-4">
              <div className="bg-slate-700/50 rounded-lg p-4">
                <h3 className="text-white font-medium mb-3">Risk Control</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-slate-400 text-sm">Risk Per Trade: {autoSettings.risk_per_trade}%</label>
                    <input type="range" min="0.5" max="5" step="0.5" value={autoSettings.risk_per_trade}
                      onChange={(e) => setAutoSettings({...autoSettings, risk_per_trade: parseFloat(e.target.value)})}
                      className="w-full mt-1" />
                  </div>
                  <div>
                    <label className="text-slate-400 text-sm">Max Positions: {autoSettings.max_positions}</label>
                    <input type="range" min="1" max="10" value={autoSettings.max_positions}
                      onChange={(e) => setAutoSettings({...autoSettings, max_positions: parseInt(e.target.value)})}
                      className="w-full mt-1" />
                  </div>
                  <div>
                    <label className="text-slate-400 text-sm">Max Daily Loss: {autoSettings.max_daily_loss}%</label>
                    <input type="range" min="1" max="10" step="0.5" value={autoSettings.max_daily_loss}
                      onChange={(e) => setAutoSettings({...autoSettings, max_daily_loss: parseFloat(e.target.value)})}
                      className="w-full mt-1" />
                  </div>
                </div>
              </div>

              <div className="bg-slate-700/50 rounded-lg p-4">
                <h3 className="text-white font-medium mb-3">Trade Management</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-slate-400 text-sm">Min Risk:Reward: {autoSettings.min_rr_ratio}:1</label>
                    <input type="range" min="1" max="5" step="0.5" value={autoSettings.min_rr_ratio}
                      onChange={(e) => setAutoSettings({...autoSettings, min_rr_ratio: parseFloat(e.target.value)})}
                      className="w-full mt-1" />
                  </div>
                  <div>
                    <label className="text-slate-400 text-sm">Break-Even at: {autoSettings.breakeven_rr}R profit</label>
                    <input type="range" min="0.5" max="3" step="0.5" value={autoSettings.breakeven_rr}
                      onChange={(e) => setAutoSettings({...autoSettings, breakeven_rr: parseFloat(e.target.value)})}
                      className="w-full mt-1" />
                    <p className="text-xs text-slate-500 mt-1">Move SL to entry when position reaches this profit</p>
                  </div>
                  <div>
                    <label className="text-slate-400 text-sm">Trailing Stop Activation: {autoSettings.trailing_activation}R</label>
                    <input type="range" min="1" max="5" step="0.5" value={autoSettings.trailing_activation}
                      onChange={(e) => setAutoSettings({...autoSettings, trailing_activation: parseFloat(e.target.value)})}
                      className="w-full mt-1" />
                    <p className="text-xs text-slate-500 mt-1">Start trailing stop when profit reaches this level</p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-700/50 rounded-lg p-4">
                <h3 className="text-white font-medium mb-3">Signal Filters</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-slate-400 text-sm">Min AI Score: {autoSettings.ai_threshold}%</label>
                    <input type="range" min="50" max="95" value={autoSettings.ai_threshold}
                      onChange={(e) => setAutoSettings({...autoSettings, ai_threshold: parseInt(e.target.value)})}
                      className="w-full mt-1" />
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={autoSettings.session_filter}
                      onChange={(e) => setAutoSettings({...autoSettings, session_filter: e.target.checked})}
                      className="rounded" />
                    <label className="text-slate-400 text-sm">Trade Only During Active Sessions (London/NY)</label>
                  </div>
                </div>
              </div>

              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
                <p className="text-blue-400 text-sm">
                  <strong>SMC Strategies:</strong> BOS, CHoCH, Order Blocks, FVG, Liquidity Sweeps, CRT Displacement, TBS Confirmation
                </p>
              </div>

              <div className="flex gap-2">
                <button onClick={() => setShowSettingsModal(false)}
                  className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg">Cancel</button>
                <button onClick={saveAutoSettings} disabled={loading}
                  className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">
                  {loading ? "Saving..." : "Save Settings"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function App() {
  const store = useStore();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const refreshData = useCallback(
    async (symbol = store.selectedSymbol, source = store.dataSource) => {
      store.updateState({ loading: true });
      try {
        const [statsRes, marketRes, analysisRes, signalsRes, settingsRes] = await Promise.all([
          api.getDashboardStats(),
          api.getMarketData(symbol, source),
          api.getAnalysis(symbol, source),
          api.getSignals(),
          api.getSettings(),
        ]);

        store.updateState({
          dashboardStats: statsRes.data,
          candles: marketRes.data.candles,
          analysis: analysisRes.data.analysis,
          signals: signalsRes.data.signals,
          settings: settingsRes.data,
          loading: false,
        });
      } catch (error) {
        console.error("Error refreshing data:", error);
        store.updateState({ loading: false, error: error.message });
      }
    },
    [store]
  );

  useEffect(() => {
    refreshData();
    const interval = setInterval(() => refreshData(), 30000);
    return () => clearInterval(interval);
  }, []);

  // Check authentication on load
  useEffect(() => {
    const checkAuth = async () => {
      const token = getToken();
      if (token) {
        try {
          const res = await api.getMe();
          store.updateState({
            user: res.data,
            isAuthenticated: true,
            isAdmin: res.data.is_admin || false,
          });
        } catch (e) {
          removeToken();
          store.updateState({ isAuthenticated: false, isAdmin: false, user: null });
        }
      }
    };
    checkAuth();
  }, []);

  const handleLogout = () => {
    removeToken();
    store.updateState({ user: null, isAuthenticated: false, isAdmin: false });
    setActiveTab("dashboard");
  };

  const renderPage = () => {
    switch (activeTab) {
      case "dashboard":
        return <DashboardPage store={store} refreshData={refreshData} />;
      case "subscription":
        return <SubscriptionPage store={store} />;
      case "bot":
        return <BotPage store={store} />;
      case "signals":
        return <SignalsPage store={store} refreshData={refreshData} />;
      case "trades":
        return <TradesPage store={store} />;
      case "copytrade":
        return <CopyTradePage store={store} />;
      case "rankings":
        return <RankingsPage store={store} />;
      case "pool":
        return <PoolTradingPage store={store} />;
      case "crypto":
        return <CryptoTradingPage store={store} />;
      case "forex":
        return <ForexTradingPage store={store} />;
      case "referrals":
        return <ReferralsPage store={store} />;
      case "licenses":
        return <LicensesPage store={store} />;
      case "wallet":
        return <WalletPage store={store} />;
      case "deposit":
        return <DepositPage store={store} />;
      case "withdraw":
        return <WithdrawPage store={store} />;
      case "mt5settings":
        return <MT5SettingsPage store={store} />;
      case "settings":
        return <UserSettingsPage store={store} />;
      // Admin pages
      case "admin-dashboard":
        return <AdminDashboardPage store={store} />;
      case "admin-users":
        return <AdminUsersPage store={store} />;
      case "admin-withdrawals":
        return <AdminWithdrawalsPage store={store} />;
      case "admin-payments":
        return <AdminPaymentsPage store={store} />;
      case "admin-subscriptions":
        return <AdminSubscriptionsPage store={store} />;
      case "admin-landing":
        return <AdminLandingPage store={store} />;
      case "admin-rankings":
        return <AdminRankingsPage store={store} />;
      case "admin-pool":
        return <AdminPoolSettingsPage store={store} />;
      case "admin-downloads":
        return <AdminDownloadsPage store={store} />;
      case "admin-site":
        return <AdminSiteSettingsPage store={store} />;
      case "admin-settings":
        return <AdminSettingsPage store={store} />;
      default:
        return <DashboardPage store={store} refreshData={refreshData} />;
    }
  };

  // Track bot status
  const [botActive, setBotActive] = useState(false);
  
  useEffect(() => {
    const checkBotStatus = async () => {
      try {
        const res = await api.getBotStatus();
        setBotActive(res.data.active);
      } catch (e) {}
    };
    checkBotStatus();
    const botInterval = setInterval(checkBotStatus, 5000);
    return () => clearInterval(botInterval);
  }, []);

  // Show login/signup if not authenticated
  const [showLanding, setShowLanding] = useState(true);
  
  if (!store.isAuthenticated) {
    if (showLanding) {
      return <LandingPage onGetStarted={() => setShowLanding(false)} />;
    }
    return <AuthPage store={store} onBackToLanding={() => setShowLanding(true)} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 flex">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        botActive={botActive}
        isAdmin={store.isAdmin}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          user={store.user}
          settings={store.settings}
          setSidebarOpen={setSidebarOpen}
          onLogout={handleLogout}
        />
        <main className="flex-1 p-4 md:p-6 overflow-auto">
          {renderPage()}
        </main>
      </div>
    </div>
  );
}

// ============ AUTH PAGE ============
const AuthPage = ({ store }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    referralCode: "",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isLogin) {
        const res = await api.login(form.email, form.password);
        setToken(res.data.token);
        store.updateState({
          user: res.data.user,
          isAuthenticated: true,
          isAdmin: res.data.is_admin || false,
        });
        // Force page refresh to ensure authentication state is recognized
        window.location.reload();
      } else {
        if (form.password !== form.confirmPassword) {
          setError("Passwords do not match");
          setLoading(false);
          return;
        }
        const res = await api.signup(form.username, form.email, form.password, form.referralCode || undefined);
        setToken(res.data.token);
        store.updateState({
          user: res.data.user,
          isAuthenticated: true,
          isAdmin: false,
        });
        // Force page refresh to ensure authentication state is recognized
        window.location.reload();
      }
    } catch (err) {
      setError(err.response?.data?.detail || "Authentication failed");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-500 rounded-xl flex items-center justify-center mx-auto mb-4">
            <TrendingUp className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white">Dealpha</h1>
          <p className="text-slate-400 mt-2">Smart Trading Platform</p>
        </div>

        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <div className="flex mb-6">
            <button
              onClick={() => setIsLogin(true)}
              className={`flex-1 py-2 text-center rounded-lg transition-colors ${
                isLogin ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Login
            </button>
            <button
              onClick={() => setIsLogin(false)}
              className={`flex-1 py-2 text-center rounded-lg transition-colors ${
                !isLogin ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Sign Up
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-500/20 border border-red-500/30 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label className="block text-slate-400 text-sm mb-1">Username</label>
                <input
                  type="text"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                  required={!isLogin}
                  data-testid="signup-username"
                />
              </div>
            )}
            <div>
              <label className="block text-slate-400 text-sm mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                required
                data-testid="auth-email"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">Password</label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                required
                data-testid="auth-password"
              />
            </div>
            {!isLogin && (
              <>
                <div>
                  <label className="block text-slate-400 text-sm mb-1">Confirm Password</label>
                  <input
                    type="password"
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                    required={!isLogin}
                    data-testid="signup-confirm-password"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-sm mb-1">Referral Code (Optional)</label>
                  <input
                    type="text"
                    value={form.referralCode}
                    onChange={(e) => setForm({ ...form, referralCode: e.target.value })}
                    className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                    data-testid="signup-referral"
                  />
                </div>
              </>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
              data-testid="auth-submit"
            >
              {loading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : isLogin ? (
                <>
                  <LogIn className="w-4 h-4" /> Login
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" /> Sign Up
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-700">
            <p className="text-slate-400 text-sm text-center">
              Admin Login: <span className="text-blue-400">admin@dealpha.com</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============ DEPOSIT PAGE ============
const DepositPage = ({ store }) => {
  const [addresses, setAddresses] = useState({});
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState({ amount: "", currency: "USDT", network: "TRC20", txHash: "" });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [addrRes, histRes] = await Promise.all([
          api.getPaymentAddresses(),
          api.getPaymentHistory(),
        ]);
        setAddresses(addrRes.data);
        setHistory(histRes.data.payments || []);
      } catch (e) {}
    };
    loadData();
  }, []);

  const handleDeposit = async () => {
    if (!form.amount || parseFloat(form.amount) <= 0) return;
    setLoading(true);
    try {
      await api.createDeposit(form.amount, form.currency, form.network, form.txHash || undefined);
      const histRes = await api.getPaymentHistory();
      setHistory(histRes.data.payments || []);
      setForm({ amount: "", currency: "USDT", network: "TRC20", txHash: "" });
      alert("Deposit request submitted! Admin will verify and credit your account.");
    } catch (e) {
      alert("Failed to submit deposit");
    }
    setLoading(false);
  };

  const getAddress = () => {
    if (form.currency === "USDT" && form.network === "TRC20") return addresses.usdt_trc20;
    if (form.currency === "USDT" && form.network === "ERC20") return addresses.usdt_erc20;
    if (form.currency === "BTC") return addresses.btc;
    if (form.currency === "ETH") return addresses.eth;
    return "";
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Deposit Crypto</h1>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Make a Deposit</h2>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-400 text-sm mb-1">Currency</label>
                <select
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                >
                  <option value="USDT">USDT</option>
                  <option value="BTC">BTC</option>
                  <option value="ETH">ETH</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 text-sm mb-1">Network</label>
                <select
                  value={form.network}
                  onChange={(e) => setForm({ ...form, network: e.target.value })}
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                >
                  <option value="TRC20">TRC20</option>
                  <option value="ERC20">ERC20</option>
                </select>
              </div>
            </div>
            
            {getAddress() ? (
              <div className="p-4 bg-slate-700/50 rounded-lg">
                <p className="text-slate-400 text-sm mb-2">Send to this address:</p>
                <p className="text-white font-mono text-sm break-all">{getAddress()}</p>
              </div>
            ) : (
              <div className="p-4 bg-yellow-500/20 rounded-lg">
                <p className="text-yellow-400 text-sm">Wallet address not configured. Contact admin.</p>
              </div>
            )}

            <div>
              <label className="block text-slate-400 text-sm mb-1">Amount</label>
              <input
                type="number"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                placeholder="Enter amount"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">Transaction Hash (Optional)</label>
              <input
                type="text"
                value={form.txHash}
                onChange={(e) => setForm({ ...form, txHash: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                placeholder="Paste TX hash after sending"
              />
            </div>
            <button
              onClick={handleDeposit}
              disabled={loading || !form.amount}
              className="w-full py-2 bg-green-600 hover:bg-green-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
            >
              {loading ? "Submitting..." : "Submit Deposit Request"}
            </button>
          </div>
        </div>

        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Deposit History</h2>
          {history.length === 0 ? (
            <p className="text-slate-400">No deposits yet</p>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {history.map((dep) => (
                <div key={dep.id} className="p-3 bg-slate-700/50 rounded-lg">
                  <div className="flex justify-between mb-1">
                    <span className="text-white">${dep.amount} {dep.currency}</span>
                    <span className={`text-xs px-2 py-0.5 rounded ${
                      dep.status === "confirmed" ? "bg-green-500/20 text-green-400" :
                      dep.status === "pending" ? "bg-yellow-500/20 text-yellow-400" :
                      "bg-red-500/20 text-red-400"
                    }`}>{dep.status}</span>
                  </div>
                  <p className="text-slate-400 text-xs">{new Date(dep.created_at).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============ WITHDRAW PAGE ============
const WithdrawPage = ({ store }) => {
  const [settings, setSettings] = useState(null);
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState({ amount: "", walletAddress: "", network: "TRC20" });
  const [loading, setLoading] = useState(false);

  const available = (store.user?.profit || 0) + (store.user?.reward || 0);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [setRes, histRes] = await Promise.all([
          api.getWithdrawalSettings(),
          api.getWithdrawalHistory(),
        ]);
        setSettings(setRes.data);
        setHistory(histRes.data.withdrawals || []);
        if (store.user?.withdrawal_wallet) {
          setForm(f => ({ ...f, walletAddress: store.user.withdrawal_wallet, network: store.user.withdrawal_network || "TRC20" }));
        }
      } catch (e) {}
    };
    loadData();
  }, [store.user]);

  const handleWithdraw = async () => {
    if (!form.amount || !form.walletAddress) return;
    setLoading(true);
    try {
      await api.createWithdrawal(form.amount, form.walletAddress, form.network);
      const histRes = await api.getWithdrawalHistory();
      setHistory(histRes.data.withdrawals || []);
      setForm({ ...form, amount: "" });
      alert("Withdrawal request submitted! Admin will process it shortly.");
    } catch (e) {
      alert(e.response?.data?.detail || "Failed to submit withdrawal");
    }
    setLoading(false);
  };

  const fee = settings ? (parseFloat(form.amount || 0) * settings.fee_percent / 100 + settings.fee_fixed) : 0;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Withdraw Rewards</h1>

      <div className="grid md:grid-cols-3 gap-4">
        <StatCard title="Available Balance" value={`$${available.toFixed(2)}`} icon={Wallet} color="green" />
        <StatCard title="Min Withdrawal" value={`$${settings?.min_withdrawal || 10}`} icon={Download} color="blue" />
        <StatCard title="Fee" value={`${settings?.fee_percent || 1}% + $${settings?.fee_fixed || 1}`} icon={DollarSign} color="yellow" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Request Withdrawal</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-slate-400 text-sm mb-1">Amount</label>
              <input
                type="number"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                placeholder={`Min: $${settings?.min_withdrawal || 10}`}
                max={available}
              />
              {form.amount && (
                <p className="text-slate-400 text-xs mt-1">
                  Fee: ${fee.toFixed(2)} | You receive: ${(parseFloat(form.amount) - fee).toFixed(2)}
                </p>
              )}
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">Wallet Address</label>
              <input
                type="text"
                value={form.walletAddress}
                onChange={(e) => setForm({ ...form, walletAddress: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                placeholder="Enter your wallet address"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">Network</label>
              <select
                value={form.network}
                onChange={(e) => setForm({ ...form, network: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
              >
                {settings?.networks?.map(n => <option key={n} value={n}>{n}</option>) || (
                  <>
                    <option value="TRC20">TRC20</option>
                    <option value="ERC20">ERC20</option>
                  </>
                )}
              </select>
            </div>
            <button
              onClick={handleWithdraw}
              disabled={loading || !form.amount || !form.walletAddress || parseFloat(form.amount) < (settings?.min_withdrawal || 10)}
              className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
            >
              {loading ? "Submitting..." : "Request Withdrawal"}
            </button>
          </div>
        </div>

        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Withdrawal History</h2>
          {history.length === 0 ? (
            <p className="text-slate-400">No withdrawals yet</p>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {history.map((w) => (
                <div key={w.id} className="p-3 bg-slate-700/50 rounded-lg">
                  <div className="flex justify-between mb-1">
                    <span className="text-white">${w.amount}</span>
                    <span className={`text-xs px-2 py-0.5 rounded ${
                      w.status === "approved" || w.status === "completed" ? "bg-green-500/20 text-green-400" :
                      w.status === "pending" ? "bg-yellow-500/20 text-yellow-400" :
                      "bg-red-500/20 text-red-400"
                    }`}>{w.status}</span>
                  </div>
                  <p className="text-slate-400 text-xs truncate">{w.wallet_address}</p>
                  <p className="text-slate-400 text-xs">{new Date(w.created_at).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============ MT5 SETTINGS PAGE ============
const MT5SettingsPage = ({ store }) => {
  const [mt5, setMt5] = useState({ server: "", login: "", password: "", password_set: false, connected: false });
  const [form, setForm] = useState({ server: "", login: "", password: "" });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadMt5 = async () => {
      try {
        const res = await api.getUserMt5Settings();
        setMt5(res.data);
        setForm({ server: res.data.server || "", login: res.data.login || "", password: "" });
      } catch (e) {}
    };
    loadMt5();
  }, []);

  const saveSettings = async () => {
    setLoading(true);
    try {
      const params = {};
      if (form.server) params.server = form.server;
      if (form.login) params.login = form.login;
      if (form.password) params.password = form.password;
      await api.updateUserMt5Settings(params);
      const res = await api.getUserMt5Settings();
      setMt5(res.data);
      alert("MT5 settings saved!");
    } catch (e) {
      alert("Failed to save settings");
    }
    setLoading(false);
  };

  const toggleConnection = async () => {
    setLoading(true);
    try {
      if (mt5.connected) {
        await api.disconnectMt5();
      } else {
        await api.connectMt5();
      }
      const res = await api.getUserMt5Settings();
      setMt5(res.data);
    } catch (e) {
      alert(e.response?.data?.detail || "Connection failed");
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">MT5 Settings</h1>

      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-medium text-white">MetaTrader 5 Connection</h2>
          <span className={`px-3 py-1 rounded-full text-sm ${
            mt5.connected ? "bg-green-500/20 text-green-400" : "bg-slate-600 text-slate-300"
          }`}>
            {mt5.connected ? "🟢 Connected" : "⚫ Disconnected"}
          </span>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-slate-400 text-sm mb-1">MT5 Server</label>
              <input
                type="text"
                value={form.server}
                onChange={(e) => setForm({ ...form, server: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                placeholder="e.g., MetaQuotes-Demo"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">Login</label>
              <input
                type="text"
                value={form.login}
                onChange={(e) => setForm({ ...form, login: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                placeholder="Your MT5 login number"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">
                Password {mt5.password_set && <span className="text-green-400">(set)</span>}
              </label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                placeholder={mt5.password_set ? "Leave blank to keep current" : "Enter password"}
              />
            </div>
            <button
              onClick={saveSettings}
              disabled={loading}
              className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
            >
              Save Settings
            </button>
          </div>

          <div className="space-y-4">
            <div className="p-4 bg-slate-700/50 rounded-lg">
              <h3 className="text-white font-medium mb-2">Connection Status</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Server</span>
                  <span className="text-white">{mt5.server || "Not set"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Login</span>
                  <span className="text-white">{mt5.login || "Not set"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Password</span>
                  <span className={mt5.password_set ? "text-green-400" : "text-red-400"}>
                    {mt5.password_set ? "✓ Set" : "✗ Not set"}
                  </span>
                </div>
              </div>
            </div>
            <button
              onClick={toggleConnection}
              disabled={loading || !mt5.server || !mt5.login || !mt5.password_set}
              className={`w-full py-2 rounded-lg transition-colors flex items-center justify-center gap-2 ${
                mt5.connected
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-green-600 hover:bg-green-700 text-white"
              } disabled:bg-slate-600`}
            >
              {mt5.connected ? (
                <><Unlink className="w-4 h-4" /> Disconnect</>
              ) : (
                <><Link className="w-4 h-4" /> Connect</>
              )}
            </button>
            <p className="text-slate-400 text-xs">
              Note: Live MT5 trading requires Windows environment. Currently in mock mode.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============ ADMIN PAGES ============
const AdminDashboardPage = ({ store }) => {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const res = await api.adminGetStats();
        setStats(res.data);
      } catch (e) {}
    };
    loadStats();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Admin Dashboard</h1>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard title="Total Users" value={stats?.total_users || 0} icon={Users} color="blue" />
        <StatCard title="Active Users" value={stats?.active_users || 0} icon={CheckCircle} color="green" />
        <StatCard title="Total Trades" value={stats?.total_trades || 0} icon={Activity} color="purple" />
        <StatCard title="Pending Withdrawals" value={stats?.pending_withdrawals || 0} icon={Download} color="yellow" />
        <StatCard title="Pending Payments" value={stats?.pending_payments || 0} icon={CreditCard} color="orange" />
        <StatCard title="Total Volume" value={`$${stats?.total_volume || 0}`} icon={DollarSign} color="green" />
      </div>
    </div>
  );
};

const AdminUsersPage = ({ store }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      const res = await api.adminGetUsers();
      setUsers(res.data.users || []);
    } catch (e) {}
  }, []);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  const toggleFreeze = async (userId, isActive) => {
    setLoading(true);
    try {
      if (isActive) {
        await api.adminFreezeUser(userId);
      } else {
        await api.adminUnfreezeUser(userId);
      }
      await loadUsers();
    } catch (e) {}
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Manage Users</h1>
      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3 text-left text-slate-300">User</th>
                <th className="px-4 py-3 text-left text-slate-300">Balance</th>
                <th className="px-4 py-3 text-left text-slate-300">Profit</th>
                <th className="px-4 py-3 text-left text-slate-300">Reward</th>
                <th className="px-4 py-3 text-left text-slate-300">Status</th>
                <th className="px-4 py-3 text-left text-slate-300">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.filter(u => !u.is_admin).map((user) => (
                <tr key={user.id} className="border-t border-slate-700">
                  <td className="px-4 py-3">
                    <div>
                      <p className="text-white">{user.username}</p>
                      <p className="text-slate-400 text-xs">{user.email}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-white">${user.balance?.toFixed(2)}</td>
                  <td className="px-4 py-3 text-green-400">${user.profit?.toFixed(2)}</td>
                  <td className="px-4 py-3 text-purple-400">${user.reward?.toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs ${
                      user.active ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
                    }`}>
                      {user.active ? "Active" : "Frozen"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleFreeze(user.id, user.active)}
                      disabled={loading}
                      className={`px-3 py-1 rounded text-xs ${
                        user.active 
                          ? "bg-red-600 hover:bg-red-700 text-white" 
                          : "bg-green-600 hover:bg-green-700 text-white"
                      }`}
                    >
                      {user.active ? "Freeze" : "Unfreeze"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const AdminWithdrawalsPage = ({ store }) => {
  const [withdrawals, setWithdrawals] = useState([]);
  const [filter, setFilter] = useState("pending");

  const loadWithdrawals = useCallback(async () => {
    try {
      const res = await api.adminGetWithdrawals(filter === "all" ? null : filter);
      setWithdrawals(res.data.withdrawals || []);
    } catch (e) {}
  }, [filter]);

  useEffect(() => { loadWithdrawals(); }, [loadWithdrawals]);

  const approve = async (id) => {
    const txHash = prompt("Enter transaction hash (optional):");
    try {
      await api.adminApproveWithdrawal(id, txHash || undefined);
      loadWithdrawals();
    } catch (e) {}
  };

  const reject = async (id) => {
    const reason = prompt("Enter rejection reason:");
    if (!reason) return;
    try {
      await api.adminRejectWithdrawal(id, reason);
      loadWithdrawals();
    } catch (e) {}
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white">Withdrawal Requests</h1>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
        >
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="all">All</option>
        </select>
      </div>
      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3 text-left text-slate-300">User</th>
                <th className="px-4 py-3 text-left text-slate-300">Amount</th>
                <th className="px-4 py-3 text-left text-slate-300">Wallet</th>
                <th className="px-4 py-3 text-left text-slate-300">Network</th>
                <th className="px-4 py-3 text-left text-slate-300">Status</th>
                <th className="px-4 py-3 text-left text-slate-300">Date</th>
                <th className="px-4 py-3 text-left text-slate-300">Actions</th>
              </tr>
            </thead>
            <tbody>
              {withdrawals.map((w) => (
                <tr key={w.id} className="border-t border-slate-700">
                  <td className="px-4 py-3 text-white">{w.user_id?.slice(0, 8)}...</td>
                  <td className="px-4 py-3 text-white">${w.amount}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs max-w-32 truncate">{w.wallet_address}</td>
                  <td className="px-4 py-3 text-white">{w.network}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs ${
                      w.status === "approved" ? "bg-green-500/20 text-green-400" :
                      w.status === "pending" ? "bg-yellow-500/20 text-yellow-400" :
                      "bg-red-500/20 text-red-400"
                    }`}>{w.status}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{new Date(w.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    {w.status === "pending" && (
                      <div className="flex gap-2">
                        <button onClick={() => approve(w.id)} className="px-2 py-1 bg-green-600 hover:bg-green-700 text-white text-xs rounded">Approve</button>
                        <button onClick={() => reject(w.id)} className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white text-xs rounded">Reject</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const AdminPaymentsPage = ({ store }) => {
  const [payments, setPayments] = useState([]);
  const [filter, setFilter] = useState("pending");

  const loadPayments = useCallback(async () => {
    try {
      const res = await api.adminGetPayments(filter === "all" ? null : filter);
      setPayments(res.data.payments || []);
    } catch (e) {}
  }, [filter]);

  useEffect(() => { loadPayments(); }, [loadPayments]);

  const confirm = async (id) => {
    try {
      await api.adminConfirmPayment(id);
      loadPayments();
      alert("Payment confirmed and balance added to user");
    } catch (e) {}
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white">Crypto Payments</h1>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
        >
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="all">All</option>
        </select>
      </div>
      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3 text-left text-slate-300">User</th>
                <th className="px-4 py-3 text-left text-slate-300">Amount</th>
                <th className="px-4 py-3 text-left text-slate-300">Currency</th>
                <th className="px-4 py-3 text-left text-slate-300">Network</th>
                <th className="px-4 py-3 text-left text-slate-300">TX Hash</th>
                <th className="px-4 py-3 text-left text-slate-300">Status</th>
                <th className="px-4 py-3 text-left text-slate-300">Actions</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-t border-slate-700">
                  <td className="px-4 py-3 text-white">{p.user_id?.slice(0, 8)}...</td>
                  <td className="px-4 py-3 text-white">${p.amount}</td>
                  <td className="px-4 py-3 text-white">{p.currency}</td>
                  <td className="px-4 py-3 text-white">{p.network}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs max-w-32 truncate">{p.tx_hash || "-"}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs ${
                      p.status === "confirmed" ? "bg-green-500/20 text-green-400" :
                      "bg-yellow-500/20 text-yellow-400"
                    }`}>{p.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    {p.status === "pending" && (
                      <button onClick={() => confirm(p.id)} className="px-2 py-1 bg-green-600 hover:bg-green-700 text-white text-xs rounded">
                        Confirm
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const AdminSettingsPage = ({ store }) => {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await api.adminGetSettings();
        setSettings(res.data);
      } catch (e) {}
    };
    loadSettings();
  }, []);

  const saveSettings = async () => {
    setLoading(true);
    try {
      await api.adminUpdateSettings(settings);
      alert("Settings saved!");
    } catch (e) {
      alert("Failed to save settings");
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Platform Settings</h1>
      
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Crypto Wallet Addresses</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-slate-400 text-sm mb-1">USDT TRC20 Address</label>
              <input
                type="text"
                value={settings.usdt_trc20_address || ""}
                onChange={(e) => setSettings({ ...settings, usdt_trc20_address: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">USDT ERC20 Address</label>
              <input
                type="text"
                value={settings.usdt_erc20_address || ""}
                onChange={(e) => setSettings({ ...settings, usdt_erc20_address: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">BTC Address</label>
              <input
                type="text"
                value={settings.btc_address || ""}
                onChange={(e) => setSettings({ ...settings, btc_address: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">ETH Address</label>
              <input
                type="text"
                value={settings.eth_address || ""}
                onChange={(e) => setSettings({ ...settings, eth_address: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
              />
            </div>
          </div>
        </div>

        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Withdrawal Settings</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-slate-400 text-sm mb-1">Minimum Withdrawal ($)</label>
              <input
                type="number"
                value={settings.min_withdrawal || 10}
                onChange={(e) => setSettings({ ...settings, min_withdrawal: parseFloat(e.target.value) })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">Withdrawal Fee (%)</label>
              <input
                type="number"
                value={settings.withdrawal_fee_percent || 1}
                onChange={(e) => setSettings({ ...settings, withdrawal_fee_percent: parseFloat(e.target.value) })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                step="0.1"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">Fixed Fee ($)</label>
              <input
                type="number"
                value={settings.withdrawal_fee_fixed || 1}
                onChange={(e) => setSettings({ ...settings, withdrawal_fee_fixed: parseFloat(e.target.value) })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                step="0.1"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-1">Default MT5 Server</label>
              <input
                type="text"
                value={settings.default_mt5_server || ""}
                onChange={(e) => setSettings({ ...settings, default_mt5_server: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
                placeholder="e.g., MetaQuotes-Demo"
              />
            </div>
          </div>
        </div>
      </div>

      <button
        onClick={saveSettings}
        disabled={loading}
        className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
      >
        {loading ? "Saving..." : "Save All Settings"}
      </button>
    </div>
  );
};

// ============ LANDING PAGE ============
const LandingPage = ({ onGetStarted }) => {
  const [content, setContent] = useState(null);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const loadContent = async () => {
      try {
        const [contentRes, statsRes] = await Promise.all([
          api.getLandingPage(),
          api.getPublicStats(),
        ]);
        setContent(contentRes.data);
        setStats(statsRes.data);
      } catch (e) {
        // Use defaults
        setContent({
          hero_title: "Trade Smarter with AI-Powered SMC Analysis",
          hero_subtitle: "Dealpha uses advanced Smart Money Concepts to identify institutional trading patterns and generate high-probability signals automatically.",
          hero_cta: "Start Trading Now",
        });
      }
    };
    loadContent();
  }, []);

  const features = content ? [
    { icon: LineChart, title: content.feature_1_title, desc: content.feature_1_desc, color: "blue" },
    { icon: Sparkles, title: content.feature_2_title, desc: content.feature_2_desc, color: "purple" },
    { icon: Bot, title: content.feature_3_title, desc: content.feature_3_desc, color: "green" },
    { icon: Copy, title: content.feature_4_title, desc: content.feature_4_desc, color: "orange" },
    { icon: Gift, title: content.feature_5_title, desc: content.feature_5_desc, color: "pink" },
    { icon: Shield, title: content.feature_6_title, desc: content.feature_6_desc, color: "cyan" },
  ] : [];

  const testimonials = content ? [
    { text: content.testimonial_1_text, author: content.testimonial_1_author, role: content.testimonial_1_role },
    { text: content.testimonial_2_text, author: content.testimonial_2_author, role: content.testimonial_2_role },
    { text: content.testimonial_3_text, author: content.testimonial_3_author, role: content.testimonial_3_role },
  ] : [];

  return (
    <div className="min-h-screen bg-slate-950">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-slate-950/80 backdrop-blur-lg border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-purple-500 rounded-xl flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
              <span className="text-xl font-bold text-white">Dealpha</span>
            </div>
            <button
              onClick={onGetStarted}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-2"
            >
              Get Started <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-4 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 via-purple-600/10 to-transparent" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/30 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/30 rounded-full blur-3xl" />
        
        <div className="relative max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500/20 rounded-full mb-6">
            <Sparkles className="w-4 h-4 text-blue-400" />
            <span className="text-blue-400 text-sm">AI-Powered Trading Platform</span>
          </div>
          
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white mb-6 leading-tight">
            {content?.hero_title || "Trade Smarter with AI-Powered SMC Analysis"}
          </h1>
          
          <p className="text-lg sm:text-xl text-slate-400 mb-8 max-w-3xl mx-auto">
            {content?.hero_subtitle || "Dealpha uses advanced Smart Money Concepts to identify institutional trading patterns."}
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={onGetStarted}
              className="px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-xl font-medium transition-all transform hover:scale-105 flex items-center justify-center gap-2"
            >
              <Rocket className="w-5 h-5" />
              {content?.hero_cta || "Start Trading Now"}
            </button>
            <button className="px-8 py-4 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2">
              <Play className="w-5 h-5" />
              Watch Demo
            </button>
          </div>

          {/* Animated Trading Indicator Preview */}
          <div className="mt-16 relative">
            <div className="bg-slate-900/80 backdrop-blur-lg rounded-2xl border border-slate-700 p-6 max-w-4xl mx-auto">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <span className="text-white font-bold">EURUSD</span>
                  <span className="px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded">BUY SIGNAL</span>
                  <span className="px-2 py-1 bg-purple-500/20 text-purple-400 text-xs rounded font-mono">CRT+TBS+LIQ</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 text-sm">AI Score:</span>
                  <span className="text-2xl font-bold text-green-400">95%</span>
                </div>
              </div>
              
              {/* Fake Chart */}
              <div className="h-40 flex items-end gap-1 mb-4">
                {[40, 45, 35, 50, 48, 55, 52, 60, 58, 65, 62, 70, 68, 75, 80, 78, 85, 82, 90, 95].map((h, i) => (
                  <div
                    key={i}
                    className={`flex-1 rounded-t transition-all ${i >= 15 ? 'bg-green-500' : 'bg-slate-600'}`}
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
              
              <div className="grid grid-cols-4 gap-4 text-center">
                <div className="p-3 bg-slate-800/50 rounded-lg">
                  <p className="text-slate-400 text-xs">Structure</p>
                  <p className="text-green-400 font-bold">BOS_UP</p>
                </div>
                <div className="p-3 bg-slate-800/50 rounded-lg">
                  <p className="text-slate-400 text-xs">Liquidity</p>
                  <p className="text-purple-400 font-bold">SELL_SIDE</p>
                </div>
                <div className="p-3 bg-slate-800/50 rounded-lg">
                  <p className="text-slate-400 text-xs">CRT</p>
                  <p className="text-orange-400 font-bold">2.1x</p>
                </div>
                <div className="p-3 bg-slate-800/50 rounded-lg">
                  <p className="text-slate-400 text-xs">R:R</p>
                  <p className="text-blue-400 font-bold">1:3</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 px-4 border-y border-slate-800">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="text-center">
              <p className="text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                {content?.stat_1_value || "95%"}
              </p>
              <p className="text-slate-400 mt-2">{content?.stat_1_label || "AI Accuracy"}</p>
            </div>
            <div className="text-center">
              <p className="text-4xl font-bold bg-gradient-to-r from-green-400 to-emerald-400 bg-clip-text text-transparent">
                {content?.stat_2_value || "$2.5M+"}
              </p>
              <p className="text-slate-400 mt-2">{content?.stat_2_label || "Trading Volume"}</p>
            </div>
            <div className="text-center">
              <p className="text-4xl font-bold bg-gradient-to-r from-orange-400 to-red-400 bg-clip-text text-transparent">
                {content?.stat_3_value || `${stats?.total_users || 10000}+`}
              </p>
              <p className="text-slate-400 mt-2">{content?.stat_3_label || "Active Traders"}</p>
            </div>
            <div className="text-center">
              <p className="text-4xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
                {content?.stat_4_value || "24/7"}
              </p>
              <p className="text-slate-400 mt-2">{content?.stat_4_label || "Auto Trading"}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">Powerful Trading Features</h2>
            <p className="text-slate-400 max-w-2xl mx-auto">Everything you need to trade like the institutions</p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, i) => (
              <div key={i} className="bg-slate-900/50 rounded-2xl p-6 border border-slate-800 hover:border-slate-700 transition-colors group">
                <div className={`w-12 h-12 rounded-xl bg-${feature.color}-500/20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                  <feature.icon className={`w-6 h-6 text-${feature.color}-400`} />
                </div>
                <h3 className="text-white font-bold text-lg mb-2">{feature.title}</h3>
                <p className="text-slate-400 text-sm">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 px-4 bg-slate-900/50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">What Traders Say</h2>
            <p className="text-slate-400">Join thousands of successful traders</p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <div key={i} className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
                <div className="flex gap-1 mb-4">
                  {[1,2,3,4,5].map(s => <Star key={s} className="w-4 h-4 text-yellow-400 fill-yellow-400" />)}
                </div>
                <p className="text-slate-300 mb-4">"{t.text}"</p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center">
                    <span className="text-white font-bold">{t.author?.[0]}</span>
                  </div>
                  <div>
                    <p className="text-white font-medium">{t.author}</p>
                    <p className="text-slate-400 text-sm">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">Ready to Trade Like a Pro?</h2>
          <p className="text-slate-400 mb-8">Join Dealpha today and let AI find your winning trades</p>
          <button
            onClick={onGetStarted}
            className="px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-xl font-medium transition-all transform hover:scale-105 flex items-center justify-center gap-2 mx-auto"
          >
            <Rocket className="w-5 h-5" />
            Get Started Free
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-slate-800">
        <div className="max-w-6xl mx-auto text-center">
          <p className="text-slate-500">{content?.footer_text || "© 2024 Dealpha. All rights reserved."}</p>
        </div>
      </footer>
    </div>
  );
};

// ============ ADMIN LANDING PAGE EDITOR ============
const AdminLandingPage = ({ store }) => {
  const [content, setContent] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadContent = async () => {
      try {
        const res = await api.adminGetLandingPage();
        setContent(res.data);
      } catch (e) {}
    };
    loadContent();
  }, []);

  const saveContent = async () => {
    setLoading(true);
    try {
      await api.adminUpdateLandingPage(content);
      alert("Landing page updated!");
    } catch (e) {
      alert("Failed to save");
    }
    setLoading(false);
  };

  const InputField = ({ label, field }) => (
    <div>
      <label className="block text-slate-400 text-sm mb-1">{label}</label>
      <input
        type="text"
        value={content[field] || ""}
        onChange={(e) => setContent({ ...content, [field]: e.target.value })}
        className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2"
      />
    </div>
  );

  const TextArea = ({ label, field }) => (
    <div>
      <label className="block text-slate-400 text-sm mb-1">{label}</label>
      <textarea
        value={content[field] || ""}
        onChange={(e) => setContent({ ...content, [field]: e.target.value })}
        className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2 h-20"
      />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Edit3 className="w-6 h-6 text-blue-400" />
          Edit Landing Page
        </h1>
        <button
          onClick={saveContent}
          disabled={loading}
          className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
        >
          {loading ? "Saving..." : "Save Changes"}
        </button>
      </div>

      {/* Hero Section */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4">Hero Section</h2>
        <div className="space-y-4">
          <InputField label="Title" field="hero_title" />
          <TextArea label="Subtitle" field="hero_subtitle" />
          <InputField label="CTA Button Text" field="hero_cta" />
        </div>
      </div>

      {/* Stats Section */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4">Stats Section</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <InputField label="Stat 1 Value" field="stat_1_value" />
          <InputField label="Stat 1 Label" field="stat_1_label" />
          <InputField label="Stat 2 Value" field="stat_2_value" />
          <InputField label="Stat 2 Label" field="stat_2_label" />
          <InputField label="Stat 3 Value" field="stat_3_value" />
          <InputField label="Stat 3 Label" field="stat_3_label" />
          <InputField label="Stat 4 Value" field="stat_4_value" />
          <InputField label="Stat 4 Label" field="stat_4_label" />
        </div>
      </div>

      {/* Features Section */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4">Features Section</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {[1,2,3,4,5,6].map(n => (
            <div key={n} className="space-y-2 p-4 bg-slate-700/30 rounded-lg">
              <h3 className="text-slate-300 font-medium">Feature {n}</h3>
              <InputField label="Title" field={`feature_${n}_title`} />
              <TextArea label="Description" field={`feature_${n}_desc`} />
            </div>
          ))}
        </div>
      </div>

      {/* Testimonials Section */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4">Testimonials</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {[1,2,3].map(n => (
            <div key={n} className="space-y-2 p-4 bg-slate-700/30 rounded-lg">
              <h3 className="text-slate-300 font-medium">Testimonial {n}</h3>
              <TextArea label="Quote" field={`testimonial_${n}_text`} />
              <InputField label="Author" field={`testimonial_${n}_author`} />
              <InputField label="Role" field={`testimonial_${n}_role`} />
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4">Footer</h2>
        <InputField label="Footer Text" field="footer_text" />
      </div>

      <button
        onClick={saveContent}
        disabled={loading}
        className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
      >
        {loading ? "Saving..." : "Save All Changes"}
      </button>
    </div>
  );
};

// ============ ADMIN RANKING SETTINGS PAGE ============
const AdminRankingsPage = ({ store }) => {
  const [settings, setSettings] = useState({
    bronze_min: 1,
    bronze_max: 5,
    silver_min: 6,
    silver_max: 15,
    gold_min: 16,
    gold_max: 30,
    platinum_min: 31,
    platinum_max: 50,
    diamond_min: 51,
    bronze_reward: 10,
    silver_reward: 25,
    gold_reward: 50,
    platinum_reward: 100,
    diamond_reward: 200,
    enabled: true,
    auto_distribute_rewards: true,
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      setLoading(true);
      try {
        const res = await api.adminGetRankingSettings();
        setSettings(res.data);
      } catch (error) {
        console.error("Error loading ranking settings:", error);
      }
      setLoading(false);
    };
    loadSettings();
  }, []);

  const saveSettings = async () => {
    setSaving(true);
    try {
      await api.adminUpdateRankingSettings(settings);
      alert("Ranking settings saved successfully!");
    } catch (error) {
      console.error("Error saving settings:", error);
      alert("Failed to save settings");
    }
    setSaving(false);
  };

  const tierColors = {
    bronze: "from-amber-700 to-amber-900",
    silver: "from-slate-400 to-slate-600",
    gold: "from-yellow-500 to-yellow-700",
    platinum: "from-cyan-400 to-cyan-600",
    diamond: "from-purple-500 to-pink-500",
  };

  const tierIcons = {
    bronze: "🥉",
    silver: "🥈",
    gold: "🥇",
    platinum: "💎",
    diamond: "👑",
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Trophy className="w-6 h-6 text-yellow-400" />
          Ranking Settings
        </h1>
        <button
          onClick={saveSettings}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
        >
          {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
          Save Settings
        </button>
      </div>

      {/* System Settings */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <Settings className="w-5 h-5 text-blue-400" />
          System Settings
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          <label className="flex items-center gap-3 p-4 bg-slate-700/50 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
              className="w-5 h-5 rounded border-slate-500 text-blue-600 focus:ring-blue-500"
            />
            <div>
              <p className="text-white font-medium">Enable Ranking System</p>
              <p className="text-slate-400 text-sm">Allow users to view and claim ranking rewards</p>
            </div>
          </label>
          <label className="flex items-center gap-3 p-4 bg-slate-700/50 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={settings.auto_distribute_rewards}
              onChange={(e) => setSettings({ ...settings, auto_distribute_rewards: e.target.checked })}
              className="w-5 h-5 rounded border-slate-500 text-blue-600 focus:ring-blue-500"
            />
            <div>
              <p className="text-white font-medium">Auto Distribute Rewards</p>
              <p className="text-slate-400 text-sm">Automatically credit rewards when tier is achieved</p>
            </div>
          </label>
        </div>
      </div>

      {/* Tier Configuration */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <Crown className="w-5 h-5 text-yellow-400" />
          Tier Configuration
        </h2>
        <p className="text-slate-400 text-sm mb-4">
          Set the minimum downline subscriptions required for each tier and the bonus reward amount.
        </p>

        <div className="space-y-4">
          {["bronze", "silver", "gold", "platinum", "diamond"].map((tier) => (
            <div
              key={tier}
              className={`p-4 rounded-xl bg-gradient-to-r ${tierColors[tier]} border border-white/10`}
            >
              <div className="flex items-center gap-3 mb-4">
                <span className="text-3xl">{tierIcons[tier]}</span>
                <h3 className="text-xl font-bold text-white uppercase">{tier}</h3>
              </div>
              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-white/70 text-sm mb-1">Min Subscriptions</label>
                  <input
                    type="number"
                    value={settings[`${tier}_min`]}
                    onChange={(e) => setSettings({ ...settings, [`${tier}_min`]: parseInt(e.target.value) || 0 })}
                    className="w-full bg-black/30 border border-white/20 text-white rounded-lg px-3 py-2"
                    min="0"
                  />
                </div>
                {tier !== "diamond" && (
                  <div>
                    <label className="block text-white/70 text-sm mb-1">Max Subscriptions</label>
                    <input
                      type="number"
                      value={settings[`${tier}_max`]}
                      onChange={(e) => setSettings({ ...settings, [`${tier}_max`]: parseInt(e.target.value) || 0 })}
                      className="w-full bg-black/30 border border-white/20 text-white rounded-lg px-3 py-2"
                      min="0"
                    />
                  </div>
                )}
                {tier === "diamond" && (
                  <div>
                    <label className="block text-white/70 text-sm mb-1">Max Subscriptions</label>
                    <input
                      type="text"
                      value="Unlimited"
                      disabled
                      className="w-full bg-black/30 border border-white/20 text-white/50 rounded-lg px-3 py-2"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-white/70 text-sm mb-1">Reward Amount ($)</label>
                  <input
                    type="number"
                    value={settings[`${tier}_reward`]}
                    onChange={(e) => setSettings({ ...settings, [`${tier}_reward`]: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-black/30 border border-white/20 text-white rounded-lg px-3 py-2"
                    min="0"
                    step="0.01"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Preview */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <Eye className="w-5 h-5 text-blue-400" />
          Current Configuration Preview
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="text-left py-2 px-3 text-slate-400 font-medium">Tier</th>
                <th className="text-left py-2 px-3 text-slate-400 font-medium">Subscriptions Required</th>
                <th className="text-left py-2 px-3 text-slate-400 font-medium">Reward</th>
              </tr>
            </thead>
            <tbody>
              {["bronze", "silver", "gold", "platinum", "diamond"].map((tier) => (
                <tr key={tier} className="border-b border-slate-700/50">
                  <td className="py-3 px-3">
                    <span className="flex items-center gap-2 text-white font-medium">
                      {tierIcons[tier]} {tier.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-300">
                    {settings[`${tier}_min`]} - {tier === "diamond" ? "∞" : settings[`${tier}_max`]} subscriptions
                  </td>
                  <td className="py-3 px-3 text-green-400 font-medium">
                    ${settings[`${tier}_reward`]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// Admin Subscriptions Page
const AdminSubscriptionsPage = ({ store }) => {
  const [subscriptions, setSubscriptions] = useState([]);
  const [payments, setPayments] = useState([]);
  const [commissionStats, setCommissionStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("subscriptions");
  const [statusFilter, setStatusFilter] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [subsRes, paymentsRes, statsRes] = await Promise.all([
        api.adminGetSubscriptions(statusFilter || undefined),
        api.adminGetSubscriptionPayments(statusFilter || undefined),
        api.adminGetCommissionStats()
      ]);
      setSubscriptions(subsRes.data.subscriptions || []);
      setPayments(paymentsRes.data.payments || []);
      setCommissionStats(statsRes.data);
    } catch (error) {
      console.error("Error loading subscription data:", error);
    }
    setLoading(false);
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const confirmPayment = async (paymentId) => {
    const txHash = prompt("Enter transaction hash:");
    if (!txHash) return;
    
    try {
      await api.adminConfirmSubscriptionPayment(paymentId, txHash);
      alert("Payment confirmed!");
      loadData();
    } catch (error) {
      alert("Error: " + (error.response?.data?.detail || error.message));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl">
            <Crown className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Subscription Management</h1>
            <p className="text-slate-400">Manage user subscriptions and payments</p>
          </div>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-700 text-white px-3 py-2 rounded-lg"
        >
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      {/* Commission Stats */}
      {commissionStats && (
        <div className="grid md:grid-cols-4 gap-4">
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <p className="text-slate-400 text-sm">Subscription Revenue</p>
            <p className="text-2xl font-bold text-green-400">${commissionStats.subscription_revenue}</p>
          </div>
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <p className="text-slate-400 text-sm">Sub. Commission Paid</p>
            <p className="text-2xl font-bold text-blue-400">${commissionStats.subscription_commission_paid}</p>
          </div>
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <p className="text-slate-400 text-sm">Pool Commission Paid</p>
            <p className="text-2xl font-bold text-purple-400">${commissionStats.pool_commission_paid}</p>
          </div>
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <p className="text-slate-400 text-sm">Total Commission</p>
            <p className="text-2xl font-bold text-yellow-400">${commissionStats.total_commission_paid}</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-700 pb-2">
        <button
          onClick={() => setActiveTab("subscriptions")}
          className={`px-4 py-2 rounded-t-lg ${activeTab === "subscriptions" ? "bg-slate-800 text-white" : "text-slate-400"}`}
        >
          Subscriptions ({subscriptions.length})
        </button>
        <button
          onClick={() => setActiveTab("payments")}
          className={`px-4 py-2 rounded-t-lg ${activeTab === "payments" ? "bg-slate-800 text-white" : "text-slate-400"}`}
        >
          Payments ({payments.length})
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
        </div>
      ) : activeTab === "subscriptions" ? (
        <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-700">
                <tr>
                  <th className="text-left p-4 text-slate-300">User</th>
                  <th className="text-left p-4 text-slate-300">Tier</th>
                  <th className="text-left p-4 text-slate-300">Status</th>
                  <th className="text-left p-4 text-slate-300">Price Paid</th>
                  <th className="text-left p-4 text-slate-300">Expires</th>
                  <th className="text-left p-4 text-slate-300">Trades Today</th>
                </tr>
              </thead>
              <tbody>
                {subscriptions.map((sub) => (
                  <tr key={sub.id} className="border-t border-slate-700 hover:bg-slate-700/50">
                    <td className="p-4">
                      <p className="text-white">{sub.user?.username || "Unknown"}</p>
                      <p className="text-slate-400 text-xs">{sub.user?.email}</p>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        sub.tier === "vip" ? "bg-yellow-500/20 text-yellow-400" :
                        sub.tier === "pro" ? "bg-purple-500/20 text-purple-400" :
                        sub.tier === "basic" ? "bg-blue-500/20 text-blue-400" :
                        "bg-slate-500/20 text-slate-400"
                      }`}>
                        {sub.tier?.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded text-xs ${
                        sub.status === "active" ? "bg-green-500/20 text-green-400" :
                        sub.status === "pending" ? "bg-yellow-500/20 text-yellow-400" :
                        "bg-red-500/20 text-red-400"
                      }`}>
                        {sub.status}
                      </span>
                    </td>
                    <td className="p-4 text-white">${sub.price_paid}</td>
                    <td className="p-4 text-slate-400">{sub.expires_at ? new Date(sub.expires_at).toLocaleDateString() : "—"}</td>
                    <td className="p-4 text-white">{sub.trades_today || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-700">
                <tr>
                  <th className="text-left p-4 text-slate-300">User</th>
                  <th className="text-left p-4 text-slate-300">Tier</th>
                  <th className="text-left p-4 text-slate-300">Amount</th>
                  <th className="text-left p-4 text-slate-300">Status</th>
                  <th className="text-left p-4 text-slate-300">TX Hash</th>
                  <th className="text-left p-4 text-slate-300">Commission</th>
                  <th className="text-left p-4 text-slate-300">Actions</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id} className="border-t border-slate-700 hover:bg-slate-700/50">
                    <td className="p-4 text-white">{payment.user_id?.slice(0, 8)}...</td>
                    <td className="p-4">
                      <span className="px-2 py-1 bg-blue-500/20 text-blue-400 rounded text-xs">{payment.tier}</span>
                    </td>
                    <td className="p-4 text-white">${payment.amount} {payment.currency}</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded text-xs ${
                        payment.status === "confirmed" ? "bg-green-500/20 text-green-400" :
                        "bg-yellow-500/20 text-yellow-400"
                      }`}>
                        {payment.status}
                      </span>
                    </td>
                    <td className="p-4 text-slate-400 font-mono text-xs">{payment.tx_hash?.slice(0, 16) || "—"}...</td>
                    <td className="p-4 text-green-400">${payment.commission_paid || 0}</td>
                    <td className="p-4">
                      {payment.status === "pending" && (
                        <button
                          onClick={() => confirmPayment(payment.id)}
                          className="px-3 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-xs"
                        >
                          Confirm
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// Admin Downloads Page
const AdminDownloadsPage = ({ store }) => {
  const [downloads, setDownloads] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDownloads = async () => {
      try {
        const res = await axios.get(`${API}/admin/downloads`, {
          headers: { Authorization: `Bearer ${store.token}` }
        });
        setDownloads(res.data.downloads || []);
      } catch (error) {
        console.error("Error loading downloads:", error);
      }
      setLoading(false);
    };
    loadDownloads();
  }, [store.token]);

  const handleDownload = (filename) => {
    const link = document.createElement("a");
    link.href = `${API}/admin/download/${filename}`;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Downloads</h1>
      </div>

      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <Rocket className="w-5 h-5 text-blue-400" />
          Available Downloads
        </h2>
        <p className="text-slate-400 text-sm mb-6">
          Download the complete source code and documentation for deployment.
        </p>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <RefreshCw className="w-6 h-6 text-blue-400 animate-spin" />
          </div>
        ) : downloads.length === 0 ? (
          <div className="text-center py-8">
            <AlertTriangle className="w-12 h-12 text-yellow-400 mx-auto mb-4" />
            <p className="text-slate-400">No download files available.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {downloads.map((file) => (
              <div
                key={file.name}
                className="bg-slate-700/50 rounded-xl p-5 border border-slate-600 hover:border-blue-500 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`p-3 rounded-xl ${
                      file.type === "zip" 
                        ? "bg-purple-500/20" 
                        : "bg-blue-500/20"
                    }`}>
                      {file.type === "zip" ? (
                        <Download className="w-6 h-6 text-purple-400" />
                      ) : (
                        <Edit3 className="w-6 h-6 text-blue-400" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-white font-medium">{file.name}</h3>
                      <p className="text-slate-400 text-sm">{file.size}</p>
                    </div>
                  </div>
                </div>
                <p className="text-slate-400 text-sm mb-4">
                  {file.type === "zip" 
                    ? "Complete source code package ready for deployment." 
                    : "Deployment guide with step-by-step instructions."}
                </p>
                <button
                  onClick={() => handleDownload(file.name)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium"
                >
                  <Download className="w-4 h-4" />
                  Download {file.type === "zip" ? "Source Code" : "Documentation"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Deployment Quick Guide */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <Globe className="w-5 h-5 text-green-400" />
          Quick Deployment Guide
        </h2>
        <div className="space-y-4 text-sm">
          <div className="flex items-start gap-3 p-3 bg-slate-700/50 rounded-lg">
            <span className="flex-shrink-0 w-6 h-6 flex items-center justify-center bg-blue-500/20 text-blue-400 rounded-full font-bold text-xs">1</span>
            <div>
              <p className="text-white font-medium">Download Files</p>
              <p className="text-slate-400">Download the source code ZIP and documentation above.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 p-3 bg-slate-700/50 rounded-lg">
            <span className="flex-shrink-0 w-6 h-6 flex items-center justify-center bg-blue-500/20 text-blue-400 rounded-full font-bold text-xs">2</span>
            <div>
              <p className="text-white font-medium">Set Up Environment</p>
              <p className="text-slate-400">Configure MongoDB, set environment variables for API keys.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 p-3 bg-slate-700/50 rounded-lg">
            <span className="flex-shrink-0 w-6 h-6 flex items-center justify-center bg-blue-500/20 text-blue-400 rounded-full font-bold text-xs">3</span>
            <div>
              <p className="text-white font-medium">Install Dependencies</p>
              <p className="text-slate-400">Run <code className="bg-slate-600 px-1 rounded">pip install -r requirements.txt</code> and <code className="bg-slate-600 px-1 rounded">yarn install</code>.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 p-3 bg-slate-700/50 rounded-lg">
            <span className="flex-shrink-0 w-6 h-6 flex items-center justify-center bg-blue-500/20 text-blue-400 rounded-full font-bold text-xs">4</span>
            <div>
              <p className="text-white font-medium">Start Services</p>
              <p className="text-slate-400">Start backend with <code className="bg-slate-600 px-1 rounded">uvicorn server:app</code> and frontend with <code className="bg-slate-600 px-1 rounded">yarn start</code>.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// CryptoTradingPage has been moved to /pages/CryptoTradingPage.jsx for better code organization

// Pool Trading Page
const PoolTradingPage = ({ store }) => {
  const [poolStats, setPoolStats] = useState(null);
  const [investments, setInvestments] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [signals, setSignals] = useState([]);
  const [poolTrades, setPoolTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [investAmount, setInvestAmount] = useState("");
  const [tradeMode, setTradeMode] = useState("pool");
  const [activeTab, setActiveTab] = useState("overview");
  const [livePrices, setLivePrices] = useState({});

  useEffect(() => {
    loadPoolData();
  }, [store.user?.id]);

  // Simulate live price movement for pool trades
  useEffect(() => {
    const interval = setInterval(() => {
      setLivePrices(prev => {
        const updated = { ...prev };
        Object.keys(updated).forEach(id => {
          const movement = (Math.random() - 0.5) * 0.002;
          updated[id] = updated[id] * (1 + movement);
        });
        return updated;
      });
    }, 1500);
    return () => clearInterval(interval);
  }, []);

  const loadPoolData = async () => {
    setLoading(true);
    try {
      const [statsRes, investRes, txRes, modeRes, signalsRes] = await Promise.all([
        axios.get(`${API}/pool/stats`),
        axios.get(`${API}/pool/investments/${store.user?.id}`),
        axios.get(`${API}/pool/transactions/${store.user?.id}?limit=20`),
        axios.get(`${API}/user/trade-mode/${store.user?.id}`),
        axios.get(`${API}/signals`).catch(() => ({ data: { signals: [] } }))
      ]);
      setPoolStats(statsRes.data);
      setInvestments(investRes.data.investments || []);
      setTransactions(txRes.data.transactions || []);
      setTradeMode(modeRes.data.mode || "pool");
      setSignals(signalsRes.data.signals || []);
      
      // Initialize simulated pool trades
      const mockTrades = (signalsRes.data.signals || []).slice(0, 5).map((s, i) => ({
        id: s.id,
        symbol: s.symbol,
        direction: s.direction,
        entry: s.entry,
        lot: 0.01,
        openTime: new Date(Date.now() - i * 3600000).toISOString()
      }));
      setPoolTrades(mockTrades);
      
      // Initialize live prices
      const prices = {};
      mockTrades.forEach(t => { prices[t.id] = t.entry; });
      setLivePrices(prices);
    } catch (error) {
      console.error("Error loading pool data:", error);
    }
    setLoading(false);
  };

  const handleInvest = async () => {
    const amount = parseFloat(investAmount);
    if (!amount || amount <= 0) {
      alert("Please enter a valid amount");
      return;
    }
    try {
      const res = await axios.post(`${API}/pool/invest?amount=${amount}`);
      alert(res.data.message);
      setInvestAmount("");
      loadPoolData();
    } catch (error) {
      alert(error.response?.data?.detail || "Investment failed");
    }
  };

  const handleWithdraw = async (investmentId) => {
    if (!window.confirm("Are you sure you want to withdraw this investment?")) return;
    try {
      const res = await axios.post(`${API}/pool/withdraw/${investmentId}`);
      alert(res.data.message);
      loadPoolData();
    } catch (error) {
      alert(error.response?.data?.detail || "Withdrawal failed");
    }
  };

  const handleModeChange = async (mode) => {
    try {
      await axios.put(`${API}/user/trade-mode/${store.user?.id}?mode=${mode}`);
      setTradeMode(mode);
    } catch (error) {
      alert("Failed to change trade mode");
    }
  };

  // Calculate P&L for pool trade
  const calculatePnL = (trade) => {
    const currentPrice = livePrices[trade.id] || trade.entry;
    const priceDiff = trade.direction === 'BUY' 
      ? currentPrice - trade.entry 
      : trade.entry - currentPrice;
    const pnl = priceDiff * (trade.lot || 0.01) * 100000;
    const pips = priceDiff * 10000;
    return { pnl, pips, currentPrice };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
      </div>
    );
  }

  const summary = investments.length > 0 ? {
    totalInvested: investments.reduce((sum, i) => sum + (i.capital || 0), 0),
    totalCurrent: investments.reduce((sum, i) => sum + (i.current_value || 0), 0),
    totalReturns: investments.reduce((sum, i) => sum + (i.total_returns || 0), 0)
  } : { totalInvested: 0, totalCurrent: 0, totalReturns: 0 };

  // Get today's earned percentage from transactions (only show after trade)
  const todayReturns = transactions.filter(t => {
    const txDate = new Date(t.created_at).toDateString();
    const today = new Date().toDateString();
    return t.type === 'return' && txDate === today;
  });
  const todayEarned = todayReturns.reduce((sum, t) => sum + t.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <PiggyBank className="w-6 h-6 text-green-400" />
            Pool Trading
          </h1>
          <p className="text-slate-400 mt-1">Earn daily returns on your pooled capital</p>
        </div>
        <button onClick={loadPoolData} className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Trade Mode Selector */}
      <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
        <h3 className="text-white font-medium mb-3">Select Trading Mode</h3>
        <div className="grid grid-cols-2 gap-4">
          <button onClick={() => handleModeChange("pool")} className={`p-4 rounded-xl border-2 transition-all ${tradeMode === "pool" ? "border-green-500 bg-green-500/10" : "border-slate-600 hover:border-slate-500"}`}>
            <PiggyBank className={`w-8 h-8 mx-auto mb-2 ${tradeMode === "pool" ? "text-green-400" : "text-slate-400"}`} />
            <p className={`font-medium ${tradeMode === "pool" ? "text-green-400" : "text-white"}`}>Pool Trading</p>
            <p className="text-slate-400 text-xs mt-1">Managed trading with daily returns</p>
          </button>
          <button onClick={() => handleModeChange("live")} className={`p-4 rounded-xl border-2 transition-all ${tradeMode === "live" ? "border-blue-500 bg-blue-500/10" : "border-slate-600 hover:border-slate-500"}`}>
            <BarChart3 className={`w-8 h-8 mx-auto mb-2 ${tradeMode === "live" ? "text-blue-400" : "text-slate-400"}`} />
            <p className={`font-medium ${tradeMode === "live" ? "text-blue-400" : "text-white"}`}>Live Trading</p>
            <p className="text-slate-400 text-xs mt-1">Real MT5 trading with signals</p>
          </button>
        </div>
      </div>

      {/* Stats Cards - No daily % shown, only after earnings */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-green-600 to-green-800 rounded-xl p-4 text-white">
          <div className="flex items-center gap-2 mb-2"><Wallet className="w-5 h-5" /><span className="text-white/70 text-sm">My Investment</span></div>
          <p className="text-2xl font-bold">${summary.totalInvested.toFixed(2)}</p>
        </div>
        <div className="bg-gradient-to-br from-blue-600 to-blue-800 rounded-xl p-4 text-white">
          <div className="flex items-center gap-2 mb-2"><TrendingUp className="w-5 h-5" /><span className="text-white/70 text-sm">Current Value</span></div>
          <p className="text-2xl font-bold">${summary.totalCurrent.toFixed(2)}</p>
        </div>
        <div className="bg-gradient-to-br from-purple-600 to-purple-800 rounded-xl p-4 text-white">
          <div className="flex items-center gap-2 mb-2"><DollarSign className="w-5 h-5" /><span className="text-white/70 text-sm">Total Returns</span></div>
          <p className="text-2xl font-bold">${summary.totalReturns.toFixed(2)}</p>
        </div>
        <div className="bg-gradient-to-br from-amber-600 to-amber-800 rounded-xl p-4 text-white">
          <div className="flex items-center gap-2 mb-2"><Percent className="w-5 h-5" /><span className="text-white/70 text-sm">Today's Earnings</span></div>
          <p className="text-2xl font-bold">${todayEarned.toFixed(2)}</p>
          {todayEarned > 0 && <p className="text-xs text-white/70 mt-1">From {todayReturns.length} trade(s)</p>}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-700 pb-2">
        {["signals", "trades", "invest", "history"].map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)} className={`px-4 py-2 rounded-lg font-medium transition-colors ${activeTab === tab ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-800"}`}>
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Signals Tab */}
      {activeTab === "signals" && (
        <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-white flex items-center gap-2">
              <Zap className="w-5 h-5 text-yellow-400" /> Pool Signals
            </h3>
            <span className="px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded-full animate-pulse">LIVE</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-400 text-xs border-b border-slate-600">
                  <th className="text-left py-2 px-2">#</th>
                  <th className="text-left py-2 px-2">Symbol</th>
                  <th className="text-left py-2 px-2">Direction</th>
                  <th className="text-right py-2 px-2">Entry</th>
                  <th className="text-right py-2 px-2">SL</th>
                  <th className="text-right py-2 px-2">TP</th>
                  <th className="text-right py-2 px-2">AI Score</th>
                </tr>
              </thead>
              <tbody>
                {signals.slice(0, 20).map((signal, idx) => (
                  <tr key={signal.id} className="border-b border-slate-700/30 hover:bg-slate-700/30">
                    <td className="py-2 px-2 text-slate-500 font-mono text-xs">{String(idx + 1).padStart(3, '0')}</td>
                    <td className="py-2 px-2 text-white font-medium">{signal.symbol}</td>
                    <td className="py-2 px-2">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${signal.direction === "BUY" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}>
                        {signal.direction}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-right text-white font-mono text-xs">{signal.entry?.toFixed(5)}</td>
                    <td className="py-2 px-2 text-right text-red-400 font-mono text-xs">{signal.stop_loss?.toFixed(5)}</td>
                    <td className="py-2 px-2 text-right text-green-400 font-mono text-xs">{signal.take_profit?.toFixed(5)}</td>
                    <td className="py-2 px-2 text-right">
                      <span className={`font-medium text-xs ${signal.ai_score >= 70 ? 'text-green-400' : signal.ai_score >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                        {signal.ai_score}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Live Trades Tab */}
      {activeTab === "trades" && (
        <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-white flex items-center gap-2">
              <Target className="w-5 h-5 text-green-400" /> Pool Live Trades
            </h3>
            <span className="text-slate-400 text-xs">Updates every 1.5s</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-400 text-xs border-b border-slate-600">
                  <th className="text-left py-2 px-2">#</th>
                  <th className="text-left py-2 px-2">Symbol</th>
                  <th className="text-left py-2 px-2">Dir</th>
                  <th className="text-right py-2 px-2">Entry</th>
                  <th className="text-right py-2 px-2">Current</th>
                  <th className="text-right py-2 px-2">Pips</th>
                  <th className="text-right py-2 px-2">P&L</th>
                  <th className="text-center py-2 px-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {poolTrades.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-8 text-center text-slate-400">No active pool trades</td>
                  </tr>
                ) : (
                  poolTrades.map((trade, idx) => {
                    const pnlData = calculatePnL(trade);
                    return (
                      <tr key={trade.id} className={`border-b border-slate-700/30 ${pnlData.pnl >= 0 ? 'bg-green-900/10' : 'bg-red-900/10'}`}>
                        <td className="py-2 px-2 text-slate-500 font-mono text-xs">{String(idx + 1).padStart(3, '0')}</td>
                        <td className="py-2 px-2 text-white font-medium">{trade.symbol}</td>
                        <td className="py-2 px-2">
                          <span className={`px-2 py-0.5 rounded text-xs font-medium ${trade.direction === "BUY" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}>
                            {trade.direction === "BUY" ? "↑ BUY" : "↓ SELL"}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right text-slate-400 font-mono text-xs">{trade.entry?.toFixed(5)}</td>
                        <td className={`py-2 px-2 text-right font-mono text-xs ${pnlData.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {pnlData.currentPrice?.toFixed(5)} {pnlData.pnl >= 0 ? '▲' : '▼'}
                        </td>
                        <td className={`py-2 px-2 text-right font-mono text-xs ${pnlData.pips >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {pnlData.pips >= 0 ? '+' : ''}{pnlData.pips?.toFixed(1)}
                        </td>
                        <td className={`py-2 px-2 text-right font-mono text-xs font-bold ${pnlData.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {pnlData.pnl >= 0 ? '+' : ''}${pnlData.pnl?.toFixed(2)}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <span className={`px-2 py-0.5 text-xs rounded-full ${pnlData.pnl >= 0 ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                            {pnlData.pnl >= 0 ? '🟢 PROFIT' : '🔴 LOSS'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invest Tab */}
      {activeTab === "invest" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-green-400" /> New Investment
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-slate-400 text-sm mb-2">Amount to Invest (USD)</label>
                <input type="number" value={investAmount} onChange={(e) => setInvestAmount(e.target.value)} placeholder={`Min: $${poolStats?.min_deposit || 100}`} className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-3" />
              </div>
              <div className="p-4 bg-slate-700/50 rounded-lg">
                <p className="text-slate-400 text-sm">Your capital will be traded by our expert pool managers. Daily returns are credited automatically.</p>
              </div>
              <button onClick={handleInvest} disabled={!investAmount || parseFloat(investAmount) < (poolStats?.min_deposit || 100)} className="w-full py-3 bg-green-600 hover:bg-green-700 disabled:bg-slate-600 text-white font-medium rounded-lg">
                Invest Now
              </button>
            </div>
          </div>
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-medium text-white mb-4">My Investments ({investments.length})</h3>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {investments.length === 0 ? (
                <p className="text-slate-400 text-center py-8">No active investments</p>
              ) : (
                investments.map((inv) => {
                  const isLocked = inv.lock_until && new Date(inv.lock_until) > new Date();
                  const profit = (inv.current_value || 0) - (inv.capital || 0);
                  return (
                    <div key={inv.id} className="p-4 bg-slate-700/50 rounded-xl">
                      <div className="flex justify-between items-start mb-3">
                        <div><p className="text-white font-medium">${(inv.capital || 0).toFixed(2)} invested</p></div>
                        <div className="text-right">
                          <p className="text-green-400 font-bold">${(inv.current_value || 0).toFixed(2)}</p>
                          <p className={`text-xs ${profit >= 0 ? "text-green-400" : "text-red-400"}`}>+{profit.toFixed(2)}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className={`text-xs ${isLocked ? "text-yellow-400" : "text-green-400"}`}>{isLocked ? `Locked until ${new Date(inv.lock_until).toLocaleDateString()}` : "Available"}</span>
                        <button onClick={() => handleWithdraw(inv.id)} disabled={isLocked} className={`px-3 py-1 text-xs rounded-lg ${isLocked ? "bg-slate-600 text-slate-400" : "bg-blue-600 text-white"}`}>Withdraw</button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* History Tab */}
      {activeTab === "history" && (
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h3 className="text-lg font-medium text-white mb-4">Transaction History</h3>
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {transactions.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No transactions yet</p>
            ) : (
              transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${tx.type === "deposit" ? "bg-green-500/20" : tx.type === "return" ? "bg-blue-500/20" : "bg-red-500/20"}`}>
                      {tx.type === "deposit" ? <Upload className="w-4 h-4 text-green-400" /> : 
                       tx.type === "return" ? <TrendingUp className="w-4 h-4 text-blue-400" /> : 
                       <Download className="w-4 h-4 text-red-400" />}
                    </div>
                    <div>
                      <p className="text-white font-medium capitalize">{tx.type}</p>
                      <p className="text-slate-400 text-xs">{tx.description}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold ${tx.type === "return" || tx.type === "deposit" ? "text-green-400" : "text-red-400"}`}>
                      {tx.type === "return" || tx.type === "deposit" ? "+" : "-"}${Math.abs(tx.amount).toFixed(2)}
                    </p>
                    <p className="text-slate-500 text-xs">{new Date(tx.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// Admin Site Settings Page
const AdminSiteSettingsPage = ({ store }) => {
  const [settings, setSettings] = useState(null);
  const [overallStats, setOverallStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("basic");

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [siteRes, statsRes] = await Promise.all([
        axios.get(`${API}/admin/site/settings`),
        axios.get(`${API}/stats/overall-win-rate`)
      ]);
      setSettings(siteRes.data);
      setOverallStats(statsRes.data);
    } catch (error) { 
      console.error("Error loading site settings:", error);
      // Set defaults if not found
      setSettings({
        site_name: "Dealpha",
        site_tagline: "Smart Money Trading Platform",
        meta_title: "Dealpha - AI Trading Platform"
      });
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const params = new URLSearchParams();
      Object.entries(settings).forEach(([key, value]) => {
        if (key !== "id" && key !== "updated_at" && value !== undefined && value !== null) {
          params.append(key, value);
        }
      });
      await axios.put(`${API}/admin/site/settings?${params.toString()}`);
      alert("Site settings saved!");
      loadData();
    } catch (error) { 
      alert("Failed to save settings: " + (error.response?.data?.detail || error.message)); 
    }
    setSaving(false);
  };

  const updateSetting = (key, value) => setSettings(prev => ({ ...prev, [key]: value }));

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Globe className="w-6 h-6 text-blue-400" />
            Site Settings
          </h1>
          <p className="text-slate-400 mt-1">Configure site name, SEO, and global settings</p>
        </div>
        <button 
          onClick={handleSave} 
          disabled={saving} 
          className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg"
        >
          {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} 
          Save Settings
        </button>
      </div>

      {/* Overall Win Rate Stats */}
      {overallStats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-green-600 to-green-800 rounded-xl p-4">
            <p className="text-green-200 text-sm">Overall Win Rate</p>
            <p className="text-2xl font-bold text-white">{overallStats.overall_win_rate}%</p>
          </div>
          <div className="bg-gradient-to-br from-blue-600 to-blue-800 rounded-xl p-4">
            <p className="text-blue-200 text-sm">Total Trades</p>
            <p className="text-2xl font-bold text-white">{overallStats.total_trades}</p>
          </div>
          <div className="bg-gradient-to-br from-purple-600 to-purple-800 rounded-xl p-4">
            <p className="text-purple-200 text-sm">Unique Traders</p>
            <p className="text-2xl font-bold text-white">{overallStats.unique_traders}</p>
          </div>
          <div className={`rounded-xl p-4 ${overallStats.net_platform_pnl >= 0 ? 'bg-gradient-to-br from-emerald-600 to-emerald-800' : 'bg-gradient-to-br from-red-600 to-red-800'}`}>
            <p className={`text-sm ${overallStats.net_platform_pnl >= 0 ? 'text-emerald-200' : 'text-red-200'}`}>Net Platform P&L</p>
            <p className="text-2xl font-bold text-white">${overallStats.net_platform_pnl?.toFixed(2) || 0}</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-700">
        {[
          { id: "basic", label: "Basic Info", icon: Edit3 },
          { id: "seo", label: "SEO Settings", icon: Globe },
          { id: "social", label: "Social Links", icon: Link },
          { id: "features", label: "Features", icon: Settings }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-3 transition-colors ${
              activeTab === tab.id 
                ? "text-white border-b-2 border-blue-500" 
                : "text-slate-400 hover:text-white"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Basic Info Tab */}
      {activeTab === "basic" && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-medium text-white mb-4">Site Identity</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-slate-400 text-sm mb-2">Site Name</label>
                <input
                  type="text"
                  value={settings?.site_name || ""}
                  onChange={(e) => updateSetting("site_name", e.target.value)}
                  placeholder="Dealpha"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-sm mb-2">Tagline</label>
                <input
                  type="text"
                  value={settings?.site_tagline || ""}
                  onChange={(e) => updateSetting("site_tagline", e.target.value)}
                  placeholder="Smart Money Trading Platform"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-sm mb-2">Site Description</label>
                <textarea
                  value={settings?.site_description || ""}
                  onChange={(e) => updateSetting("site_description", e.target.value)}
                  rows={3}
                  placeholder="AI-powered trading platform..."
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
            </div>
          </div>

          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-medium text-white mb-4">Contact Information</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-slate-400 text-sm mb-2">Contact Email</label>
                <input
                  type="email"
                  value={settings?.contact_email || ""}
                  onChange={(e) => updateSetting("contact_email", e.target.value)}
                  placeholder="support@dealpha.com"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-sm mb-2">Support Email</label>
                <input
                  type="email"
                  value={settings?.support_email || ""}
                  onChange={(e) => updateSetting("support_email", e.target.value)}
                  placeholder="help@dealpha.com"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-sm mb-2">Company Name</label>
                <input
                  type="text"
                  value={settings?.company_name || ""}
                  onChange={(e) => updateSetting("company_name", e.target.value)}
                  placeholder="Dealpha Trading Ltd"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-sm mb-2">Company Phone</label>
                <input
                  type="text"
                  value={settings?.company_phone || ""}
                  onChange={(e) => updateSetting("company_phone", e.target.value)}
                  placeholder="+1 234 567 890"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SEO Tab */}
      {activeTab === "seo" && (
        <div className="space-y-6">
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-medium text-white mb-4">SEO Settings</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-slate-400 text-sm mb-2">Meta Title</label>
                <input
                  type="text"
                  value={settings?.meta_title || ""}
                  onChange={(e) => updateSetting("meta_title", e.target.value)}
                  placeholder="Dealpha - AI Trading Platform"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
                <p className="text-slate-500 text-xs mt-1">Recommended: 50-60 characters</p>
              </div>
              <div>
                <label className="block text-slate-400 text-sm mb-2">Meta Description</label>
                <textarea
                  value={settings?.meta_description || ""}
                  onChange={(e) => updateSetting("meta_description", e.target.value)}
                  rows={3}
                  placeholder="Advanced trading platform featuring SMC analysis..."
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
                <p className="text-slate-500 text-xs mt-1">Recommended: 150-160 characters</p>
              </div>
              <div>
                <label className="block text-slate-400 text-sm mb-2">Meta Keywords</label>
                <input
                  type="text"
                  value={settings?.meta_keywords || ""}
                  onChange={(e) => updateSetting("meta_keywords", e.target.value)}
                  placeholder="trading, forex, crypto, smc, smart money"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-sm mb-2">OG Image URL</label>
                <input
                  type="url"
                  value={settings?.og_image || ""}
                  onChange={(e) => updateSetting("og_image", e.target.value)}
                  placeholder="https://yoursite.com/og-image.png"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
            </div>
          </div>

          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-medium text-white mb-4">Analytics</h3>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-400 text-sm mb-2">Google Analytics ID</label>
                <input
                  type="text"
                  value={settings?.google_analytics_id || ""}
                  onChange={(e) => updateSetting("google_analytics_id", e.target.value)}
                  placeholder="G-XXXXXXXXXX"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-sm mb-2">Facebook Pixel ID</label>
                <input
                  type="text"
                  value={settings?.facebook_pixel_id || ""}
                  onChange={(e) => updateSetting("facebook_pixel_id", e.target.value)}
                  placeholder="XXXXXXXXXXXXXXXX"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Social Links Tab */}
      {activeTab === "social" && (
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h3 className="text-lg font-medium text-white mb-4">Social Media Links</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-400 text-sm mb-2">Twitter/X URL</label>
              <input
                type="url"
                value={settings?.twitter_url || ""}
                onChange={(e) => updateSetting("twitter_url", e.target.value)}
                placeholder="https://twitter.com/yourhandle"
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-2">Telegram URL</label>
              <input
                type="url"
                value={settings?.telegram_url || ""}
                onChange={(e) => updateSetting("telegram_url", e.target.value)}
                placeholder="https://t.me/yourchannel"
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-2">Discord URL</label>
              <input
                type="url"
                value={settings?.discord_url || ""}
                onChange={(e) => updateSetting("discord_url", e.target.value)}
                placeholder="https://discord.gg/yourserver"
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-2">YouTube URL</label>
              <input
                type="url"
                value={settings?.youtube_url || ""}
                onChange={(e) => updateSetting("youtube_url", e.target.value)}
                placeholder="https://youtube.com/@yourchannel"
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              />
            </div>
          </div>
        </div>
      )}

      {/* Features Tab */}
      {activeTab === "features" && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-medium text-white mb-4">Feature Toggles</h3>
            <div className="space-y-3">
              {[
                { key: "enable_registration", label: "Enable Registration", desc: "Allow new users to sign up" },
                { key: "enable_referrals", label: "Enable Referrals", desc: "Referral system active" },
                { key: "enable_pool_trading", label: "Enable Pool Trading", desc: "Pool trading feature" },
                { key: "enable_crypto_trading", label: "Enable Crypto Trading", desc: "Crypto trading feature" },
                { key: "enable_copy_trading", label: "Enable Copy Trading", desc: "Copy trading feature" }
              ].map(feature => (
                <label key={feature.key} className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg cursor-pointer hover:bg-slate-700">
                  <div>
                    <span className="text-white">{feature.label}</span>
                    <p className="text-slate-400 text-xs">{feature.desc}</p>
                  </div>
                  <input 
                    type="checkbox" 
                    checked={settings?.[feature.key] !== false} 
                    onChange={(e) => updateSetting(feature.key, e.target.checked)} 
                    className="w-5 h-5 rounded" 
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-medium text-white mb-4">Maintenance Mode</h3>
            <div className="space-y-4">
              <label className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg cursor-pointer">
                <div>
                  <span className="text-white">Maintenance Mode</span>
                  <p className="text-slate-400 text-xs">Show maintenance page to users</p>
                </div>
                <input 
                  type="checkbox" 
                  checked={settings?.maintenance_mode || false} 
                  onChange={(e) => updateSetting("maintenance_mode", e.target.checked)} 
                  className="w-5 h-5 rounded" 
                />
              </label>
              <div>
                <label className="block text-slate-400 text-sm mb-2">Maintenance Message</label>
                <textarea
                  value={settings?.maintenance_message || ""}
                  onChange={(e) => updateSetting("maintenance_message", e.target.value)}
                  rows={3}
                  placeholder="We're performing scheduled maintenance..."
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
            </div>

            <h3 className="text-lg font-medium text-white mb-4 mt-6">Legal Pages</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-slate-400 text-sm mb-2">Terms URL</label>
                <input
                  type="text"
                  value={settings?.terms_url || ""}
                  onChange={(e) => updateSetting("terms_url", e.target.value)}
                  placeholder="/terms"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-sm mb-2">Privacy URL</label>
                <input
                  type="text"
                  value={settings?.privacy_url || ""}
                  onChange={(e) => updateSetting("privacy_url", e.target.value)}
                  placeholder="/privacy"
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-sm mb-2">Risk Disclaimer</label>
                <textarea
                  value={settings?.risk_disclaimer || ""}
                  onChange={(e) => updateSetting("risk_disclaimer", e.target.value)}
                  rows={3}
                  placeholder="Trading involves significant risk..."
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Admin Pool Settings Page
const AdminPoolSettingsPage = ({ store }) => {
  const [settings, setSettings] = useState(null);
  const [yearlyOverview, setYearlyOverview] = useState(null);
  const [monthlyCalendar, setMonthlyCalendar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("monthly");
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  
  const monthNames = ["January", "February", "March", "April", "May", "June", 
                      "July", "August", "September", "October", "November", "December"];
  const monthKeys = ["january", "february", "march", "april", "may", "june",
                     "july", "august", "september", "october", "november", "december"];
  const dayNames = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

  useEffect(() => { loadAllData(); }, []);
  
  useEffect(() => { loadMonthlyCalendar(); }, [selectedMonth]);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [settingsRes, yearlyRes] = await Promise.all([
        axios.get(`${API}/pool/settings`),
        axios.get(`${API}/pool/yearly-overview`)
      ]);
      setSettings(settingsRes.data);
      setYearlyOverview(yearlyRes.data);
      await loadMonthlyCalendar();
    } catch (error) { console.error("Error loading pool settings:", error); }
    setLoading(false);
  };

  const loadMonthlyCalendar = async () => {
    try {
      const res = await axios.get(`${API}/pool/monthly-calendar?month=${selectedMonth}`);
      setMonthlyCalendar(res.data);
    } catch (error) { console.error("Error loading calendar:", error); }
  };

  const handleSaveMonthlyTargets = async () => {
    setSaving(true);
    try {
      const params = new URLSearchParams();
      monthKeys.forEach((key) => {
        if (settings?.[`${key}_percent`] !== undefined) {
          params.append(`${key}_percent`, settings[`${key}_percent`]);
        }
      });
      if (settings?.volatility_factor !== undefined) params.append("volatility_factor", settings.volatility_factor);
      if (settings?.weekend_reduction !== undefined) params.append("weekend_reduction", settings.weekend_reduction);
      if (settings?.use_monthly_targets !== undefined) params.append("use_monthly_targets", settings.use_monthly_targets);
      
      await axios.put(`${API}/admin/pool/monthly-targets?${params.toString()}`);
      alert("Monthly targets saved! AI will recalculate daily distributions.");
      loadAllData();
    } catch (error) { alert("Failed to save settings"); }
    setSaving(false);
  };

  const handleSavePoolRules = async () => {
    setSaving(true);
    try {
      const params = new URLSearchParams();
      const ruleKeys = ["min_deposit", "max_deposit", "max_pool_capacity", "lock_period_days", 
                        "withdrawal_fee_percent", "compound_returns", "pool_active", "pool_paused"];
      ruleKeys.forEach((key) => {
        if (settings?.[key] !== undefined) params.append(key, settings[key]);
      });
      await axios.put(`${API}/admin/pool/settings?${params.toString()}`);
      alert("Pool rules saved!");
      loadAllData();
    } catch (error) { alert("Failed to save settings"); }
    setSaving(false);
  };

  const handleCalculateReturns = async () => {
    if (!window.confirm("Calculate daily returns for all investments?")) return;
    try {
      const res = await axios.post(`${API}/pool/calculate-returns`);
      alert(`Processed: ${res.data.processed_investments} investments\nTotal paid: $${res.data.total_returns_paid?.toFixed(2) || 0}`);
    } catch (error) { alert("Failed to calculate returns"); }
  };

  const updateSetting = (key, value) => setSettings(prev => ({ ...prev, [key]: value }));

  const getMonthColor = (percent) => {
    if (percent >= 25) return "from-green-500 to-emerald-600";
    if (percent >= 20) return "from-blue-500 to-indigo-600";
    if (percent >= 15) return "from-purple-500 to-violet-600";
    return "from-orange-500 to-amber-600";
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
    </div>
  );

  const totalYearly = monthKeys.reduce((sum, key) => sum + (settings?.[`${key}_percent`] || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <PiggyBank className="w-6 h-6 text-blue-400" /> 
            Pool Trading Settings
          </h1>
          <p className="text-slate-400 mt-1">Set monthly profit targets • AI calculates daily distributions</p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleCalculateReturns} className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg">
            <DollarSign className="w-4 h-4" /> Calculate Returns
          </button>
        </div>
      </div>

      {/* Status Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-blue-600 to-blue-800 rounded-xl p-4">
          <p className="text-blue-200 text-sm">Pool Total</p>
          <p className="text-2xl font-bold text-white">${(settings?.current_pool_total || 0).toLocaleString()}</p>
        </div>
        <div className="bg-gradient-to-br from-green-600 to-green-800 rounded-xl p-4">
          <p className="text-green-200 text-sm">Yearly Target</p>
          <p className="text-2xl font-bold text-white">{totalYearly.toFixed(1)}%</p>
        </div>
        <div className="bg-gradient-to-br from-purple-600 to-purple-800 rounded-xl p-4">
          <p className="text-purple-200 text-sm">Today's Target</p>
          <p className="text-2xl font-bold text-white">{monthlyCalendar?.today_target?.toFixed(2) || 0}%</p>
        </div>
        <div className={`rounded-xl p-4 ${settings?.pool_active && !settings?.pool_paused ? 'bg-gradient-to-br from-emerald-600 to-emerald-800' : 'bg-gradient-to-br from-red-600 to-red-800'}`}>
          <p className={`text-sm ${settings?.pool_active && !settings?.pool_paused ? 'text-emerald-200' : 'text-red-200'}`}>Status</p>
          <p className="text-2xl font-bold text-white">{settings?.pool_active && !settings?.pool_paused ? 'ACTIVE' : 'PAUSED'}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-700">
        {[
          { id: "monthly", label: "Monthly Targets", icon: Calendar },
          { id: "calendar", label: "Daily Calendar", icon: BarChart3 },
          { id: "rules", label: "Pool Rules", icon: Settings }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-3 transition-colors ${
              activeTab === tab.id 
                ? "text-white border-b-2 border-blue-500" 
                : "text-slate-400 hover:text-white"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Monthly Targets Tab */}
      {activeTab === "monthly" && (
        <div className="space-y-6">
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-medium text-white">Monthly Profit Targets</h3>
                <p className="text-slate-400 text-sm">Set target returns for each month. AI will distribute into daily variable percentages.</p>
              </div>
              <button onClick={handleSaveMonthlyTargets} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg">
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Save Targets
              </button>
            </div>

            {/* Monthly Cards Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-6">
              {monthNames.map((month, idx) => {
                const key = monthKeys[idx];
                const percent = settings?.[`${key}_percent`] || 0;
                const isCurrent = idx === new Date().getMonth();
                
                return (
                  <div 
                    key={month}
                    className={`relative overflow-hidden rounded-xl p-4 ${
                      isCurrent ? 'ring-2 ring-yellow-400' : ''
                    }`}
                  >
                    <div className={`absolute inset-0 bg-gradient-to-br ${getMonthColor(percent)} opacity-20`} />
                    <div className="relative">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-white font-medium">{month}</span>
                        {isCurrent && <span className="px-2 py-0.5 bg-yellow-500/20 text-yellow-400 text-xs rounded">NOW</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          value={percent}
                          onChange={(e) => updateSetting(`${key}_percent`, parseFloat(e.target.value) || 0)}
                          className="w-20 bg-slate-700/50 border border-slate-600 text-white text-lg font-bold rounded-lg px-2 py-1 text-center"
                        />
                        <span className="text-white text-lg">%</span>
                      </div>
                      <div className="mt-2 h-2 bg-slate-700/50 rounded-full overflow-hidden">
                        <div 
                          className={`h-full bg-gradient-to-r ${getMonthColor(percent)} transition-all`}
                          style={{ width: `${Math.min(percent * 4, 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Summary */}
            <div className="grid md:grid-cols-3 gap-4">
              <div className="bg-slate-700/50 rounded-xl p-4">
                <p className="text-slate-400 text-sm mb-1">Total Yearly Return</p>
                <p className="text-3xl font-bold text-white">{totalYearly.toFixed(1)}%</p>
                <p className="text-slate-400 text-xs mt-1">Avg: {(totalYearly / 12).toFixed(1)}% per month</p>
              </div>
              <div className="bg-slate-700/50 rounded-xl p-4">
                <p className="text-slate-400 text-sm mb-1">Volatility Factor</p>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={settings?.volatility_factor || 0.3}
                  onChange={(e) => updateSetting("volatility_factor", parseFloat(e.target.value))}
                  className="w-full mt-2"
                />
                <p className="text-white text-center">{((settings?.volatility_factor || 0.3) * 100).toFixed(0)}%</p>
                <p className="text-slate-400 text-xs text-center">Daily variance range</p>
              </div>
              <div className="bg-slate-700/50 rounded-xl p-4">
                <p className="text-slate-400 text-sm mb-1">Weekend Reduction</p>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={settings?.weekend_reduction || 0.5}
                  onChange={(e) => updateSetting("weekend_reduction", parseFloat(e.target.value))}
                  className="w-full mt-2"
                />
                <p className="text-white text-center">{((settings?.weekend_reduction || 0.5) * 100).toFixed(0)}%</p>
                <p className="text-slate-400 text-xs text-center">Weekend vs weekday returns</p>
              </div>
            </div>
          </div>

          {/* AI Explanation */}
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-blue-400 mt-0.5" />
              <div>
                <p className="text-blue-400 font-medium">How AI Distributes Monthly Targets</p>
                <ul className="text-slate-400 text-sm mt-2 space-y-1">
                  <li>• <strong>Tuesday-Thursday</strong>: Higher returns (peak institutional trading)</li>
                  <li>• <strong>Monday & Friday</strong>: Moderate returns (market finding direction)</li>
                  <li>• <strong>Weekends</strong>: Reduced returns based on weekend factor</li>
                  <li>• <strong>Volatility</strong>: Adds natural variation to daily targets</li>
                  <li>• <strong>SMC Engine</strong>: Executes trades to achieve daily targets</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Daily Calendar Tab */}
      {activeTab === "calendar" && (
        <div className="space-y-6">
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-medium text-white">Daily Profit Calendar</h3>
                <p className="text-slate-400 text-sm">AI-calculated daily targets for {monthlyCalendar?.month_name || ''}</p>
              </div>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                className="bg-slate-700 text-white px-4 py-2 rounded-lg"
              >
                {monthNames.map((month, idx) => (
                  <option key={month} value={idx + 1}>{month}</option>
                ))}
              </select>
            </div>

            {/* Month Summary */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-slate-700/50 rounded-lg p-3">
                <p className="text-slate-400 text-xs">Monthly Target</p>
                <p className="text-xl font-bold text-white">{monthlyCalendar?.monthly_target || 0}%</p>
              </div>
              <div className="bg-slate-700/50 rounded-lg p-3">
                <p className="text-slate-400 text-xs">Base Daily Rate</p>
                <p className="text-xl font-bold text-blue-400">{monthlyCalendar?.base_daily_rate?.toFixed(3) || 0}%</p>
              </div>
              <div className="bg-slate-700/50 rounded-lg p-3">
                <p className="text-slate-400 text-xs">Today's Target</p>
                <p className="text-xl font-bold text-green-400">{monthlyCalendar?.today_target?.toFixed(3) || 0}%</p>
              </div>
              <div className="bg-slate-700/50 rounded-lg p-3">
                <p className="text-slate-400 text-xs">Trading Days</p>
                <p className="text-xl font-bold text-white">{monthlyCalendar?.weekdays || 0} weekdays</p>
              </div>
            </div>

            {/* Calendar Grid */}
            <div className="overflow-x-auto">
              <div className="grid grid-cols-7 gap-1 min-w-[600px]">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
                  <div key={day} className="text-center text-slate-400 text-sm py-2 font-medium">{day}</div>
                ))}
                
                {/* Empty cells for days before month starts */}
                {monthlyCalendar?.daily_targets && (() => {
                  const firstDay = new Date(monthlyCalendar.year, monthlyCalendar.month - 1, 1).getDay();
                  const cells = [];
                  for (let i = 0; i < firstDay; i++) {
                    cells.push(<div key={`empty-${i}`} className="p-2" />);
                  }
                  return cells;
                })()}
                
                {/* Day cells */}
                {monthlyCalendar?.daily_targets && Object.entries(monthlyCalendar.daily_targets).map(([day, target]) => {
                  const isToday = parseInt(day) === monthlyCalendar.today_date && monthlyCalendar.month === new Date().getMonth() + 1;
                  const d = new Date(monthlyCalendar.year, monthlyCalendar.month - 1, parseInt(day));
                  const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                  
                  return (
                    <div 
                      key={day}
                      className={`p-2 rounded-lg text-center transition-all ${
                        isToday 
                          ? 'bg-blue-600 ring-2 ring-blue-400' 
                          : isWeekend 
                            ? 'bg-slate-700/30' 
                            : 'bg-slate-700/50 hover:bg-slate-700'
                      }`}
                    >
                      <div className={`text-xs ${isToday ? 'text-blue-200' : 'text-slate-400'}`}>{day}</div>
                      <div className={`text-sm font-bold ${
                        isToday ? 'text-white' : target >= 0.8 ? 'text-green-400' : target >= 0.5 ? 'text-yellow-400' : 'text-slate-400'
                      }`}>
                        {target.toFixed(2)}%
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Weekly Totals */}
            {monthlyCalendar?.weekly_totals && (
              <div className="mt-6">
                <h4 className="text-white font-medium mb-3">Weekly Breakdown</h4>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  {Object.entries(monthlyCalendar.weekly_totals).map(([week, total]) => (
                    <div key={week} className="bg-slate-700/50 rounded-lg p-3">
                      <p className="text-slate-400 text-xs">{week}</p>
                      <p className="text-lg font-bold text-white">{total}%</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pool Rules Tab */}
      {activeTab === "rules" && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button onClick={handleSavePoolRules} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg">
              {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Save Rules
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Status */}
            <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
              <h3 className="text-lg font-medium text-white mb-4">Pool Status</h3>
              <div className="space-y-4">
                <label className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg cursor-pointer">
                  <span className="text-white">Pool Active</span>
                  <input type="checkbox" checked={settings?.pool_active || false} onChange={(e) => updateSetting("pool_active", e.target.checked)} className="w-5 h-5 rounded" />
                </label>
                <label className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg cursor-pointer">
                  <span className="text-white">Pool Paused</span>
                  <input type="checkbox" checked={settings?.pool_paused || false} onChange={(e) => updateSetting("pool_paused", e.target.checked)} className="w-5 h-5 rounded" />
                </label>
                <label className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg cursor-pointer">
                  <span className="text-white">Use Monthly Targets</span>
                  <input type="checkbox" checked={settings?.use_monthly_targets !== false} onChange={(e) => updateSetting("use_monthly_targets", e.target.checked)} className="w-5 h-5 rounded" />
                </label>
                <label className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg cursor-pointer">
                  <span className="text-white">Compound Returns</span>
                  <input type="checkbox" checked={settings?.compound_returns || false} onChange={(e) => updateSetting("compound_returns", e.target.checked)} className="w-5 h-5 rounded" />
                </label>
              </div>
            </div>

            {/* Deposit Limits */}
            <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
              <h3 className="text-lg font-medium text-white mb-4">Deposit Limits</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-slate-400 text-sm mb-2">Minimum Deposit ($)</label>
                  <input type="number" value={settings?.min_deposit || 100} onChange={(e) => updateSetting("min_deposit", parseFloat(e.target.value) || 0)} className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2" />
                </div>
                <div>
                  <label className="block text-slate-400 text-sm mb-2">Maximum Deposit ($)</label>
                  <input type="number" value={settings?.max_deposit || 100000} onChange={(e) => updateSetting("max_deposit", parseFloat(e.target.value) || 0)} className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2" />
                </div>
                <div>
                  <label className="block text-slate-400 text-sm mb-2">Max Pool Capacity ($)</label>
                  <input type="number" value={settings?.max_pool_capacity || 1000000} onChange={(e) => updateSetting("max_pool_capacity", parseFloat(e.target.value) || 0)} className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2" />
                </div>
              </div>
            </div>

            {/* Withdrawal Rules */}
            <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
              <h3 className="text-lg font-medium text-white mb-4">Withdrawal Rules</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-slate-400 text-sm mb-2">Lock Period (Days)</label>
                  <input type="number" value={settings?.lock_period_days || 7} onChange={(e) => updateSetting("lock_period_days", parseInt(e.target.value) || 0)} className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2" />
                </div>
                <div>
                  <label className="block text-slate-400 text-sm mb-2">Withdrawal Fee (%)</label>
                  <input type="number" step="0.1" value={settings?.withdrawal_fee_percent || 2} onChange={(e) => updateSetting("withdrawal_fee_percent", parseFloat(e.target.value) || 0)} className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2" />
                </div>
              </div>
            </div>

            {/* Capacity */}
            <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
              <h3 className="text-lg font-medium text-white mb-4">Pool Capacity</h3>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-400">Current Total</span>
                    <span className="text-white">${(settings?.current_pool_total || 0).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-400">Max Capacity</span>
                    <span className="text-white">${(settings?.max_pool_capacity || 1000000).toLocaleString()}</span>
                  </div>
                  <div className="h-4 bg-slate-700 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                      style={{ width: `${Math.min((settings?.current_pool_total || 0) / (settings?.max_pool_capacity || 1000000) * 100, 100)}%` }}
                    />
                  </div>
                  <p className="text-slate-400 text-xs mt-2 text-center">
                    {((settings?.current_pool_total || 0) / (settings?.max_pool_capacity || 1000000) * 100).toFixed(1)}% filled
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
