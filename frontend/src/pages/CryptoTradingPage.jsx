import { useState, useCallback, useEffect } from "react";
import axios from "axios";
import {
  TrendingUp,
  Play,
  Pause,
  Settings,
  RefreshCw,
  Zap,
  Shield,
  X,
} from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const CryptoTradingPage = ({ store }) => {
  const [prices, setPrices] = useState({});
  const [selectedExchange, setSelectedExchange] = useState("binance");
  const [selectedPair, setSelectedPair] = useState("BTCUSDT");
  const [tradeType, setTradeType] = useState("spot");
  const [direction, setDirection] = useState("BUY");
  const [quantity, setQuantity] = useState("0.001");
  const [leverage, setLeverage] = useState(10);
  const [loading, setLoading] = useState(false);
  const [apiKeys, setApiKeys] = useState({});
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [newApiKey, setNewApiKey] = useState("");
  const [newApiSecret, setNewApiSecret] = useState("");
  const [testnet, setTestnet] = useState(true);
  const [trades, setTrades] = useState([]);
  const [signals, setSignals] = useState([]);
  
  // Auto-trading state
  const [autoTraderStatus, setAutoTraderStatus] = useState(null);
  const [autoTradeEnabled, setAutoTradeEnabled] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [autoSettings, setAutoSettings] = useState({
    ai_threshold: 70,
    risk_per_trade: 1.0,
    max_positions: 5,
    max_daily_loss: 3.0,
    min_rr_ratio: 2.0
  });
  const [activeTab, setActiveTab] = useState("signals");

  const ALL_PAIRS = [
    "BTCUSDT", "ETHUSDT", "BNBUSDT", "XRPUSDT", "ADAUSDT",
    "SOLUSDT", "DOGEUSDT", "DOTUSDT", "MATICUSDT", "LTCUSDT",
    "SHIBUSDT", "TRXUSDT", "AVAXUSDT", "LINKUSDT", "ATOMUSDT"
  ];

  const loadPrices = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/crypto/prices?exchange=${selectedExchange}`);
      setPrices(res.data.prices || {});
    } catch (error) {
      console.error("Error loading prices:", error);
    }
  }, [selectedExchange]);

  const loadApiKeys = useCallback(async () => {
    if (!store.user?.id) return;
    try {
      const res = await axios.get(`${API}/crypto/keys/${store.user.id}`);
      const keysMap = {};
      (res.data.keys || []).forEach(k => { keysMap[k.exchange] = k; });
      setApiKeys(keysMap);
    } catch (error) {
      console.error("Error loading keys:", error);
    }
  }, [store.user?.id]);

  const loadTrades = useCallback(async () => {
    if (!store.user?.id) return;
    try {
      const res = await axios.get(`${API}/crypto/trades/${store.user.id}`);
      setTrades(res.data.trades || []);
    } catch (error) {
      console.error("Error loading trades:", error);
    }
  }, [store.user?.id]);

  const loadSignals = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/crypto/signals?exchange=${selectedExchange}`);
      setSignals(res.data.signals || []);
    } catch (error) {
      console.error("Error loading signals:", error);
    }
  }, [selectedExchange]);

  const loadAutoTraderStatus = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/crypto/auto-trader/status`);
      setAutoTraderStatus(res.data);
      setAutoTradeEnabled(res.data.active);
    } catch (error) {
      console.error("Error loading auto-trader status:", error);
    }
  }, []);

  useEffect(() => {
    loadPrices();
    loadApiKeys();
    loadTrades();
    loadSignals();
    loadAutoTraderStatus();
    const interval = setInterval(() => {
      loadPrices();
      loadSignals();
      if (autoTradeEnabled) loadAutoTraderStatus();
    }, 15000);
    return () => clearInterval(interval);
  }, [loadPrices, loadApiKeys, loadTrades, loadSignals, loadAutoTraderStatus, autoTradeEnabled]);

  const saveApiKeys = async () => {
    if (!newApiKey || !newApiSecret) {
      alert("Please enter both API Key and Secret");
      return;
    }
    setLoading(true);
    try {
      await axios.post(`${API}/crypto/save-keys?user_id=${store.user.id}`, {
        exchange: selectedExchange,
        api_key: newApiKey,
        api_secret: newApiSecret,
        testnet: testnet
      });
      setShowKeyModal(false);
      setNewApiKey("");
      setNewApiSecret("");
      loadApiKeys();
      alert("API keys saved successfully!");
    } catch (error) {
      alert("Error saving keys: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  const executeTrade = async () => {
    if (!apiKeys[selectedExchange]) {
      alert(`Please configure your ${selectedExchange.toUpperCase()} API keys first`);
      setShowKeyModal(true);
      return;
    }
    setLoading(true);
    try {
      const res = await axios.post(`${API}/crypto/trade/${store.user.id}?exchange=${selectedExchange}`, {
        symbol: selectedPair,
        direction: direction,
        quantity: parseFloat(quantity),
        trade_type: tradeType,
        leverage: leverage
      });
      alert(`Trade executed! ${res.data.result?.orderId ? `Order ID: ${res.data.result.orderId}` : 'Check your exchange for details.'}`);
      loadTrades();
    } catch (error) {
      alert("Trade error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  const toggleAutoTrader = async () => {
    setLoading(true);
    try {
      if (autoTradeEnabled) {
        await axios.post(`${API}/crypto/auto-trader/stop`);
        setAutoTradeEnabled(false);
        alert("Auto-trader stopped");
      } else {
        await axios.post(`${API}/crypto/auto-trader/start?exchange=${selectedExchange}&trade_type=${tradeType}&leverage=${leverage}&ai_threshold=${autoSettings.ai_threshold}&risk_per_trade=${autoSettings.risk_per_trade}&max_positions=${autoSettings.max_positions}`);
        setAutoTradeEnabled(true);
        alert("Auto-trader started! Will execute trades when signals meet criteria.");
      }
      loadAutoTraderStatus();
    } catch (error) {
      alert("Error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  const scanMarkets = async () => {
    setLoading(true);
    try {
      const res = await axios.post(`${API}/crypto/auto-trader/scan`);
      setSignals(res.data.signals || []);
      alert(`Scan complete! Found ${res.data.valid_signals} valid signals out of ${res.data.total} analyzed.`);
    } catch (error) {
      alert("Error scanning: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  const executeSignal = async (signal) => {
    if (!apiKeys[selectedExchange]) {
      alert(`Please configure your ${selectedExchange.toUpperCase()} API keys first`);
      setShowKeyModal(true);
      return;
    }
    setLoading(true);
    try {
      const res = await axios.post(`${API}/crypto/auto-trader/execute/${signal.id}`);
      if (res.data.success) {
        alert(`Trade executed for ${signal.symbol}!`);
        loadTrades();
      } else {
        alert(`Trade blocked: ${res.data.reason}`);
      }
    } catch (error) {
      alert("Error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  const executeAllValidSignals = async () => {
    if (!apiKeys[selectedExchange]) {
      alert(`Please configure your ${selectedExchange.toUpperCase()} API keys first`);
      setShowKeyModal(true);
      return;
    }
    if (!window.confirm("Execute all valid signals? This will open multiple trades.")) return;
    setLoading(true);
    try {
      const res = await axios.post(`${API}/crypto/auto-trader/execute-all`);
      alert(`Executed ${res.data.executed} trades, ${res.data.failed} failed.`);
      loadTrades();
    } catch (error) {
      alert("Error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  const saveAutoSettings = async () => {
    setLoading(true);
    try {
      await axios.put(`${API}/crypto/auto-trader/settings?ai_threshold=${autoSettings.ai_threshold}&risk_per_trade=${autoSettings.risk_per_trade}&max_positions=${autoSettings.max_positions}&max_daily_loss=${autoSettings.max_daily_loss}&min_rr_ratio=${autoSettings.min_rr_ratio}`);
      setShowSettingsModal(false);
      alert("Settings saved!");
    } catch (error) {
      alert("Error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

  const currentPrice = prices[selectedPair]?.price || 0;
  const validSignals = signals.filter(s => s.valid || s.ai_score >= autoSettings.ai_threshold);

  return (
    <div className="space-y-6">
      {/* Header with Auto-Trade Controls */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-blue-400" />
            Crypto Trading
          </h1>
          <p className="text-slate-400 text-sm">SMC Auto-Trading Engine with {ALL_PAIRS.length}+ pairs</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedExchange}
            onChange={(e) => setSelectedExchange(e.target.value)}
            className="bg-slate-700 text-white px-3 py-2 rounded-lg text-sm"
          >
            <option value="binance">Binance</option>
            <option value="bybit">Bybit</option>
          </select>
          <button
            onClick={toggleAutoTrader}
            disabled={loading}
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
            title="Auto-Trade Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowKeyModal(true)}
            className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg"
          >
            {apiKeys[selectedExchange] ? "Update Keys" : "Add API Keys"}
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
                <p className="text-green-400 font-medium">Auto-Trader Active</p>
                <p className="text-slate-400 text-xs">
                  AI Threshold: {autoSettings.ai_threshold}% | Max Positions: {autoSettings.max_positions} | Risk: {autoSettings.risk_per_trade}%
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-white font-medium">{autoTraderStatus?.trades_executed || 0} trades executed</p>
              <p className="text-slate-400 text-xs">
                Last scan: {autoTraderStatus?.last_scan ? new Date(autoTraderStatus.last_scan).toLocaleTimeString() : "Never"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Price Cards - Scrollable */}
      <div className="overflow-x-auto pb-2">
        <div className="flex gap-3 min-w-max">
          {ALL_PAIRS.slice(0, 10).map(pair => (
            <div 
              key={pair}
              onClick={() => setSelectedPair(pair)}
              className={`p-3 rounded-lg cursor-pointer transition-all min-w-[120px] ${
                selectedPair === pair ? 'bg-blue-600 border-blue-500' : 'bg-slate-800 hover:bg-slate-700 border-slate-700'
              } border`}
            >
              <div className="text-white font-medium text-sm">{pair.replace("USDT", "")}</div>
              <div className="text-white font-bold">${prices[pair]?.price?.toLocaleString() || "—"}</div>
              <div className={`text-xs ${(prices[pair]?.change_24h || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {(prices[pair]?.change_24h || 0) >= 0 ? '+' : ''}{(prices[pair]?.change_24h || 0).toFixed(2)}%
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Content Tabs */}
      <div className="flex gap-2 border-b border-slate-700 pb-2">
        {["signals", "trade", "history"].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-t-lg capitalize transition-colors ${
              activeTab === tab ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            {tab === "signals" && `SMC Signals (${validSignals.length})`}
            {tab === "trade" && "Manual Trade"}
            {tab === "history" && `History (${trades.length})`}
          </button>
        ))}
      </div>

      {/* Signals Tab */}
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
                onClick={executeAllValidSignals}
                disabled={loading || validSignals.length === 0}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-slate-600 text-white rounded-lg text-sm flex items-center gap-2"
              >
                <Zap className="w-4 h-4" />
                Execute All Valid ({validSignals.length})
              </button>
            </div>
            <button onClick={loadSignals} className="text-blue-400 text-sm hover:text-blue-300">
              Refresh
            </button>
          </div>

          {/* Signals Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {signals.length === 0 ? (
              <div className="col-span-full text-center py-12">
                <Zap className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <p className="text-slate-400">No signals available. Click "Scan All Markets" to analyze.</p>
              </div>
            ) : (
              signals.slice(0, 15).map((signal, idx) => (
                <div 
                  key={signal.id || idx}
                  className={`bg-slate-800 rounded-xl p-4 border ${
                    signal.valid ? 'border-green-500/50' : 'border-slate-700'
                  }`}
                >
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <span className="text-white font-bold text-lg">{signal.symbol}</span>
                      {signal.valid && (
                        <span className="ml-2 px-2 py-0.5 bg-green-500/20 text-green-400 text-xs rounded">VALID</span>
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
                      <span key={i} className="px-2 py-0.5 bg-blue-500/20 text-blue-400 text-xs rounded">
                        {conf}
                      </span>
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
                      <p className="text-white font-mono">${signal.entry?.toFixed(signal.entry < 1 ? 6 : 2)}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">SL</p>
                      <p className="text-red-400 font-mono">${signal.stop_loss?.toFixed(signal.stop_loss < 1 ? 6 : 2)}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">TP</p>
                      <p className="text-green-400 font-mono">${signal.take_profit?.toFixed(signal.take_profit < 1 ? 6 : 2)}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-xs">RR: {signal.risk_reward || 0}:1</span>
                    <button
                      onClick={() => executeSignal(signal)}
                      disabled={loading}
                      className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg"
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

      {/* Manual Trade Tab */}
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
                  {ALL_PAIRS.map(pair => (
                    <option key={pair} value={pair}>{pair}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-slate-400 text-sm">Trade Type</label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    onClick={() => setTradeType("spot")}
                    className={`px-3 py-2 rounded-lg text-sm font-medium ${
                      tradeType === "spot" ? "bg-blue-600 text-white" : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    Spot
                  </button>
                  <button
                    onClick={() => setTradeType("futures")}
                    className={`px-3 py-2 rounded-lg text-sm font-medium ${
                      tradeType === "futures" ? "bg-purple-600 text-white" : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    Futures
                  </button>
                </div>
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
                    ↑ BUY / LONG
                  </button>
                  <button
                    onClick={() => setDirection("SELL")}
                    className={`px-3 py-2 rounded-lg text-sm font-medium ${
                      direction === "SELL" ? "bg-red-600 text-white" : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    ↓ SELL / SHORT
                  </button>
                </div>
              </div>

              <div>
                <label className="text-slate-400 text-sm">Quantity</label>
                <input
                  type="number"
                  step="0.001"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full bg-slate-700 text-white px-3 py-2 rounded-lg mt-1"
                />
              </div>

              {tradeType === "futures" && (
                <div>
                  <label className="text-slate-400 text-sm">Leverage: {leverage}x</label>
                  <input
                    type="range"
                    min="1"
                    max="125"
                    value={leverage}
                    onChange={(e) => setLeverage(parseInt(e.target.value))}
                    className="w-full mt-1"
                  />
                </div>
              )}

              <div className="bg-slate-700/50 rounded-lg p-3">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Price:</span>
                  <span className="text-white">${currentPrice.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Value:</span>
                  <span className="text-white">${(currentPrice * parseFloat(quantity || 0)).toFixed(2)}</span>
                </div>
              </div>

              <button
                onClick={executeTrade}
                disabled={loading || !apiKeys[selectedExchange]}
                className={`w-full py-3 rounded-lg font-medium transition-colors ${
                  direction === "BUY" 
                    ? "bg-green-600 hover:bg-green-700" 
                    : "bg-red-600 hover:bg-red-700"
                } text-white disabled:opacity-50`}
              >
                {loading ? "Executing..." : `${direction} ${selectedPair}`}
              </button>

              {!apiKeys[selectedExchange] && (
                <p className="text-yellow-400 text-xs text-center">⚠️ Configure API keys to trade</p>
              )}
            </div>
          </div>

          {/* Risk Management Info */}
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-400" />
              Money Management
            </h2>
            <div className="space-y-4">
              <div className="bg-slate-700/50 rounded-lg p-4">
                <h3 className="text-white font-medium mb-2">Active Risk Rules</h3>
                <ul className="space-y-2 text-sm">
                  <li className="flex justify-between">
                    <span className="text-slate-400">Max Risk Per Trade:</span>
                    <span className="text-white">{autoSettings.risk_per_trade}%</span>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-slate-400">Max Open Positions:</span>
                    <span className="text-white">{autoSettings.max_positions}</span>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-slate-400">Max Daily Drawdown:</span>
                    <span className="text-white">{autoSettings.max_daily_loss}%</span>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-slate-400">Min Risk:Reward:</span>
                    <span className="text-white">{autoSettings.min_rr_ratio}:1</span>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-slate-400">Min AI Score:</span>
                    <span className="text-white">{autoSettings.ai_threshold}%</span>
                  </li>
                </ul>
              </div>
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
                <p className="text-blue-400 text-sm">
                  <strong>SMC Strategies Active:</strong> BOS, CHoCH, Order Blocks, FVG, Liquidity Sweeps, CRT Displacement, TBS Confirmation
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* History Tab */}
      {activeTab === "history" && (
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h2 className="text-lg font-medium text-white mb-4">Trade History</h2>
          <div className="space-y-2 max-h-[600px] overflow-y-auto">
            {trades.length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-8">No trades yet</p>
            ) : (
              trades.map((trade, idx) => (
                <div key={trade.id || idx} className="bg-slate-700/50 p-4 rounded-lg">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <span className="text-white font-medium">{trade.symbol}</span>
                      <span className={`px-2 py-0.5 rounded text-xs ${
                        trade.direction === "BUY" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
                      }`}>
                        {trade.direction}
                      </span>
                      {trade.auto_trade && (
                        <span className="px-2 py-0.5 bg-purple-500/20 text-purple-400 text-xs rounded">AUTO</span>
                      )}
                    </div>
                    <span className={`text-sm font-medium ${
                      trade.status === "open" ? "text-blue-400" : 
                      (trade.pnl || 0) >= 0 ? "text-green-400" : "text-red-400"
                    }`}>
                      {trade.status === "open" ? "OPEN" : `${(trade.pnl || 0) >= 0 ? '+' : ''}$${(trade.pnl || 0).toFixed(2)}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs mt-2 text-slate-400">
                    <span>{trade.exchange} • {trade.trade_type} • {trade.quantity}</span>
                    <span>{new Date(trade.created_at).toLocaleString()}</span>
                  </div>
                  {trade.ai_score && (
                    <div className="mt-2 flex gap-2">
                      <span className="text-xs text-blue-400">AI: {trade.ai_score}%</span>
                      {trade.confirmation && <span className="text-xs text-purple-400">{trade.confirmation}</span>}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* API Keys Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-xl p-6 w-full max-w-md border border-slate-700">
            <h2 className="text-xl font-bold text-white mb-4">
              {selectedExchange.toUpperCase()} API Keys
            </h2>
            <div className="space-y-4">
              <div>
                <label className="text-slate-400 text-sm">API Key</label>
                <input
                  type="text"
                  value={newApiKey}
                  onChange={(e) => setNewApiKey(e.target.value)}
                  placeholder="Enter API Key"
                  className="w-full bg-slate-700 text-white px-3 py-2 rounded-lg mt-1"
                />
              </div>
              <div>
                <label className="text-slate-400 text-sm">API Secret</label>
                <input
                  type="password"
                  value={newApiSecret}
                  onChange={(e) => setNewApiSecret(e.target.value)}
                  placeholder="Enter API Secret"
                  className="w-full bg-slate-700 text-white px-3 py-2 rounded-lg mt-1"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="testnet"
                  checked={testnet}
                  onChange={(e) => setTestnet(e.target.checked)}
                  className="rounded"
                />
                <label htmlFor="testnet" className="text-slate-400 text-sm">
                  Use Testnet (Paper Trading)
                </label>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowKeyModal(false)}
                  className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={saveApiKeys}
                  disabled={loading}
                  className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
                >
                  {loading ? "Saving..." : "Save Keys"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Auto-Trade Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-xl p-6 w-full max-w-md border border-slate-700">
            <h2 className="text-xl font-bold text-white mb-4">Auto-Trade Settings</h2>
            <div className="space-y-4">
              <div>
                <label className="text-slate-400 text-sm">AI Score Threshold: {autoSettings.ai_threshold}%</label>
                <input
                  type="range"
                  min="50"
                  max="95"
                  value={autoSettings.ai_threshold}
                  onChange={(e) => setAutoSettings({...autoSettings, ai_threshold: parseInt(e.target.value)})}
                  className="w-full mt-1"
                />
                <p className="text-xs text-slate-500">Signals with AI score below this won't be executed</p>
              </div>
              <div>
                <label className="text-slate-400 text-sm">Risk Per Trade: {autoSettings.risk_per_trade}%</label>
                <input
                  type="range"
                  min="0.5"
                  max="5"
                  step="0.5"
                  value={autoSettings.risk_per_trade}
                  onChange={(e) => setAutoSettings({...autoSettings, risk_per_trade: parseFloat(e.target.value)})}
                  className="w-full mt-1"
                />
              </div>
              <div>
                <label className="text-slate-400 text-sm">Max Positions: {autoSettings.max_positions}</label>
                <input
                  type="range"
                  min="1"
                  max="20"
                  value={autoSettings.max_positions}
                  onChange={(e) => setAutoSettings({...autoSettings, max_positions: parseInt(e.target.value)})}
                  className="w-full mt-1"
                />
              </div>
              <div>
                <label className="text-slate-400 text-sm">Max Daily Loss: {autoSettings.max_daily_loss}%</label>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="0.5"
                  value={autoSettings.max_daily_loss}
                  onChange={(e) => setAutoSettings({...autoSettings, max_daily_loss: parseFloat(e.target.value)})}
                  className="w-full mt-1"
                />
              </div>
              <div>
                <label className="text-slate-400 text-sm">Min Risk:Reward Ratio: {autoSettings.min_rr_ratio}:1</label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="0.5"
                  value={autoSettings.min_rr_ratio}
                  onChange={(e) => setAutoSettings({...autoSettings, min_rr_ratio: parseFloat(e.target.value)})}
                  className="w-full mt-1"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowSettingsModal(false)}
                  className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={saveAutoSettings}
                  disabled={loading}
                  className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
                >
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
