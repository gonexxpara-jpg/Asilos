import React from 'react';

export const StatCard = ({ title, value, icon: Icon, color = 'blue', subtitle }) => (
  <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
    <div className="flex items-center gap-3">
      <div className={`p-3 rounded-xl bg-${color}-500/20`}>
        <Icon className={`w-5 h-5 text-${color}-400`} />
      </div>
      <div>
        <p className="text-slate-400 text-sm">{title}</p>
        <p className="text-white text-xl font-bold">{value}</p>
        {subtitle && <p className="text-slate-500 text-xs">{subtitle}</p>}
      </div>
    </div>
  </div>
);

export default StatCard;
