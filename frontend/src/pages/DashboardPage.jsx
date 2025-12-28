import { useState, useEffect } from "react";
import axios from "axios";
import {
  TrendingUp,
  Users,
  Wallet,
  Gift,
  Target,
  Zap,
  RefreshCw,
  Award,
  PieChart,
  Sparkles,
  Activity,
} from "lucide-react";
import {
  GradientStatCard,
  CircularProgress,
  CandleChart,
  AnalysisPanel,
} from "../components/shared";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const DashboardPage = ({ store, refreshData }) => {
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

export default DashboardPage;
