import React from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  CandlestickChart,
  FlaskConical,
  History,
  Layers,
  LayoutDashboard,
  PieChart,
  Radio,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { NavigationSection } from '../../shared/types.ts';

interface SidebarProps {
  activeSection: NavigationSection;
  onSelect: (section: NavigationSection) => void;
  unreadNotifications: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavigationSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'live-signals', label: 'Live Signals', icon: Radio },
  { id: 'market-watch', label: 'Market Watch', icon: CandlestickChart },
  { id: 'multi-timeframe', label: 'Multi-Timeframe Analysis', icon: Layers },
  { id: 'risk-management', label: 'Risk Management', icon: ShieldAlert },
  { id: 'portfolio-exposure', label: 'Portfolio Exposure', icon: PieChart },
  { id: 'backtesting', label: 'Backtesting', icon: FlaskConical },
  { id: 'performance', label: 'Performance Analytics', icon: BarChart3 },
  { id: 'signal-history', label: 'Signal History', icon: History },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'system-monitor', label: 'System Monitor', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  unreadNotifications,
  mobileOpen,
  onCloseMobile,
}) => {
  const navContent = (
    <div className="flex h-full flex-col bg-[#0F1724] border-r border-slate-800/80">
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/80">
        <span className="text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap">
          CRT Intelligence
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-400 hover:text-slate-100 rounded-md"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-sm rounded-lg transition-colors whitespace-nowrap text-left ${
                active
                  ? 'bg-cyan-500/10 text-cyan-300 font-medium border border-cyan-500/25'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'notifications' && unreadNotifications > 0 && (
                <span className="font-mono-tabular text-xs text-amber-400 ml-2">
                  {unreadNotifications}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-slate-800/80 text-xs text-slate-500 space-y-1">
        <div className="text-slate-300 font-medium">Signal-Only Architecture</div>
        <div>No broker order execution permitted</div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">{navContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[82vw] h-full">{navContent}</div>
          <div
            className="flex-1 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
};
