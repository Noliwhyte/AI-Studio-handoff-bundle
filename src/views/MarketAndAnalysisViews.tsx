import React, { useState } from 'react';
import type { MarketInstrument, SignalRecord } from '../../shared/types.ts';

interface MarketWatchViewProps {
  markets: MarketInstrument[];
}

export const MarketWatchView: React.FC<MarketWatchViewProps> = ({ markets }) => {
  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-800 bg-[#111827] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Configured Instrument Universe
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Only explicitly mapped and broker-verified Exness DEMO instruments are enabled.
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-slate-400">
            {markets.length} symbols
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0F1724] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-4 font-medium">Canonical</th>
                <th className="py-3 px-4 font-medium">Broker Symbol</th>
                <th className="py-3 px-4 font-medium">Source</th>
                <th className="py-3 px-4 font-medium text-right">Bid</th>
                <th className="py-3 px-4 font-medium text-right">Ask</th>
                <th className="py-3 px-4 font-medium text-right">Spread</th>
                <th className="py-3 px-4 font-medium text-right">24h Change</th>
                <th className="py-3 px-4 font-medium">Session</th>
                <th className="py-3 px-4 font-medium text-right">Freshness</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {markets.map((m) => (
                <tr key={m.canonicalSymbol} className="hover:bg-slate-800/25">
                  <td className="py-3.5 px-4 font-medium text-slate-100">
                    {m.canonicalSymbol}
                    <div className="text-[11px] text-slate-500 font-normal">
                      {m.assetClass} · {m.config.baselineProtected ? 'Baseline' : 'Extended'}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular text-slate-300">
                    {m.brokerSymbol ?? 'Unmapped (awaiting MT5)'}
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular text-slate-400">
                    {m.dataSource}
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular text-right text-slate-200">
                    {m.bid !== null ? m.bid : '—'}
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular text-right text-slate-200">
                    {m.ask !== null ? m.ask : '—'}
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular text-right text-slate-300">
                    {m.spreadPoints !== null ? `${m.spreadPoints} pts` : '—'}
                  </td>
                  <td
                    className={`py-3.5 px-4 font-mono-tabular text-right ${
                      m.dailyChangePct === null
                        ? 'text-slate-500'
                        : m.dailyChangePct >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {m.dailyChangePct !== null
                      ? `${m.dailyChangePct >= 0 ? '+' : ''}${m.dailyChangePct.toFixed(2)}%`
                      : '—'}
                  </td>
                  <td className="py-3.5 px-4 text-slate-300">{m.session}</td>
                  <td className="py-3.5 px-4 font-mono-tabular text-right text-slate-400">
                    {m.freshnessSeconds !== null ? `${m.freshnessSeconds}s` : 'Unavailable'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Broker Contract Specification Matrix
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-4 font-medium">Symbol</th>
                <th className="py-2 px-4 font-medium text-right">Digits</th>
                <th className="py-2 px-4 font-medium text-right">Tick Size / Value</th>
                <th className="py-2 px-4 font-medium text-right">Contract Size</th>
                <th className="py-2 px-4 font-medium text-right">Vol Min / Step / Max</th>
                <th className="py-2 pl-4 font-medium text-right">Profit Currency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {markets.map((m) => (
                <tr key={m.canonicalSymbol}>
                  <td className="py-2.5 pr-4 font-medium text-slate-200">{m.canonicalSymbol}</td>
                  <td className="py-2.5 px-4 font-mono-tabular text-right text-slate-300">
                    {m.config.digits ?? '—'}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-right text-slate-300">
                    {m.config.tickSize !== null
                      ? `${m.config.tickSize} / ${m.config.tickValue}`
                      : '—'}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-right text-slate-300">
                    {m.config.contractSize ?? '—'}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-right text-slate-300">
                    {m.config.volumeMin !== null
                      ? `${m.config.volumeMin} / ${m.config.volumeStep} / ${m.config.volumeMax}`
                      : '—'}
                  </td>
                  <td className="py-2.5 pl-4 font-mono-tabular text-right text-slate-300">
                    {m.config.profitCurrency ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface MultiTimeframeViewProps {
  signals: SignalRecord[];
  onSelectSignal: (signal: SignalRecord) => void;
}

export const MultiTimeframeView: React.FC<MultiTimeframeViewProps> = ({
  signals,
  onSelectSignal,
}) => {
  const candidates = signals.filter((s) => s.timeframeEvidence.length > 0);
  const [selectedId, setSelectedId] = useState<string>(candidates[0]?.id ?? '');
  const active = candidates.find((c) => c.id === selectedId) ?? candidates[0];

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            D1 → H4 → H1 → M15 → M5 → M1 Evidence Hierarchy
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Confluence weights: D1 20% · H4 20% · H1 25% · M15 15% · M5 10% · M1 10%. Score reflects evidence strength, not win probability.
          </p>
        </div>
        {candidates.length > 0 && (
          <select
            value={active?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Select analyzed signal"
            className="bg-[#0B111B] border border-slate-700 rounded-md px-3 py-1.5 text-xs text-slate-200"
          >
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.canonicalSymbol} {c.direction} ({c.confluenceScore}/100 · {c.status})
              </option>
            ))}
          </select>
        )}
      </div>

      {!active ? (
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-12 text-center space-y-2">
          <h3 className="text-sm font-semibold text-slate-200">
            No Multi-Timeframe Analysis Snapshot Available
          </h3>
          <p className="text-xs text-slate-400 max-w-lg mx-auto">
            Connect the local Python agent or inspect the simulated fixture to examine closed-candle D1→M1 evidence, CRT boundaries, Fair Value Gaps, Order Blocks, and BOS/CHOCH detections.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs text-slate-400">
                {active.dataSource} · {active.readiness} · Strategy {active.strategyVersion}
              </div>
              <div className="text-lg font-semibold text-slate-100">
                {active.canonicalSymbol}{' '}
                <span className={active.direction === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}>
                  {active.direction}
                </span>{' '}
                — Confluence {active.confluenceScore}/100
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectSignal(active)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-700 text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200"
            >
              Open Full Signal Detail
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {active.timeframeEvidence.map((tf) => (
              <div
                key={tf.timeframe}
                className="rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span className="font-mono-tabular text-sm font-semibold text-slate-100">
                    {tf.timeframe} ({tf.weightPct}%)
                  </span>
                  <span
                    className={`font-mono-tabular text-xs font-medium ${
                      tf.bias === 'BULLISH'
                        ? 'text-emerald-400'
                        : tf.bias === 'BEARISH'
                          ? 'text-rose-400'
                          : 'text-slate-400'
                    }`}
                  >
                    {tf.bias} · {tf.contributionScore}/{tf.weightPct}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="text-slate-300 font-medium">
                    {tf.structureLabel ?? 'No structure note'}
                  </div>
                  <div className="text-slate-400">{tf.emaAlignment ?? '—'}</div>
                  <div className="text-slate-400">{tf.liquidityNote ?? 'No sweep noted'}</div>
                  <div className="font-mono-tabular text-slate-500 pt-1">
                    {tf.bosOrChoch !== 'NONE' ? `${tf.bosOrChoch}` : 'No structure break'}
                    {tf.sweepDetected ? ' · Sweep confirmed' : ''}
                    {tf.fvgZone ? ` · FVG ${tf.fvgZone.low}–${tf.fvgZone.high}` : ''}
                    {tf.orderBlockZone
                      ? ` · OB ${tf.orderBlockZone.low}–${tf.orderBlockZone.high}`
                      : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
