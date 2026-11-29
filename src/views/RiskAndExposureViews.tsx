import React from 'react';
import type { RiskSummary, SignalRecord } from '../../shared/types.ts';

interface RiskViewProps {
  riskSummary: RiskSummary | null;
  signals: SignalRecord[];
}

export const RiskManagementView: React.FC<RiskViewProps> = ({ riskSummary }) => {
  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Account Equity Reference</div>
          <div className="text-xl font-semibold font-mono-tabular text-slate-100">
            {riskSummary?.equityReference !== null && riskSummary?.equityReference !== undefined
              ? `${riskSummary.equityReference.toLocaleString()} ${riskSummary.accountCurrency ?? ''}`
              : 'Unavailable'}
          </div>
          <div className="text-xs text-slate-500">
            Mode: {riskSummary?.accountMode ?? 'UNKNOWN'} · {riskSummary?.dataSource ?? 'UNAVAILABLE'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Risk Per Signal Cap</div>
          <div className="text-xl font-semibold font-mono-tabular text-slate-100">
            {riskSummary ? `${riskSummary.riskPerSignalPct.toFixed(2)}%` : '0.75%'}
          </div>
          <div className="text-xs text-slate-500">Volume rounded down to step</div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Daily Drawdown Gate</div>
          <div className="text-xl font-semibold font-mono-tabular text-slate-100">
            {riskSummary
              ? `${riskSummary.currentDailyDrawdownPct.toFixed(2)}% / ${riskSummary.maxDailyDrawdownPct.toFixed(2)}%`
              : '0.00% / 2.00%'}
          </div>
          <div className="text-xs text-slate-500">
            Reset: {riskSummary?.brokerDayResetUtc ?? '22:00 UTC'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Daily Circuit Breaker</div>
          <div
            className={`text-xl font-semibold font-mono-tabular ${
              riskSummary?.circuitBreakerActive ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {riskSummary?.circuitBreakerActive ? 'TRIPPED' : 'ARMED / CLEAR'}
          </div>
          <div className="text-xs text-slate-500">
            {riskSummary?.circuitBreakerReason ?? 'Publication allowed within limits'}
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-[#111827] p-6 space-y-4">
        <h3 className="text-sm font-semibold text-slate-100">
          Non-Negotiable Risk Hard Gates
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-lg border border-slate-800 bg-[#0B111B] space-y-1.5">
            <div className="font-medium text-slate-200">Position Sizing Integrity</div>
            <p className="text-slate-400 leading-relaxed">
              Estimated lot size uses equity, stop distance, validated tick size/value, and contract size. Volume is always rounded down to broker step and rejected if minimum lot exceeds 0.75% equity risk.
            </p>
          </div>
          <div className="p-4 rounded-lg border border-slate-800 bg-[#0B111B] space-y-1.5">
            <div className="font-medium text-slate-200">Signal-Only Publication Gate</div>
            <p className="text-slate-400 leading-relaxed">
              Risk approval authorizes signal publication only (`APPROVED_FOR_PUBLICATION`). Broker execution functions (`mt5.order_send`) are permanently disabled across server and client.
            </p>
          </div>
        </div>

        {(riskSummary?.concentrationWarnings.length || riskSummary?.correlationWarnings.length) ? (
          <div className="pt-3 border-t border-slate-800 space-y-2 text-xs">
            {riskSummary.concentrationWarnings.map((w, idx) => (
              <div key={`c-${idx}`} className="text-amber-300">
                Concentration: {w}
              </div>
            ))}
            {riskSummary.correlationWarnings.map((w, idx) => (
              <div key={`r-${idx}`} className="text-amber-300">
                Correlation: {w}
              </div>
            ))}
          </div>
        ) : (
          <div className="pt-3 border-t border-slate-800 text-xs text-slate-500">
            No active concentration or correlation warnings.
          </div>
        )}
      </section>
    </div>
  );
};

export const PortfolioExposureView: React.FC<RiskViewProps> = ({ riskSummary, signals }) => {
  const openSignals = signals.filter((s) =>
    ['CONFIRMED', 'ENTRY_REACHED', 'ACTIVE'].includes(s.status)
  );
  const totalProposedRisk = openSignals.reduce((acc, s) => acc + s.proposedRiskPct, 0);

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Aggregate Open & Proposed Portfolio Risk
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Hard aggregate cap: {riskSummary?.maxAggregatePortfolioRiskPct.toFixed(2) ?? '2.00'}% across all non-terminal signals.
            </p>
          </div>
          <div className="font-mono-tabular text-lg font-semibold text-slate-100">
            {totalProposedRisk.toFixed(2)}% /{' '}
            {riskSummary?.maxAggregatePortfolioRiskPct.toFixed(2) ?? '2.00'}%
          </div>
        </div>

        <div className="w-full h-2.5 rounded-sm bg-slate-800 overflow-hidden">
          <div
            className={`h-full transition-all ${
              totalProposedRisk > (riskSummary?.maxAggregatePortfolioRiskPct ?? 2)
                ? 'bg-rose-500'
                : 'bg-cyan-400'
            }`}
            style={{
              width: `${Math.min(
                100,
                (totalProposedRisk / (riskSummary?.maxAggregatePortfolioRiskPct || 2)) * 100
              )}%`,
            }}
          />
        </div>
      </div>

      {openSignals.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-12 text-center space-y-2">
          <h3 className="text-sm font-semibold text-slate-200">Zero Proposed Portfolio Exposure</h3>
          <p className="text-xs text-slate-400">
            No confirmed, entry-reached, or active signals are currently consuming portfolio risk budget.
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-slate-800 bg-[#111827] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0F1724] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-4 font-medium">Symbol</th>
                <th className="py-3 px-4 font-medium">Direction</th>
                <th className="py-3 px-4 font-medium">State</th>
                <th className="py-3 px-4 font-medium text-right">Proposed Risk</th>
                <th className="py-3 px-4 font-medium text-right">Est. Lots</th>
                <th className="py-3 px-4 font-medium text-right">Est. Monetary Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {openSignals.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 px-4 font-medium text-slate-100">{s.canonicalSymbol}</td>
                  <td
                    className={`py-3 px-4 font-mono-tabular ${
                      s.direction === 'BUY' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {s.direction}
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-slate-300">{s.status}</td>
                  <td className="py-3 px-4 font-mono-tabular text-right text-slate-200">
                    {s.proposedRiskPct.toFixed(2)}%
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-right text-slate-200">
                    {s.estimatedPositionSize ?? '—'}
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-right text-slate-200">
                    {s.riskValidation.estimatedMonetaryRisk !== null
                      ? `${s.riskValidation.estimatedMonetaryRisk.toFixed(2)} ${s.accountCurrency ?? ''}`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
