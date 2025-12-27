import React from 'react';
import {
  Shield, Users, Download, CreditCard, Edit3, Settings, Wallet,
  BarChart2, Zap, Bot, Activity, Copy, Trophy, UserPlus, Menu, X, Rocket
} from 'lucide-react';

const adminTabs = [
  { id: 'admin-dashboard', label: 'Admin Dashboard', icon: Shield },
  { id: 'admin-users', label: 'Manage Users', icon: Users },
  { id: 'admin-withdrawals', label: 'Withdrawals', icon: Download },
  { id: 'admin-payments', label: 'Payments', icon: CreditCard },
  { id: 'admin-landing', label: 'Edit Landing Page', icon: Edit3 },
  { id: 'admin-rankings', label: 'Ranking Settings', icon: Trophy },
  { id: 'admin-downloads', label: 'Downloads', icon: Rocket },
  { id: 'admin-settings', label: 'Platform Settings', icon: Settings },
];

const userTabs = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart2 },
  { id: 'bot', label: 'Auto Bot', icon: Bot },
  { id: 'signals', label: 'Signals', icon: Zap },
  { id: 'trades', label: 'Trades', icon: Activity },
  { id: 'copy-trade', label: 'Copy Trade', icon: Copy },
  { id: 'rankings', label: 'Rankings', icon: Trophy },
  { id: 'referrals', label: 'Referrals', icon: UserPlus },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar = ({ activeTab, setActiveTab, store, sidebarOpen, setSidebarOpen }) => {
  const tabs = store.isAdmin ? [...adminTabs, ...userTabs] : userTabs;

  return (
    <>
      {/* Mobile menu button */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-slate-800 rounded-lg"
      >
        {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* Sidebar */}
      <div
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-slate-900 border-r border-slate-800 
        transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform`}
      >
        {/* Logo */}
        <div className="p-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-white">Dealpha</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-1 overflow-y-auto max-h-[calc(100vh-80px)]">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <tab.icon className="w-5 h-5" />
              <span className="text-sm font-medium">{tab.label}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-30"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </>
  );
};

export default Sidebar;
