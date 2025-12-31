import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

// Token management
export const getToken = () => localStorage.getItem('dealpha_token');
export const setToken = (token) => localStorage.setItem('dealpha_token', token);
export const removeToken = () => localStorage.removeItem('dealpha_token');

// Axios interceptor for auth
axios.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// API Functions
export const api = {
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
  requestWithdrawal: (data) => axios.post(`${API}/withdrawals/request`, null, { params: data }),
  submitDeposit: (data) => axios.post(`${API}/deposits/submit`, null, { params: data }),
  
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
  
  // Site Settings
  getSiteSettings: () => axios.get(`${API}/site/settings`),
  adminGetSiteSettings: () => axios.get(`${API}/admin/site/settings`),
  adminUpdateSiteSettings: (params) => axios.put(`${API}/admin/site/settings`, null, { params }),
  
  // Pool Trading
  getPoolSettings: () => axios.get(`${API}/pool/settings`),
  adminGetPoolSettings: () => axios.get(`${API}/admin/pool/settings`),
  adminUpdatePoolSettings: (params) => axios.put(`${API}/admin/pool/settings`, null, { params }),
  getPoolStats: () => axios.get(`${API}/pool/stats`),
  getMyPoolInvestment: () => axios.get(`${API}/pool/my-investment`),
  investInPool: (amount) => axios.post(`${API}/pool/invest?amount=${amount}`),
  withdrawFromPool: (amount) => axios.post(`${API}/pool/withdraw?amount=${amount}`),
  
  // Downloads
  adminGetDownloads: () => axios.get(`${API}/admin/downloads`),
  adminCreateDownload: (params) => axios.post(`${API}/admin/downloads`, null, { params }),
  adminUpdateDownload: (id, params) => axios.put(`${API}/admin/downloads/${id}`, null, { params }),
  adminDeleteDownload: (id) => axios.delete(`${API}/admin/downloads/${id}`),
  getDownloads: () => axios.get(`${API}/downloads`),
};

export default api;
