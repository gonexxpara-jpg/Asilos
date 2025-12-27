import { useState } from 'react';

export const useStore = () => {
  const [state, setState] = useState({
    user: null,
    settings: null,
    signals: [],
    trades: [],
    candles: [],
    analysis: null,
    dashboardStats: null,
    selectedSymbol: 'EURUSD',
    dataSource: 'mock',
    loading: false,
    error: null,
    isAuthenticated: false,
    isAdmin: false,
  });

  const updateState = (updates) => setState((prev) => ({ ...prev, ...updates }));
  return { ...state, updateState };
};

export default useStore;
