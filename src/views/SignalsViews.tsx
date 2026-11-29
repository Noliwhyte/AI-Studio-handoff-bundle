import React, { useMemo, useState } from 'react';
import type { SignalRecord } from '../../shared/types.ts';

interface SignalsViewProps {
  signals: SignalRecord[];
  mode: 'live' | 'history';
  onSelectSignal: (signal: SignalRecord) => void;
}

export const SignalsView: React.FC<SignalsViewProps> = ({
  signals,
  mode,
  onSelectSignal,
}) => {
  const [symbolFilter, setSymbolFilter] = useState<string>('ALL');
  const [directionFilter, setDirectionFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [timeframeFilter, setTimeframeFilter] = useState<string>('ALL');

  const baseSignals = useMemo(() => {
    if (mode === 'live') {
      return signals.filter((s) =>
        ['CANDIDATE', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'ENTRY_REACHED', 'ACTIVE'].includes(
          s.status
        )
      );
    }
    return signals.filter((s) =>
      ['CLOSED', 'INVALIDATED', 'EXPIRED', 'REJECTED'].includes(s.status)
    );
  }, [signals, mode]);

  const filtered = useMemo(() => {
    return baseSignals.filter((s) => {
      if (symbolFilter !== 'ALL' && s.canonicalSymbol !== symbolFilter) return false;
      if (directionFilter !== 'ALL' && s.direction !== directionFilter) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (timeframeFilter !== 'ALL' && s.signalTimeframe !== timeframeFilter) return false;
      return true;
    });
  }, [baseSignals, symbolFilter, directionFilter, statusFilter, timeframeFilter]);

  const symbols = Array.from(new Set(['XAUUSD', 'XAGUSD', 'US30', ...signals.map((s) => s.canonicalSymbol)]));

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-4 flex flex-wrap items-center gap-3">
        <select
          value={symbolFilter}
          onChange={(e) => setSymbolFilter(e.target.value)}
          aria-label="Filter by symbol"
          className="bg-[#0B111B] border border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-200"
        >
          <option value="ALL">All Symbols</option>
          {symbols.map((sym) => (
            <option key={sym} value={sym}>
              {sym}
            </option>
          ))}
        </select>

        <select
          value={directionFilter}
          onChange={(e) => setDirectionFilter(e.target.value)}
          aria-label="Filter by direction"
          className="bg-[#0B111B] border border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-200"
        >
          <option value="ALL">All Directions</option>
          <option value="BUY">BUY</option>
          <option value="SELL">SELL</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by state"
          className="bg-[#0B111B] border border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-200"
        >
          <option value="ALL">All States</option>
          {(mode === 'live'
            ? ['CANDIDATE', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'ENTRY_REACHED', 'ACTIVE']
            : ['CLOSED', 'INVALIDATED', 'EXPIRED', 'REJECTED']
          ).map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          value={timeframeFilter}
          onChange={(e) => setTimeframeFilter(e.target.value)}
          aria-label="Filter by timeframe"
          className="bg-[#0B111B] border border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-200"
        >
          <option value="ALL">All Timeframes</option>
          {['D1', 'H4', 'H1', 'M15', 'M5', 'M1'].map((tf) => (
            <option key={tf} value={tf}>
              {tf}
            </option>
          ))}
        </select>

        <span className="ml-auto text-xs text-slate-500 font-mono-tabular">
          {filtered.length} {mode === 'live' ? 'active/pending' : 'archived'} signals
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-12 text-center space-y-2">
          <h3 className="text-sm font-semibold text-slate-200">
            {mode === 'live'
              ? 'No Live Signals Published'
              : 'No Signal History Recorded'}
          </h3>
          <p className="text-xs text-slate-400 max-w-lg mx-auto">
            {mode === 'live'
              ? 'Live signals appear automatically via WebSocket when the authenticated Python/MT5 agent confirms a CRT setup passing multi-timeframe confluence and risk checks.'
              : 'Completed, invalidated, expired, and rejected signals appear here with full audit trails and realized R multiples.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((sig) => (
            <button
              key={sig.id}
              type="button"
              onClick={() => onSelectSignal(sig)}
              className="text-left rounded-lg border border-slate-800 bg-[#111827] hover:border-cyan-500/40 p-5 space-y-4 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-400">
                    {sig.dataSource} · {sig.strategyVersion} · {sig.signalTimeframe} · {sig.session}
                  </div>
                  <div className="text-base font-semibold text-slate-100 mt-1">
                    {sig.canonicalSymbol}{' '}
                    <span
                      className={
                        sig.direction === 'BUY' ? 'text-emerald-400' : 'text-rose-400'
                      }
                    >
                      {sig.direction}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-mono-tabular text-cyan-300">{sig.status}</div>
                  <div className="text-xs font-mono-tabular text-amber-300 mt-1">
                    Score {sig.confluenceScore}/100
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3 pt-3 border-t border-slate-800/80 text-xs">
                <div>
                  <div className="text-slate-500">Entry</div>
                  <div className="font-mono-tabular text-slate-200 mt-0.5">{sig.entryPrice}</div>
                </div>
                <div>
                  <div className="text-slate-500">Stop Loss</div>
                  <div className="font-mono-tabular text-rose-400 mt-0.5">{sig.stopLoss}</div>
                </div>
                <div>
                  <div className="text-slate-500">TP1 ({sig.rMultipleTp1}R)</div>
                  <div className="font-mono-tabular text-emerald-400 mt-0.5">{sig.tp1}</div>
                </div>
                <div>
                  <div className="text-slate-500">TP2 ({sig.rMultipleTp2}R)</div>
                  <div className="font-mono-tabular text-emerald-300 mt-0.5">{sig.tp2}</div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-800/60">
                <span>
                  Risk {sig.proposedRiskPct}%{' '}
                  {sig.estimatedPositionSize !== null ? `(${sig.estimatedPositionSize} lots)` : ''}
                </span>
                <span className="font-mono-tabular">
                  {new Date(sig.createdAtUtc).toLocaleString()}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
