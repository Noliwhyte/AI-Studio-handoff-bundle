import React from 'react';
import type {
  MarketInstrument,
  NavigationSection,
  RiskSummary,
  SignalRecord,
  SystemHealth,
} from '../../shared/types.ts';

interface OverviewViewProps {
  systemHealth: SystemHealth | null;
  markets: MarketInstrument[];
  signals: SignalRecord[];
  riskSummary: RiskSummary | null;
  simulatedMode: boolean;
  onNavigate: (section: NavigationSection) => void;
  onSelectSignal: (signal: SignalRecord) => void;
  onToggleSimulated: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  systemHealth,
  markets,
  signals,
  riskSummary,
  simulatedMode,
  onNavigate,
  onSelectSignal,
  onToggleSimulated,
}) => {
  const agent = systemHealth?.agent;
  const activeSignals = signals.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'ENTRY_REACHED' || s.status === 'CONFIRMED'
  );
  const countByState = signals.reduce<Record<string, number>>((acc, s) => {
    acc[s.status] = (acc[s.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-8">
      {!simulatedMode && !agent?.agentConnected && (
        <section className="rounded-lg border border-slate-800 bg-[#111827] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="text-xs font-medium text-amber-400">
              Local Python / MT5 Agent Disconnected
            </div>
            <h2 className="text-lg font-semibold text-slate-100">
              Awaiting Authenticated Outbound Bridge from Exness DEMO Terminal
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              No live MT5 feed or Python agent heartbeat has been received. Prices, account equity, and live signals remain unavailable until your Windows Python agent posts signed heartbeats and events to the cloud bridge.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('system-monitor')}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-700 text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors whitespace-nowrap"
            >
              View Bridge Setup
            </button>
            <button
              type="button"
              onClick={onToggleSimulated}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap"
            >
              Inspect Simulated Fixture
            </button>
          </div>
        </section>
      )}

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-2">
          <div className="text-xs text-slate-400">MT5 & Agent Status</div>
          <div className="text-lg font-semibold text-slate-100">
            {simulatedMode
              ? 'SIMULATED'
              : agent?.agentConnected && agent?.mt5Connected
                ? 'DEMO Connected'
                : 'Disconnected'}
          </div>
          <div className="text-xs text-slate-500 font-mono-tabular">
            {simulatedMode
              ? 'Synthetic fixture active'
              : agent?.lastHeartbeatUtc
                ? `Heartbeat ${new Date(agent.lastHeartbeatUtc).toLocaleTimeString()}`
                : 'No heartbeat received'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-2">
          <div className="text-xs text-slate-400">Active & Confirmed Signals</div>
          <div className="text-2xl font-semibold font-mono-tabular text-slate-100">
            {activeSignals.length}
          </div>
          <div className="text-xs text-slate-500 font-mono-tabular">
            Total tracked: {signals.length} · Universe: {markets.filter((m) => m.enabled).length} symbols
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-2">
          <div className="text-xs text-slate-400">Daily Drawdown / Cap</div>
          <div className="text-2xl font-semibold font-mono-tabular text-slate-100">
            {riskSummary
              ? `${riskSummary.currentDailyDrawdownPct.toFixed(2)}% / ${riskSummary.maxDailyDrawdownPct.toFixed(2)}%`
              : '—'}
          </div>
          <div className="text-xs text-slate-500 font-mono-tabular">
            Circuit breaker: {riskSummary?.circuitBreakerActive ? 'TRIGGERED' : 'Clear'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-2">
          <div className="text-xs text-slate-400">New York Session Clock</div>
          <div className="text-lg font-semibold font-mono-tabular text-slate-100">
            {systemHealth?.nySessionActive ? 'NY Killzone Active' : 'Outside NY Killzone'}
          </div>
          <div className="text-xs text-slate-500 font-mono-tabular">
            {systemHealth?.nyTimeFormatted ?? '—'}
          </div>
        </div>
      </section>

      {/* Main Split: Active Signals & Market Freshness */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800/80 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Signal Pipeline Summary
              </h3>
              <div className="text-xs text-slate-500 mt-0.5">
                CONFIRMED {countByState.CONFIRMED ?? 0} · ENTRY_REACHED{' '}
                {countByState.ENTRY_REACHED ?? 0} · ACTIVE {countByState.ACTIVE ?? 0} · CLOSED{' '}
                {countByState.CLOSED ?? 0}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('live-signals')}
              className="text-xs text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
            >
              Open Live Signals
            </button>
          </div>

          {activeSignals.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <div className="text-sm font-medium text-slate-300">
                No active or confirmed signals
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Signals are published only after closed-candle CRT analysis, D1→M1 confluence validation, and independent risk approval pass.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-3 font-medium">Instrument</th>
                    <th className="py-2.5 px-3 font-medium">Side</th>
                    <th className="py-2.5 px-3 font-medium">State</th>
                    <th className="py-2.5 px-3 font-medium text-right">Entry</th>
                    <th className="py-2.5 px-3 font-medium text-right">SL</th>
                    <th className="py-2.5 px-3 font-medium text-right">TP1 / TP2</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Confluence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {activeSignals.map((sig) => (
                    <tr
                      key={sig.id}
                      onClick={() => onSelectSignal(sig)}
                      className="hover:bg-slate-800/35 cursor-pointer transition-colors"
                    >
                      <td className="py-3 pr-3 font-medium text-slate-100">
                        {sig.canonicalSymbol}
                        <div className="text-[11px] text-slate-500 font-normal">
                          {sig.signalTimeframe} · {sig.dataSource}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-3 font-mono-tabular font-medium ${
                          sig.direction === 'BUY' ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {sig.direction}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular text-slate-200">{sig.status}</td>
                      <td className="py-3 px-3 font-mono-tabular text-right text-slate-200">
                        {sig.entryPrice}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular text-right text-rose-400">
                        {sig.stopLoss}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular text-right text-emerald-400">
                        {sig.tp1} / {sig.tp2}
                      </td>
                      <td className="py-3 pl-3 font-mono-tabular text-right text-amber-300">
                        {sig.confluenceScore}/100
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800/80 pb-3">
            <h3 className="text-sm font-semibold text-slate-100">
              Baseline Enabled Universe
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('market-watch')}
              className="text-xs text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
            >
              Market Watch
            </button>
          </div>

          <div className="divide-y divide-slate-800/70">
            {markets.map((m) => (
              <div key={m.canonicalSymbol} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-slate-100">{m.canonicalSymbol}</div>
                  <div className="text-xs text-slate-500">
                    {m.assetClass} · {m.dataSource}
                  </div>
                </div>
                <div className="text-right font-mono-tabular">
                  <div className="text-sm text-slate-200">
                    {m.bid !== null ? `${m.bid} / ${m.ask}` : 'Unavailable'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {m.freshnessSeconds !== null ? `${m.freshnessSeconds}s ago` : 'Awaiting agent'}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-800/80 text-xs text-slate-400 flex items-center justify-between">
            <span>Aggregate Proposed Risk</span>
            <span className="font-mono-tabular text-slate-200">
              {riskSummary
                ? `${riskSummary.currentAggregatePortfolioRiskPct.toFixed(2)}% / ${riskSummary.maxAggregatePortfolioRiskPct.toFixed(2)}%`
                : '0.00% / 2.00%'}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
