import React from 'react';
import { LogOut, Wallet } from 'lucide-react';

export const Header = ({ store, onLogout }) => {
  const { user, dataSource } = store;

  return (
    <header className="bg-slate-900 border-b border-slate-800 px-4 py-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className={`px-2 py-1 text-xs rounded-full ${
            dataSource === 'mock' ? 'bg-yellow-500/20 text-yellow-400' : 'bg-green-500/20 text-green-400'
          }`}>
            {dataSource?.toUpperCase() || 'MOCK'}
          </span>
          <span className="text-slate-400 text-sm hidden sm:block">YAHOO</span>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm">
            <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white font-medium">
              {user?.username?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="hidden sm:block">
              <p className="text-white font-medium">{user?.username || 'User'}</p>
              <p className="text-slate-400 text-xs">${(user?.balance || 0).toFixed(2)}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="p-2 text-slate-400 hover:text-white transition-colors"
            title="Logout"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
