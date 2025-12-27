import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Settings, Calendar, DollarSign, Clock, Percent, Users,
  RefreshCw, Save, Pause, Play, AlertTriangle, CheckCircle
} from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const dayNames = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

export const AdminPoolSettingsPage = ({ store }) => {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API}/pool/settings`);
      setSettings(res.data);
    } catch (error) {
      console.error('Error loading pool settings:', error);
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const params = new URLSearchParams();
      Object.entries(settings).forEach(([key, value]) => {
        if (key !== 'id' && key !== 'updated_at' && key !== 'current_pool_total') {
          params.append(key, value);
        }
      });
      
      await axios.put(`${API}/admin/pool/settings?${params.toString()}`);
      alert('Pool settings saved successfully!');
      loadSettings();
    } catch (error) {
      alert('Failed to save settings');
    }
    setSaving(false);
  };

  const handleCalculateReturns = async () => {
    if (!window.confirm('This will calculate and distribute daily returns for all active investments. Continue?')) return;
    
    try {
      const res = await axios.post(`${API}/pool/calculate-returns`);
      alert(`Returns calculated!\nProcessed: ${res.data.processed_investments} investments\nTotal paid: $${res.data.total_returns_paid}`);
      loadSettings();
    } catch (error) {
      alert('Failed to calculate returns');
    }
  };

  const updateSetting = (key, value) => {
    setSettings(prev => ({ ...prev, [key]: value }));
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Settings className="w-6 h-6 text-blue-400" />
            Pool Trading Settings
          </h1>
          <p className="text-slate-400 mt-1">Configure daily returns and pool rules</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleCalculateReturns}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
          >
            <DollarSign className="w-4 h-4" />
            Calculate Returns
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Settings
          </button>
        </div>
      </div>

      {/* Pool Status */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-yellow-400" />
          Pool Status
        </h3>
        <div className="grid md:grid-cols-3 gap-4">
          <div className="p-4 bg-slate-700/50 rounded-lg">
            <p className="text-slate-400 text-sm mb-2">Current Pool Total</p>
            <p className="text-2xl font-bold text-white">${(settings?.current_pool_total || 0).toLocaleString()}</p>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings?.pool_active || false}
                onChange={(e) => updateSetting('pool_active', e.target.checked)}
                className="w-5 h-5 rounded"
              />
              <span className="text-white">Pool Active</span>
            </label>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings?.pool_paused || false}
                onChange={(e) => updateSetting('pool_paused', e.target.checked)}
                className="w-5 h-5 rounded"
              />
              <span className="text-white">Pool Paused</span>
            </label>
          </div>
        </div>
      </div>

      {/* Daily Return Percentages */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-green-400" />
          Daily Return Percentages
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
          {dayNames.map((day) => (
            <div key={day} className="space-y-2">
              <label className="block text-slate-400 text-sm capitalize">{day}</label>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  value={settings?.[`${day}_percent`] || 0}
                  onChange={(e) => updateSetting(`${day}_percent`, parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2 pr-8"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">%</span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
          <p className="text-blue-400 text-sm">
            Weekly Total: {dayNames.reduce((sum, day) => sum + (settings?.[`${day}_percent`] || 0), 0).toFixed(1)}% 
            | Monthly Est: {(dayNames.reduce((sum, day) => sum + (settings?.[`${day}_percent`] || 0), 0) * 4.33).toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Pool Rules */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-yellow-400" />
            Deposit Limits
          </h3>
          <div className="space-y-4">
            <div>
              <label className="block text-slate-400 text-sm mb-2">Minimum Deposit ($)</label>
              <input
                type="number"
                value={settings?.min_deposit || 100}
                onChange={(e) => updateSetting('min_deposit', parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-2">Maximum Deposit ($)</label>
              <input
                type="number"
                value={settings?.max_deposit || 100000}
                onChange={(e) => updateSetting('max_deposit', parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-2">Max Pool Capacity ($)</label>
              <input
                type="number"
                value={settings?.max_pool_capacity || 1000000}
                onChange={(e) => updateSetting('max_pool_capacity', parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              />
            </div>
          </div>
        </div>

        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-purple-400" />
            Withdrawal Rules
          </h3>
          <div className="space-y-4">
            <div>
              <label className="block text-slate-400 text-sm mb-2">Lock Period (Days)</label>
              <input
                type="number"
                value={settings?.lock_period_days || 7}
                onChange={(e) => updateSetting('lock_period_days', parseInt(e.target.value) || 0)}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-2">Withdrawal Fee (%)</label>
              <input
                type="number"
                step="0.1"
                value={settings?.withdrawal_fee_percent || 2}
                onChange={(e) => updateSetting('withdrawal_fee_percent', parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              />
            </div>
            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings?.compound_returns || false}
                  onChange={(e) => updateSetting('compound_returns', e.target.checked)}
                  className="w-5 h-5 rounded"
                />
                <span className="text-white">Compound Returns</span>
              </label>
              <p className="text-slate-400 text-xs mt-1">If enabled, returns are added to capital for next day's calculation</p>
            </div>
            <div>
              <label className="block text-slate-400 text-sm mb-2">Return Calculation Time (UTC Hour)</label>
              <input
                type="number"
                min="0"
                max="23"
                value={settings?.return_time_utc || 0}
                onChange={(e) => updateSetting('return_time_utc', parseInt(e.target.value) || 0)}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminPoolSettingsPage;
