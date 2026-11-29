import React from 'react';
import { Menu } from 'lucide-react';
import type { NavigationSection, SystemHealth, UserRole } from '../../shared/types.ts';

interface TopBarProps {
  activeSection: NavigationSection;
  systemHealth: SystemHealth | null;
  simulatedMode: boolean;
  onToggleSimulated: () => void;
  role: UserRole;
  onToggleRole: () => void;
  onOpenMobileMenu: () => void;
}

const SECTION_TITLES: Record<NavigationSection, string> = {
  overview: 'Overview',
  'live-signals': 'Live Signals',
  'market-watch': 'Market Watch',
  'multi-timeframe': 'Multi-Timeframe Analysis',
  'risk-management': 'Risk Management',
  'portfolio-exposure': 'Portfolio Exposure',
  backtesting: 'Backtesting',
  performance: 'Performance Analytics',
  'signal-history': 'Signal History',
  notifications: 'Notifications',
  'system-monitor': 'System Monitor',
  settings: 'Settings',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  systemHealth,
  simulatedMode,
  onToggleSimulated,
  role,
  onToggleRole,
  onOpenMobileMenu,
}) => {
  const agentConnected = systemHealth?.agent.agentConnected ?? false;

  return (
    <header className="sticky top-0 z-30 bg-[#0B111B]/95 backdrop-blur-sm border-b border-slate-800/80 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 text-slate-400 hover:text-slate-100 rounded-md"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-500 hidden sm:inline whitespace-nowrap">Workspace</span>
          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">/</span>
          <h1 className="text-base font-semibold text-slate-100 truncate">
            {SECTION_TITLES[activeSection]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <div className="hidden md:flex items-center gap-3 text-xs text-slate-400">
          <span>
            Feed:{' '}
            <span className={simulatedMode ? 'text-amber-400 font-medium' : agentConnected ? 'text-emerald-400 font-medium' : 'text-slate-300'}>
              {simulatedMode
                ? 'SIMULATED FIXTURE'
                : agentConnected
                  ? 'Exness DEMO Agent'
                  : 'Disconnected'}
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onToggleRole}
            className="text-slate-300 hover:text-cyan-300 transition-colors whitespace-nowrap"
            title="Switch preview RBAC role"
          >
            Role: <span className="font-mono-tabular">{role}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleSimulated}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
            simulatedMode
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-200 hover:bg-amber-500/25'
              : 'bg-slate-800/70 border-slate-700 text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200'
          }`}
        >
          {simulatedMode ? 'Exit Simulated Preview' : 'Inspect Simulated Fixture'}
        </button>
      </div>
    </header>
  );
};
