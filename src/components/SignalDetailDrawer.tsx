import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { SignalEvent, SignalRecord } from '../../shared/types.ts';
import { api } from '../services/api.ts';

interface SignalDetailDrawerProps {
  signal: SignalRecord | null;
  simulatedEvents?: SignalEvent[];
  onClose: () => void;
}

export const SignalDetailDrawer: React.FC<SignalDetailDrawerProps> = ({
  signal,
  simulatedEvents,
  onClose,
}) => {
  const [events, setEvents] = useState<SignalEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  useEffect(() => {
    if (!signal) return;
    if (signal.dataSource === 'SIMULATED' && simulatedEvents) {
      setEvents(simulatedEvents.filter((e) => e.signalId === signal.id));
      return;
    }
    setLoadingEvents(true);
    api
      .getSignalEvents(signal.id)
      .then((res) => setEvents(res.items))
      .catch(() => setEvents([]))
      .finally(() => setLoadingEvents(false));
  }, [signal, simulatedEvents]);

  if (!signal) return null;

  const isBuy = signal.direction === 'BUY';
  const prices = [
    signal.stopLoss,
    signal.entryPrice,
    signal.tp1,
    signal.tp2,
    signal.crtContext.h4CrtLow ?? signal.stopLoss,
    signal.crtContext.h4CrtHigh ?? signal.tp2,
  ];
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const span = maxP - minP || 1;
  const toY = (price: number) => 160 - ((price - minP) / span) * 130;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-[2px]">
      <div className="w-full max-w-3xl h-full overflow-y-auto bg-[#0F1724] border-l border-slate-800 p-6 sm:p-8 space-y-8">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 text-xs text-slate-400">
              <span className="font-mono-tabular">{signal.dataSource}</span>
              <span aria-hidden="true">·</span>
              <span>{signal.strategyVersion}</span>
              <span aria-hidden="true">·</span>
              <span>{signal.signalTimeframe}</span>
              <span aria-hidden="true">·</span>
              <span>{signal.session}</span>
            </div>
            <h2 className="text-xl font-semibold text-slate-100">
              {signal.canonicalSymbol}{' '}
              <span className={isBuy ? 'text-emerald-400' : 'text-rose-400'}>
                {signal.direction}
              </span>{' '}
              — {signal.status}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-100 rounded-lg border border-slate-800 hover:border-slate-700"
            aria-label="Close signal details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {signal.dataSource === 'SIMULATED' && (
          <div className="p-3.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-200">
            SIMULATED FIXTURE — Synthetic signal levels for interface inspection only. Not a live Exness MT5 signal.
          </div>
        )}

        {/* Price Level Geometry Visualizer */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">
            Signal Geometry & CRT Range Levels
          </h3>
          <div className="rounded-lg border border-slate-800 bg-[#0B111B] p-4 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <svg
              viewBox="0 0 320 180"
              className="w-full h-44"
              role="img"
              aria-label="Signal price levels relative to H4 CRT range"
            >
              {signal.crtContext.h4CrtHigh !== null && signal.crtContext.h4CrtLow !== null && (
                <rect
                  x="24"
                  y={toY(signal.crtContext.h4CrtHigh)}
                  width="200"
                  height={Math.max(
                    4,
                    toY(signal.crtContext.h4CrtLow) - toY(signal.crtContext.h4CrtHigh)
                  )}
                  fill="rgba(6, 182, 212, 0.08)"
                  stroke="rgba(6, 182, 212, 0.35)"
                  strokeDasharray="4 3"
                />
              )}

              {[
                { label: 'TP2', price: signal.tp2, color: '#34d399' },
                { label: 'TP1', price: signal.tp1, color: '#10b981' },
                { label: 'ENTRY', price: signal.entryPrice, color: '#38bdf8' },
                { label: 'SL', price: signal.stopLoss, color: '#fb7185' },
              ].map((lvl) => {
                const y = toY(lvl.price);
                return (
                  <g key={lvl.label}>
                    <line x1="20" y1={y} x2="230" y2={y} stroke={lvl.color} strokeWidth="1.5" />
                    <text
                      x="238"
                      y={y + 3}
                      fill={lvl.color}
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {lvl.label} {lvl.price}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs">
              <div>
                <div className="text-slate-500">Entry Price</div>
                <div className="font-mono-tabular text-sm text-sky-300 mt-0.5">
                  {signal.entryPrice}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Stop Loss</div>
                <div className="font-mono-tabular text-sm text-rose-400 mt-0.5">
                  {signal.stopLoss}
                </div>
              </div>
              <div>
                <div className="text-slate-500">TP1 ({signal.tp1PartialPct}% partial)</div>
                <div className="font-mono-tabular text-sm text-emerald-400 mt-0.5">
                  {signal.tp1} ({signal.rMultipleTp1}R)
                </div>
              </div>
              <div>
                <div className="text-slate-500">TP2 Target</div>
                <div className="font-mono-tabular text-sm text-emerald-300 mt-0.5">
                  {signal.tp2} ({signal.rMultipleTp2}R)
                </div>
              </div>
              <div>
                <div className="text-slate-500">Proposed Risk</div>
                <div className="font-mono-tabular text-sm text-slate-200 mt-0.5">
                  {signal.proposedRiskPct}%{' '}
                  {signal.estimatedPositionSize !== null
                    ? `(${signal.estimatedPositionSize} lots)`
                    : ''}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Confluence Score</div>
                <div className="font-mono-tabular text-sm text-amber-300 mt-0.5">
                  {signal.confluenceScore} / 100
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CRT Baseline Context */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">
            Preserved CRT Baseline Context
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-lg border border-slate-800 bg-[#111827] text-xs">
            <div>
              <div className="text-slate-500">D1 EMA20 / EMA50</div>
              <div className="font-mono-tabular text-slate-200 mt-1">
                {signal.crtContext.dailyEma20 ?? '—'} / {signal.crtContext.dailyEma50 ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">D1 Zone</div>
              <div className="font-mono-tabular text-slate-200 mt-1">
                {signal.crtContext.premiumDiscountZone}
              </div>
            </div>
            <div>
              <div className="text-slate-500">H4 CRT Range</div>
              <div className="font-mono-tabular text-slate-200 mt-1">
                {signal.crtContext.h4CrtLow ?? '—'} – {signal.crtContext.h4CrtHigh ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">PDL / PDH</div>
              <div className="font-mono-tabular text-slate-200 mt-1">
                {signal.crtContext.previousDayLow ?? '—'} / {signal.crtContext.previousDayHigh ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">H1 Sweep Level</div>
              <div className="font-mono-tabular text-slate-200 mt-1">
                {signal.crtContext.h1SweepLevel ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">H1 Reclaim</div>
              <div className="font-mono-tabular text-slate-200 mt-1">
                {signal.crtContext.h1ReclaimConfirmed ? 'Confirmed' : 'Pending'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">ATR14</div>
              <div className="font-mono-tabular text-slate-200 mt-1">
                {signal.crtContext.atr14 ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">NY Killzone</div>
              <div className="font-mono-tabular text-slate-200 mt-1">
                {signal.crtContext.nyKillzoneActive ? 'Active' : 'Outside Window'}
              </div>
            </div>
          </div>
        </section>

        {/* Multi-timeframe Evidence */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">
            D1 → M1 Timeframe Evidence & ICT/SMC Confluence
          </h3>
          {signal.timeframeEvidence.length === 0 ? (
            <div className="p-4 rounded-lg border border-slate-800 text-xs text-slate-400">
              Detailed per-timeframe evidence records are not attached to this historical summary.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#111827] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">TF</th>
                    <th className="py-2.5 px-3 font-medium">Bias</th>
                    <th className="py-2.5 px-3 font-medium">Score</th>
                    <th className="py-2.5 px-3 font-medium">Structure / FVG / OB</th>
                    <th className="py-2.5 px-3 font-medium">Liquidity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {signal.timeframeEvidence.map((tf) => (
                    <tr key={tf.timeframe} className="hover:bg-slate-800/25">
                      <td className="py-2.5 px-3 font-mono-tabular font-medium text-slate-200">
                        {tf.timeframe} ({tf.weightPct}%)
                      </td>
                      <td
                        className={`py-2.5 px-3 font-mono-tabular ${
                          tf.bias === 'BULLISH'
                            ? 'text-emerald-400'
                            : tf.bias === 'BEARISH'
                              ? 'text-rose-400'
                              : 'text-slate-400'
                        }`}
                      >
                        {tf.bias}
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-slate-200">
                        {tf.contributionScore} / {tf.weightPct}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">
                        <div>{tf.structureLabel ?? '—'}</div>
                        <div className="text-slate-500">
                          {tf.bosOrChoch !== 'NONE' ? `${tf.bosOrChoch} · ` : ''}
                          {tf.fvgZone ? `FVG ${tf.fvgZone.low}–${tf.fvgZone.high}` : ''}
                          {tf.orderBlockZone
                            ? ` · OB ${tf.orderBlockZone.low}–${tf.orderBlockZone.high}`
                            : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-400">
                        {tf.liquidityNote ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Risk & Invalidation */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">
            Risk Validation & Invalidation Gate
          </h3>
          <div className="p-4 rounded-lg border border-slate-800 bg-[#111827] space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-400">Gate Outcome</span>
              <span className="font-mono-tabular text-emerald-400">
                {signal.riskValidation.outcome}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-400">Invalidation Criteria</span>
              <span className="text-slate-200">{signal.invalidationCriteria}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-400">Estimated Monetary Risk</span>
              <span className="font-mono-tabular text-slate-200">
                {signal.riskValidation.estimatedMonetaryRisk !== null
                  ? `${signal.riskValidation.estimatedMonetaryRisk} ${signal.riskValidation.accountCurrency ?? ''}`
                  : 'Unavailable'}
              </span>
            </div>
            {signal.riskValidation.warnings.length > 0 && (
              <div className="pt-2 border-t border-slate-800 text-amber-300">
                {signal.riskValidation.warnings.join(' · ')}
              </div>
            )}
          </div>
        </section>

        {/* Lifecycle Timeline */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">
            Append-Only Lifecycle Timeline
          </h3>
          {loadingEvents ? (
            <div className="text-xs text-slate-500">Loading lifecycle events...</div>
          ) : events.length === 0 ? (
            <div className="p-4 rounded-lg border border-slate-800 text-xs text-slate-400">
              No lifecycle transition events recorded yet.
            </div>
          ) : (
            <div className="space-y-2">
              {events.map((evt) => (
                <div
                  key={evt.eventId}
                  className="p-3 rounded-lg border border-slate-800 bg-[#0B111B] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-medium text-slate-200">
                      {evt.eventType} ({evt.fromState ?? 'INIT'} → {evt.toState})
                    </div>
                    <div className="text-slate-400 mt-0.5">{evt.reason}</div>
                  </div>
                  <div className="font-mono-tabular text-slate-500 shrink-0">
                    {new Date(evt.occurredAtUtc).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
