import { useState, useEffect, useCallback } from "react";
import {
  Globe,
  Play,
  Pause,
  Settings,
  AlertTriangle,
  RefreshCw,
  Zap,
  Shield
} from "lucide-react";
import { api } from "../utils/api";

export const ForexTradingPage = ({ store }) => {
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

  // Test broker connection
  const testBrokerConnection = useCallback(async () => {
    setConnectionLoading(true);
    setBrokerConnection(null);
    try {
      const res = await api.testBrokerConnection(selectedBroker);
      setBrokerConnection(res.data);
      if (res.data.success) {
        fetchBrokerPairs();
      }
    } catch (error) {
      setBrokerConnection({
        success: false,
        error: error.response?.data?.detail || error.message
      });
    }
    setConnectionLoading(false);
  }, [selectedBroker]);

  // Fetch trading pairs from broker
  const fetchBrokerPairs = async () => {
    try {
      const res = await api.getBrokerPairs(selectedBroker);
      setBrokerPairs(res.data.pairs || []);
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
  }, [selectedBroker, credentials, testBrokerConnection]);

  const saveCredentials = async () => {
    setLoading(true);
    try {
      await api.saveBrokerCredentials(credForm.broker, credForm.apiKey, credForm.apiSecret, credForm.accountId || undefined, credForm.server || undefined, credForm.testnet);
      alert("Credentials saved successfully!");
      setShowCredentialsModal(false);
      setCredForm({ broker: "fxopen", accountId: "", apiKey: "", apiSecret: "", server: "", testnet: true });
      loadData();
      testBrokerConnection();
    } catch (error) {
      alert("Error: " + (error.response?.data?.detail || error.message));
    }
    setLoading(false);
  };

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
    <div className="space-y-6" data-testid="forex-trading-page">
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
            data-testid="broker-selector"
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
            data-testid="auto-trade-toggle"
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
            data-testid="update-keys-btn"
          >
            {hasCredentials ? "Update Keys" : "Add API Keys"}
          </button>
        </div>
      </div>

      {/* Broker Connection Status */}
      {hasCredentials && (
        <div className={`rounded-xl p-4 border ${
          brokerConnection?.success ? 'bg-green-500/10 border-green-500/30' : 
          brokerConnection?.error ? 'bg-red-500/10 border-red-500/30' : 
          'bg-slate-800 border-slate-700'
        }`} data-testid="broker-connection-status">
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
            data-testid={`tab-${tab}`}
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
                data-testid="scan-markets-btn"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                Scan All Markets
              </button>
              <button
                onClick={executeAllSignals}
                disabled={loading || validSignals.length === 0}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-slate-600 text-white rounded-lg text-sm flex items-center gap-2"
                data-testid="execute-all-btn"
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
                  data-testid="pair-selector"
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
                    data-testid="buy-btn"
                  >
                    ↑ BUY
                  </button>
                  <button
                    onClick={() => setDirection("SELL")}
                    className={`px-3 py-2 rounded-lg text-sm font-medium ${
                      direction === "SELL" ? "bg-red-600 text-white" : "bg-slate-700 text-slate-300"
                    }`}
                    data-testid="sell-btn"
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
                  data-testid="volume-input"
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
                data-testid="execute-trade-btn"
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

export default ForexTradingPage;
