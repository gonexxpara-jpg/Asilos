import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export const GradientStatCard = ({ title, value, icon: Icon, gradient, trend, subtitle }) => (
  <div className={`${gradient} rounded-xl p-4 sm:p-5 text-white relative overflow-hidden`}>
    <div className="absolute top-0 right-0 w-20 h-20 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
    <div className="relative z-10">
      <div className="flex items-center justify-between mb-2">
        <div className="p-2 bg-white/20 rounded-lg">
          <Icon className="w-5 h-5" />
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 text-xs ${trend >= 0 ? 'text-green-300' : 'text-red-300'}`}>
            {trend >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
            {Math.abs(trend)}%
          </div>
        )}
      </div>
      <p className="text-white/70 text-xs sm:text-sm">{title}</p>
      <p className="text-xl sm:text-2xl font-bold mt-1">{value}</p>
      {subtitle && <p className="text-white/60 text-xs mt-1">{subtitle}</p>}
    </div>
  </div>
);

export default GradientStatCard;
