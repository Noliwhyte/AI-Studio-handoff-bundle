import React from 'react';
import type { BacktestRun, PerformanceSummary } from '../../shared/types.ts';

interface BacktestingViewProps {
  backtests: BacktestRun[];
}

export const BacktestingView: React.FC<BacktestingViewProps> = ({ backtests }) => {
  const run = backtests[0];

  if (!run) {
    return (
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-12 text-center space-y-2">
        <h2 className="text-sm font-semibold text-slate-200">
          No Backtest Runs Uploaded
        </h2>
        <p className="text-xs text-slate-400 max-w-lg mx-auto">
          Out-of-sample CRT backtest runs from the Python engine appear here with commission, spread, slippage, stop-first assumptions, and missing-data disclosures. Use Inspect Simulated Fixture to preview the backtest layout.
        </p>
      </div>
    );
  }

  const maxR = Math.max(...run.equityCurve.map((p) => p.equityR), 1);
  const minR = Math.min(...run.equityCurve.map((p) => p.equityR), 0);
  const span = maxR - minR || 1;
  const points = run.equityCurve
    .map((pt, idx) => {
      const x = 24 + (idx / Math.max(1, run.equityCurve.length - 1)) * 552;
      const y = 148 - ((pt.equityR - minR) / span) * 124;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-2">
        <div className="text-xs text-amber-400 font-mono-tabular">
          {run.dataSource} · {run.strategyVersion} · {run.timeframe}
        </div>
        <h2 className="text-base font-semibold text-slate-100">{run.label}</h2>
        <div className="text-xs text-slate-400">
          Commission ${run.commissionPerLotUsd}/lot · Spread {run.spreadAssumedPoints} pts · Slippage{' '}
          {run.slippagePoints} pts · Stop-first rule: {run.stopFirstRule ? 'Enabled' : 'Disabled'} · Out-of-sample from{' '}
          {run.outOfSampleStartUtc.slice(0, 10)}
        </div>
      </div>

      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Sample Size', value: `${run.tradeCount} trades` },
          { label: 'Win Rate', value: `${run.winRatePct.toFixed(1)}%` },
          { label: 'Profit Factor', value: run.profitFactor.toFixed(2) },
          { label: 'Expectancy', value: `${run.expectancyR.toFixed(2)} R` },
          { label: 'Max Drawdown', value: `${run.maxDrawdownPct.toFixed(1)}%` },
          { label: 'Sharpe', value: run.sharpeRatio.toFixed(2) },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-lg border border-slate-800 bg-[#111827] p-4">
            <div className="text-xs text-slate-400">{kpi.label}</div>
            <div className="text-lg font-semibold font-mono-tabular text-slate-100 mt-1">
              {kpi.value}
            </div>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">
              Cumulative Out-of-Sample R Curve
            </h3>
            <span className="text-xs font-mono-tabular text-emerald-400">
              +{run.netReturnPct.toFixed(1)}% net
            </span>
          </div>
          <svg viewBox="0 0 600 170" className="w-full h-44 bg-[#0B111B] rounded-md border border-slate-800/80">
            <polyline
              fill="none"
              stroke="#22d3ee"
              strokeWidth="2"
              points={points}
            />
          </svg>
          <p className="text-xs text-slate-500">{run.sharpeAnnualizationNote}</p>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-200">Breakdown by Instrument</h3>
          <div className="divide-y divide-slate-800/80 text-xs">
            {run.bySymbol.map((row) => (
              <div key={row.symbol} className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-medium text-slate-200">{row.symbol}</div>
                  <div className="text-slate-500">{row.trades} trades</div>
                </div>
                <div className="text-right font-mono-tabular">
                  <div className="text-emerald-400">+{row.netR.toFixed(1)}R</div>
                  <div className="text-slate-400">{row.winRatePct.toFixed(1)}% win</div>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-1">
            <div className="text-xs font-medium text-slate-300">Missing Data Report</div>
            {run.missingDataReport.map((line, i) => (
              <div key={i} className="text-xs text-slate-500">
                {line}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

interface PerformanceViewProps {
  performance: PerformanceSummary | null;
}

export const PerformanceView: React.FC<PerformanceViewProps> = ({ performance }) => {
  const bt = performance?.backtestStats;
  const demo = performance?.demoLiveStats;

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-800 bg-[#111827] p-5 text-xs text-slate-400 leading-relaxed">
        Historical backtest outcomes and live DEMO outcomes are strictly segregated. Confluence scores measure evidence strength only and never represent win probability or guaranteed performance.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-semibold text-slate-100">
              Demo Signal Performance (Forward)
            </h2>
            <span className="text-xs font-mono-tabular text-slate-400">
              n = {demo?.sampleSize ?? 0}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <div className="text-slate-500">Win Rate</div>
              <div className="text-lg font-semibold font-mono-tabular text-slate-100 mt-0.5">
                {demo?.winRatePct !== null && demo?.winRatePct !== undefined
                  ? `${demo.winRatePct}%`
                  : 'Insufficient sample'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Expectancy (R)</div>
              <div className="text-lg font-semibold font-mono-tabular text-slate-100 mt-0.5">
                {demo?.expectancyR !== null && demo?.expectancyR !== undefined
                  ? `${demo.expectancyR} R`
                  : '—'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Net Realized R</div>
              <div className="text-lg font-semibold font-mono-tabular text-slate-100 mt-0.5">
                {demo?.netR !== null && demo?.netR !== undefined ? `${demo.netR} R` : '—'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Profit Factor</div>
              <div className="text-lg font-semibold font-mono-tabular text-slate-100 mt-0.5">
                {demo?.profitFactor !== null && demo?.profitFactor !== undefined
                  ? demo.profitFactor
                  : '—'}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#111827] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-semibold text-slate-100">
              Historical Backtest Summary
            </h2>
            <span className="text-xs font-mono-tabular text-slate-400">
              n = {bt?.sampleSize ?? 0}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <div className="text-slate-500">Win Rate</div>
              <div className="text-lg font-semibold font-mono-tabular text-slate-100 mt-0.5">
                {bt?.winRatePct !== null && bt?.winRatePct !== undefined
                  ? `${bt.winRatePct}%`
                  : 'No runs'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Expectancy (R)</div>
              <div className="text-lg font-semibold font-mono-tabular text-slate-100 mt-0.5">
                {bt?.expectancyR !== null && bt?.expectancyR !== undefined
                  ? `${bt.expectancyR} R`
                  : '—'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Max Drawdown</div>
              <div className="text-lg font-semibold font-mono-tabular text-slate-100 mt-0.5">
                {bt?.maxDrawdownPct !== null && bt?.maxDrawdownPct !== undefined
                  ? `${bt.maxDrawdownPct}%`
                  : '—'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Profit Factor</div>
              <div className="text-lg font-semibold font-mono-tabular text-slate-100 mt-0.5">
                {bt?.profitFactor !== null && bt?.profitFactor !== undefined
                  ? bt.profitFactor
                  : '—'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
