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
    axios.post(`${API}/auth/signup?username=${username}&email=${email}&password=${password}${referredBy ? `&referred_by=${referredBy}` : ''}`),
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
    axios.get(`${API}/trades${userId ? `?user_id=${userId}` : ''}`),
  createTrade: (data) =>
    axios.post(`${API}/trades`, null, { params: data }),
  closeTrade: (tradeId, closePrice) =>
    axios.post(`${API}/trades/${tradeId}/close?close_price=${closePrice}`),
  
  // Users
  getUsers: () => axios.get(`${API}/users`),
  createUser: (username, email, referredBy) =>
    axios.post(`${API}/users?username=${username}&email=${email}${referredBy ? `&referred_by=${referredBy}` : ''}`),
  
  // Wallet
  getWallet: (userId) => axios.get(`${API}/wallet/${userId}`),
  deposit: (userId, amount) =>
    axios.post(`${API}/wallet/${userId}/deposit?amount=${amount}`),
  withdraw: (userId, amount) =>
    axios.post(`${API}/wallet/${userId}/withdraw?amount=${amount}`),
  
  // Copy Trade
  getMasters: () => axios.get(`${API}/copy-trade/masters`),
  followMaster: (followerId, masterId, ratio) =>
    axios.post(`${API}/copy-trade/follow?follower_id=${followerId}&master_id=${masterId}&ratio=${ratio}`),
  becomeMaster: (userId) => axios.post(`${API}/copy-trade/become-master/${userId}`),
  getFollowers: (masterId) => axios.get(`${API}/copy-trade/followers/${masterId}`),
  
  // Referrals
  getReferrals: (userId) => axios.get(`${API}/referrals/${userId}`),
  getReferralStats: (userId) => axios.get(`${API}/referrals/stats/${userId}`),
  
  // Licenses
  getLicenses: (userId) => axios.get(`${API}/licenses/${userId}`),
  createLicense: (userId, plan, days) =>
    axios.post(`${API}/licenses?user_id=${userId}&plan=${plan}&days=${days}`),
  validateLicense: (key) => axios.post(`${API}/licenses/validate?key=${key}`),
  
  // Settings
  getSettings: () => axios.get(`${API}/settings`),
  getMt5Status: () => axios.get(`${API}/settings/mt5-status`),
  
  // Bot
  getBotStatus: () => axios.get(`${API}/bot/status`),
  startBot: (params) => axios.post(`${API}/bot/start`, null, { params }),
  stopBot: () => axios.post(`${API}/bot/stop`),
  scanNow: () => axios.post(`${API}/bot/scan-now`),
  updateBotConfig: (params) => axios.put(`${API}/bot/config`, null, { params }),
  
  // Admin
  updateSettings: (data) => axios.put(`${API}/admin/settings`, data),
  getLandingSettings: () => axios.get(`${API}/admin/landing`),
  updateLandingSettings: (data) => axios.put(`${API}/admin/landing`, data),
  getWithdrawals: () => axios.get(`${API}/admin/withdrawals`),
  processWithdrawal: (id, action, txHash) =>
    axios.post(`${API}/admin/withdrawals/${id}/${action}`, null, { params: { tx_hash: txHash } }),
  getPayments: () => axios.get(`${API}/admin/payments`),
  approvePayment: (id) => axios.post(`${API}/admin/payments/${id}/approve`),
  getRankingSettings: () => axios.get(`${API}/admin/ranking-settings`),
  updateRankingSettings: (data) => axios.put(`${API}/admin/ranking-settings`, data),
  getDownloads: () => axios.get(`${API}/admin/downloads`),
  
  // Rankings
  getUserRanking: (userId) => axios.get(`${API}/ranking/${userId}`),
  getLeaderboard: () => axios.get(`${API}/ranking/leaderboard/top`),
  claimReward: (userId) => axios.post(`${API}/ranking/${userId}/claim-reward`),
  
  // Withdrawals
  requestWithdrawal: (data) => axios.post(`${API}/withdrawals/request`, null, { params: data }),
  submitDeposit: (data) => axios.post(`${API}/deposits/submit`, null, { params: data }),
};

export default api;
