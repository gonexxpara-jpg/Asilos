import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Wallet, TrendingUp, Clock, DollarSign, Users, ArrowUpRight,
  ArrowDownRight, RefreshCw, Lock, Unlock, Calendar, Percent,
  AlertTriangle, CheckCircle, PiggyBank, BarChart2
} from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const PoolTradingPage = ({ store }) => {
  const [poolStats, setPoolStats] = useState(null);
  const [investments, setInvestments] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [investAmount, setInvestAmount] = useState('');
  const [tradeMode, setTradeMode] = useState('pool');
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    loadPoolData();
  }, [store.user?.id]);

  const loadPoolData = async () => {
    setLoading(true);
    try {
      const [statsRes, investRes, txRes, modeRes] = await Promise.all([
        axios.get(`${API}/pool/stats`),
        axios.get(`${API}/pool/investments/${store.user?.id}`),
        axios.get(`${API}/pool/transactions/${store.user?.id}?limit=20`),
        axios.get(`${API}/user/trade-mode/${store.user?.id}`)
      ]);
      setPoolStats(statsRes.data);
      setInvestments(investRes.data.investments || []);
      setTransactions(txRes.data.transactions || []);
      setTradeMode(modeRes.data.mode || 'pool');
    } catch (error) {
      console.error('Error loading pool data:', error);
    }
    setLoading(false);
  };

  const handleInvest = async () => {
    const amount = parseFloat(investAmount);
    if (!amount || amount <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    try {
      const res = await axios.post(`${API}/pool/invest?amount=${amount}`);
      alert(res.data.message);
      setInvestAmount('');
      loadPoolData();
    } catch (error) {
      alert(error.response?.data?.detail || 'Investment failed');
    }
  };

  const handleWithdraw = async (investmentId) => {
    if (!window.confirm('Are you sure you want to withdraw this investment?')) return;

    try {
      const res = await axios.post(`${API}/pool/withdraw/${investmentId}`);
      alert(res.data.message);
      loadPoolData();
    } catch (error) {
      alert(error.response?.data?.detail || 'Withdrawal failed');
    }
  };

  const handleModeChange = async (mode) => {
    try {
      await axios.put(`${API}/user/trade-mode/${store.user?.id}?mode=${mode}`);
      setTradeMode(mode);
    } catch (error) {
      alert('Failed to change trade mode');
    }
  };

  const today = new Date().getDay();
  const todayIndex = today === 0 ? 6 : today - 1; // Convert to Mon=0 format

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <PiggyBank className="w-6 h-6 text-green-400" />
            Pool Trading
          </h1>
          <p className="text-slate-400 mt-1">Earn daily returns on your pooled capital</p>
        </div>
        <button
          onClick={loadPoolData}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Trade Mode Selector */}
      <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
        <h3 className="text-white font-medium mb-3">Select Trading Mode</h3>
        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={() => handleModeChange('pool')}
            className={`p-4 rounded-xl border-2 transition-all ${
              tradeMode === 'pool'
                ? 'border-green-500 bg-green-500/10'
                : 'border-slate-600 hover:border-slate-500'
            }`}
          >
            <PiggyBank className={`w-8 h-8 mx-auto mb-2 ${tradeMode === 'pool' ? 'text-green-400' : 'text-slate-400'}`} />
            <p className={`font-medium ${tradeMode === 'pool' ? 'text-green-400' : 'text-white'}`}>Pool Trading</p>
            <p className="text-slate-400 text-xs mt-1">Fixed daily returns based on schedule</p>
          </button>
          <button
            onClick={() => handleModeChange('live')}
            className={`p-4 rounded-xl border-2 transition-all ${
              tradeMode === 'live'
                ? 'border-blue-500 bg-blue-500/10'
                : 'border-slate-600 hover:border-slate-500'
            }`}
          >
            <BarChart2 className={`w-8 h-8 mx-auto mb-2 ${tradeMode === 'live' ? 'text-blue-400' : 'text-slate-400'}`} />
            <p className={`font-medium ${tradeMode === 'live' ? 'text-blue-400' : 'text-white'}`}>Live Trading</p>
            <p className="text-slate-400 text-xs mt-1">Real MT5 trading with signals</p>
          </button>
        </div>
      </div>

      {/* Pool Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-green-600 to-green-800 rounded-xl p-4 text-white">
          <div className="flex items-center gap-2 mb-2">
            <Wallet className="w-5 h-5" />
            <span className="text-white/70 text-sm">My Investment</span>
          </div>
          <p className="text-2xl font-bold">${summary.totalInvested.toFixed(2)}</p>
        </div>
        <div className="bg-gradient-to-br from-blue-600 to-blue-800 rounded-xl p-4 text-white">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-5 h-5" />
            <span className="text-white/70 text-sm">Current Value</span>
          </div>
          <p className="text-2xl font-bold">${summary.totalCurrent.toFixed(2)}</p>
        </div>
        <div className="bg-gradient-to-br from-purple-600 to-purple-800 rounded-xl p-4 text-white">
          <div className="flex items-center gap-2 mb-2">
            <DollarSign className="w-5 h-5" />
            <span className="text-white/70 text-sm">Total Returns</span>
          </div>
          <p className="text-2xl font-bold">${summary.totalReturns.toFixed(2)}</p>
        </div>
        <div className="bg-gradient-to-br from-amber-600 to-amber-800 rounded-xl p-4 text-white">
          <div className="flex items-center gap-2 mb-2">
            <Percent className="w-5 h-5" />
            <span className="text-white/70 text-sm">Today's Rate</span>
          </div>
          <p className="text-2xl font-bold">{poolStats?.today_return_percent || 0}%</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-700 pb-2">
        {['overview', 'invest', 'history'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              activeTab === tab
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Daily Returns Schedule */}
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-400" />
              Daily Return Schedule
            </h3>
            <div className="space-y-2">
              {dayNames.map((day, index) => {
                const percent = poolStats?.daily_returns?.[day.toLowerCase()] || 0;
                const isToday = index === todayIndex;
                return (
                  <div
                    key={day}
                    className={`flex items-center justify-between p-3 rounded-lg ${
                      isToday ? 'bg-green-500/20 border border-green-500/30' : 'bg-slate-700/50'
                    }`}
                  >
                    <span className={`font-medium ${isToday ? 'text-green-400' : 'text-white'}`}>
                      {day} {isToday && '(Today)'}
                    </span>
                    <span className={`font-bold ${isToday ? 'text-green-400' : 'text-blue-400'}`}>
                      +{percent}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pool Info */}
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
              <Users className="w-5 h-5 text-purple-400" />
              Pool Information
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-slate-700/50 rounded-lg">
                <span className="text-slate-400">Pool Status</span>
                <span className={`flex items-center gap-1 ${poolStats?.pool_active && !poolStats?.pool_paused ? 'text-green-400' : 'text-red-400'}`}>
                  {poolStats?.pool_active && !poolStats?.pool_paused ? (
                    <><CheckCircle className="w-4 h-4" /> Active</>
                  ) : (
                    <><AlertTriangle className="w-4 h-4" /> Paused</>
                  )}
                </span>
              </div>
              <div className="flex justify-between items-center p-3 bg-slate-700/50 rounded-lg">
                <span className="text-slate-400">Total Pool Value</span>
                <span className="text-white font-bold">${(poolStats?.total_pool_value || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-slate-700/50 rounded-lg">
                <span className="text-slate-400">Active Investors</span>
                <span className="text-white font-bold">{poolStats?.unique_investors || 0}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-slate-700/50 rounded-lg">
                <span className="text-slate-400">Min/Max Deposit</span>
                <span className="text-white">${poolStats?.min_deposit} - ${poolStats?.max_deposit?.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-slate-700/50 rounded-lg">
                <span className="text-slate-400">Lock Period</span>
                <span className="text-white">{poolStats?.lock_period_days} days</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-slate-700/50 rounded-lg">
                <span className="text-slate-400">Withdrawal Fee</span>
                <span className="text-white">{poolStats?.withdrawal_fee_percent}%</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-slate-700/50 rounded-lg">
                <span className="text-slate-400">Returns Type</span>
                <span className="text-white">{poolStats?.compound_returns ? 'Compound' : 'Simple'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'invest' && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* New Investment */}
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-green-400" />
              New Investment
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-slate-400 text-sm mb-2">Amount to Invest (USD)</label>
                <input
                  type="number"
                  value={investAmount}
                  onChange={(e) => setInvestAmount(e.target.value)}
                  placeholder={`Min: $${poolStats?.min_deposit || 100}`}
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-3 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="p-4 bg-slate-700/50 rounded-lg space-y-2">
                <p className="text-slate-400 text-sm">Investment Preview:</p>
                <div className="flex justify-between">
                  <span className="text-slate-400">Amount</span>
                  <span className="text-white">${investAmount || '0'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Lock Period</span>
                  <span className="text-white">{poolStats?.lock_period_days || 7} days</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Est. Daily Return</span>
                  <span className="text-green-400">+${((parseFloat(investAmount) || 0) * (poolStats?.today_return_percent || 2) / 100).toFixed(2)}</span>
                </div>
              </div>
              <button
                onClick={handleInvest}
                disabled={!investAmount || parseFloat(investAmount) < (poolStats?.min_deposit || 100)}
                className="w-full py-3 bg-green-600 hover:bg-green-700 disabled:bg-slate-600 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors"
              >
                Invest Now
              </button>
            </div>
          </div>

          {/* Active Investments */}
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
              <Wallet className="w-5 h-5 text-blue-400" />
              My Investments ({investments.length})
            </h3>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {investments.length === 0 ? (
                <p className="text-slate-400 text-center py-8">No active investments</p>
              ) : (
                investments.map((inv) => {
                  const isLocked = inv.lock_until && new Date(inv.lock_until) > new Date();
                  const profit = (inv.current_value || 0) - (inv.capital || 0);
                  return (
                    <div key={inv.id} className="p-4 bg-slate-700/50 rounded-xl border border-slate-600">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <p className="text-white font-medium">${(inv.capital || 0).toFixed(2)} invested</p>
                          <p className="text-slate-400 text-xs">
                            {new Date(inv.joined_at).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-green-400 font-bold">${(inv.current_value || 0).toFixed(2)}</p>
                          <p className={`text-xs ${profit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {profit >= 0 ? '+' : ''}{profit.toFixed(2)} ({((profit / (inv.capital || 1)) * 100).toFixed(1)}%)
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-xs">
                          {isLocked ? (
                            <><Lock className="w-3 h-3 text-yellow-400" /><span className="text-yellow-400">Locked until {new Date(inv.lock_until).toLocaleDateString()}</span></>
                          ) : (
                            <><Unlock className="w-3 h-3 text-green-400" /><span className="text-green-400">Available to withdraw</span></>
                          )}
                        </div>
                        <button
                          onClick={() => handleWithdraw(inv.id)}
                          disabled={isLocked}
                          className={`px-3 py-1 text-xs rounded-lg ${
                            isLocked
                              ? 'bg-slate-600 text-slate-400 cursor-not-allowed'
                              : 'bg-blue-600 hover:bg-blue-700 text-white'
                          }`}
                        >
                          Withdraw
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-purple-400" />
            Transaction History
          </h3>
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {transactions.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No transactions yet</p>
            ) : (
              transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${
                      tx.type === 'deposit' ? 'bg-green-500/20' :
                      tx.type === 'return' ? 'bg-blue-500/20' :
                      tx.type === 'withdrawal' ? 'bg-red-500/20' : 'bg-slate-500/20'
                    }`}>
                      {tx.type === 'deposit' ? <ArrowDownRight className="w-4 h-4 text-green-400" /> :
                       tx.type === 'return' ? <TrendingUp className="w-4 h-4 text-blue-400" /> :
                       tx.type === 'withdrawal' ? <ArrowUpRight className="w-4 h-4 text-red-400" /> :
                       <DollarSign className="w-4 h-4 text-slate-400" />}
                    </div>
                    <div>
                      <p className="text-white font-medium capitalize">{tx.type}</p>
                      <p className="text-slate-400 text-xs">{tx.description}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold ${
                      tx.type === 'withdrawal' || tx.type === 'fee' ? 'text-red-400' : 'text-green-400'
                    }`}>
                      {tx.type === 'withdrawal' || tx.type === 'fee' ? '-' : '+'}${(tx.amount || 0).toFixed(2)}
                    </p>
                    <p className="text-slate-400 text-xs">{new Date(tx.created_at).toLocaleString()}</p>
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

export default PoolTradingPage;
