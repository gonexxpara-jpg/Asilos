import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Trophy, Users, TrendingUp, Gift, Award, Crown, Star, Medal, RefreshCw } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const tierColors = {
  'Bronze': 'from-amber-700 to-amber-900',
  'Silver': 'from-slate-400 to-slate-600',
  'Gold': 'from-yellow-500 to-yellow-700',
  'Platinum': 'from-cyan-400 to-cyan-600',
  'Diamond': 'from-purple-400 to-purple-600'
};

const tierIcons = {
  'Bronze': Medal,
  'Silver': Award,
  'Gold': Trophy,
  'Platinum': Crown,
  'Diamond': Star
};

export const RankingsPage = ({ store }) => {
  const [ranking, setRanking] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadRankingData = async () => {
    setLoading(true);
    try {
      if (store.user?.id) {
        const rankRes = await axios.get(`${API}/ranking/${store.user.id}`);
        setRanking(rankRes.data);
      }
      const leaderRes = await axios.get(`${API}/ranking/leaderboard/top`);
      setLeaderboard(leaderRes.data.leaderboard || []);
    } catch (error) {
      console.error('Error loading ranking data:', error);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadRankingData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.user?.id]);

  const TierIcon = ranking ? tierIcons[ranking.tier] || Trophy : Trophy;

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
          Rankings & Rewards
        </h1>
        <button
          onClick={loadRankingData}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Current Rank Card */}
      {ranking && (
        <div className={`bg-gradient-to-br ${tierColors[ranking.tier] || 'from-slate-700 to-slate-900'} rounded-2xl p-6 relative overflow-hidden`}>
          <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="relative z-10">
            <div className="flex items-center gap-4 mb-4">
              <div className="p-4 bg-white/20 rounded-xl">
                <TierIcon className="w-10 h-10 text-white" />
              </div>
              <div>
                <p className="text-white/70 text-sm">Current Rank</p>
                <h2 className="text-3xl font-bold text-white">{ranking.tier}</h2>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4 mt-6">
              <div className="bg-white/10 rounded-lg p-3">
                <p className="text-white/70 text-xs">Downline Subs</p>
                <p className="text-xl font-bold text-white">{ranking.total_downline_subscriptions || 0}</p>
              </div>
              <div className="bg-white/10 rounded-lg p-3">
                <p className="text-white/70 text-xs">Reward Earned</p>
                <p className="text-xl font-bold text-white">${ranking.reward_earned || 0}</p>
              </div>
              <div className="bg-white/10 rounded-lg p-3">
                <p className="text-white/70 text-xs">Next Tier</p>
                <p className="text-xl font-bold text-white">{ranking.next_tier || 'MAX'}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Leaderboard */}
      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <Users className="w-5 h-5 text-blue-400" />
          Top Performers
        </h2>
        <div className="space-y-3">
          {leaderboard.length === 0 ? (
            <p className="text-slate-400 text-center py-8">No ranking data available yet.</p>
          ) : (
            leaderboard.map((user, index) => {
              const UserTierIcon = tierIcons[user.tier] || Trophy;
              return (
                <div
                  key={user.id || index}
                  className={`flex items-center justify-between p-4 rounded-xl ${
                    index === 0 ? 'bg-yellow-500/10 border border-yellow-500/30' :
                    index === 1 ? 'bg-slate-400/10 border border-slate-400/30' :
                    index === 2 ? 'bg-amber-700/10 border border-amber-700/30' :
                    'bg-slate-700/50'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span className={`w-8 h-8 flex items-center justify-center rounded-full font-bold ${
                      index === 0 ? 'bg-yellow-500 text-black' :
                      index === 1 ? 'bg-slate-400 text-black' :
                      index === 2 ? 'bg-amber-700 text-white' :
                      'bg-slate-600 text-white'
                    }`}>
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-white font-medium">{user.username}</p>
                      <div className="flex items-center gap-2 text-sm">
                        <UserTierIcon className="w-3 h-3 text-yellow-400" />
                        <span className="text-slate-400">{user.tier}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-white font-bold">{user.total_downline_subscriptions || 0}</p>
                    <p className="text-slate-400 text-xs">subscriptions</p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default RankingsPage;
