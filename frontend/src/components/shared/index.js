// Shared UI Components
import { useState, useEffect } from "react";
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
} from "lucide-react";

// ============ STAT CARD ============
export const StatCard = ({ title, value, icon: Icon, trend, color = "blue" }) => (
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

// ============ GRADIENT STAT CARD ============
export const GradientStatCard = ({ title, value, icon: Icon, gradient, trend, subtitle }) => (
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

// ============ CIRCULAR PROGRESS ============
export const CircularProgress = ({ value, max, label, color }) => {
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

// ============ CANDLE CHART ============
export const CandleChart = ({ candles, analysis }) => {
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
                <line
                  x1={x}
                  y1={scaleY(candle.high)}
                  x2={x}
                  y2={scaleY(candle.low)}
                  stroke={isGreen ? "#22c55e" : "#ef4444"}
                  strokeWidth="0.3"
                />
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

// ============ SIGNAL CARD ============
export const SignalCard = ({ signal, onExecute }) => (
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

// ============ ANALYSIS PANEL ============
export const AnalysisPanel = ({ analysis }) => {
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
        
        <div className="flex items-center justify-between">
          <span className="text-slate-400">TBS Confirmed</span>
          <span className={analysis.tbs ? "text-green-400" : "text-slate-400"}>
            {analysis.tbs ? "✓ Yes" : "✗ No"}
          </span>
        </div>
        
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

// ============ TRADE CARD ============
export const TradeCard = ({ trade, onClose }) => (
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

// ============ SIDEBAR ============
export const Sidebar = ({ activeTab, setActiveTab, sidebarOpen, setSidebarOpen, botActive, isAdmin }) => {
  const userTabs = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "bot", label: "Auto Bot", icon: Bot, highlight: botActive },
    { id: "pool", label: "Pool Trading", icon: PiggyBank },
    { id: "crypto", label: "Crypto Trading", icon: TrendingUp },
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
    { id: "admin-landing", label: "Edit Landing Page", icon: Edit3 },
    { id: "admin-rankings", label: "Ranking Settings", icon: Trophy },
    { id: "admin-pool", label: "Pool Settings", icon: PiggyBank },
    { id: "admin-downloads", label: "Downloads", icon: Rocket },
    { id: "admin-settings", label: "Platform Settings", icon: Settings },
  ];

  const tabs = isAdmin ? [...adminTabs, ...userTabs] : userTabs;

  return (
    <>
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-slate-900 border-r border-slate-700 transform transition-transform duration-300 lg:transform-none ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="p-4 border-b border-slate-700 flex items-center justify-between">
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
        <nav className="p-4 space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              data-testid={`nav-${tab.id}`}
              onClick={() => {
                setActiveTab(tab.id);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                activeTab === tab.id
                  ? "bg-blue-600 text-white"
                  : tab.highlight
                  ? "text-green-400 hover:text-white hover:bg-slate-800 animate-pulse"
                  : "text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
            >
              <tab.icon className={`w-5 h-5 ${tab.highlight ? "text-green-400" : ""}`} />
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

// ============ HEADER ============
export const Header = ({ user, settings, setSidebarOpen, onLogout }) => (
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
