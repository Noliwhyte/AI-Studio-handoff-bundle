import React, { useCallback, useEffect, useState } from 'react';
import type {
  AuditLogEntry,
  BacktestRun,
  MarketInstrument,
  NavigationSection,
  NotificationItem,
  PerformanceSummary,
  RiskSummary,
  SignalRecord,
  SimulatedBundle,
  SystemHealth,
  UserRole,
  UserSettings,
} from '../shared/types.ts';
import { api } from './services/api.ts';
import { Sidebar } from './components/Sidebar.tsx';
import { TopBar } from './components/TopBar.tsx';
import { SignalDetailDrawer } from './components/SignalDetailDrawer.tsx';
import { OverviewView } from './views/OverviewView.tsx';
import { SignalsView } from './views/SignalsViews.tsx';
import { MarketWatchView, MultiTimeframeView } from './views/MarketAndAnalysisViews.tsx';
import { PortfolioExposureView, RiskManagementView } from './views/RiskAndExposureViews.tsx';
import { BacktestingView, PerformanceView } from './views/BacktestAndPerformanceViews.tsx';
import {
  NotificationsView,
  SettingsView,
  SystemMonitorView,
} from './views/OperationsViews.tsx';

export function App() {
  const [activeSection, setActiveSection] = useState<NavigationSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);
  const [markets, setMarkets] = useState<MarketInstrument[]>([]);
  const [signals, setSignals] = useState<SignalRecord[]>([]);
  const [riskSummary, setRiskSummary] = useState<RiskSummary | null>(null);
  const [performance, setPerformance] = useState<PerformanceSummary | null>(null);
  const [backtests, setBacktests] = useState<BacktestRun[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [role, setRole] = useState<UserRole>('VIEWER');

  const [simulatedMode, setSimulatedMode] = useState(false);
  const [simulatedBundle, setSimulatedBundle] = useState<SimulatedBundle | null>(null);
  const [selectedSignal, setSelectedSignal] = useState<SignalRecord | null>(null);

  const fetchLiveCloudState = useCallback(async () => {
    try {
      const [
        healthRes,
        marketsRes,
        signalsRes,
        riskRes,
        perfRes,
        btRes,
        notifRes,
        auditRes,
        sessionRes,
        settingsRes,
      ] = await Promise.all([
        api.getSystemStatus(),
        api.getMarkets(),
        api.getSignals(),
        api.getRiskSummary(),
        api.getPerformanceSummary(),
        api.getBacktests(),
        api.getNotifications(),
        api.getAuditLogs(),
        api.getSession(),
        api.getSettings(),
      ]);
      setSystemHealth(healthRes);
      setMarkets(marketsRes.items);
      setSignals(signalsRes.items);
      setRiskSummary(riskRes);
      setPerformance(perfRes);
      setBacktests(btRes.items);
      setNotifications(notifRes.items);
      setAuditLogs(auditRes.items);
      setRole(sessionRes.role);
      setSettings(settingsRes);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reach cloud backend');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLiveCloudState();
  }, [fetchLiveCloudState]);

  // Real-time cloud WebSocket subscription
  useEffect(() => {
    let closed = false;
    let socket: WebSocket | null = null;
    let retryTimer: number | null = null;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      socket = new WebSocket(`${proto}//${window.location.host}/ws`);

      socket.onopen = () => {
        if (!closed) setWsConnected(true);
      };

      socket.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(msg.data);
          if (parsed?.eventType && parsed.eventType !== 'system.connected') {
            void fetchLiveCloudState();
          }
        } catch {
          // Ignore malformed frame
        }
      };

      socket.onclose = () => {
        if (closed) return;
        setWsConnected(false);
        retryTimer = window.setTimeout(connect, 5000);
      };
    };

    connect();
    return () => {
      closed = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      socket?.close();
    };
  }, [fetchLiveCloudState]);

  const handleToggleSimulated = async () => {
    if (simulatedMode) {
      setSimulatedMode(false);
      setSelectedSignal(null);
      return;
    }
    try {
      const bundle = await api.getSimulatedFixture();
      setSimulatedBundle(bundle);
      setSimulatedMode(true);
      setSelectedSignal(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load simulated fixture');
    }
  };

  const handleToggleRole = async () => {
    const nextRole: UserRole = role === 'VIEWER' ? 'ADMIN' : 'VIEWER';
    try {
      const res = await api.switchPreviewRole(nextRole);
      setRole(res.role);
    } catch {
      // Ignore error
    }
  };

  const handleAckNotification = async (id: string) => {
    if (simulatedMode && simulatedBundle) {
      setSimulatedBundle({
        ...simulatedBundle,
        notifications: simulatedBundle.notifications.map((n) =>
          n.id === id ? { ...n, acknowledged: true } : n
        ),
      });
      return;
    }
    await api.ackNotification(id);
    await fetchLiveCloudState();
  };

  const handleSaveSettings = async (partial: Partial<UserSettings>) => {
    const updated = await api.updateSettings(partial);
    setSettings(updated);
    await fetchLiveCloudState();
  };

  const handleSaveWatchlist = async (symbols: string[]) => {
    const updated = await api.updateWatchlist(symbols);
    setSettings(updated);
    await fetchLiveCloudState();
  };

  const activeMarkets = simulatedMode && simulatedBundle ? simulatedBundle.markets : markets;
  const activeSignals = simulatedMode && simulatedBundle ? simulatedBundle.signals : signals;
  const activeRisk = simulatedMode && simulatedBundle ? simulatedBundle.riskSummary : riskSummary;
  const activeBacktests =
    simulatedMode && simulatedBundle ? simulatedBundle.backtests : backtests;
  const activePerformance =
    simulatedMode && simulatedBundle ? simulatedBundle.performance : performance;
  const activeNotifications =
    simulatedMode && simulatedBundle ? simulatedBundle.notifications : notifications;

  const unreadCount = activeNotifications.filter((n) => !n.acknowledged).length;

  return (
    <div className="min-h-screen flex bg-[#0B111B] text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        unreadNotifications={unreadCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeSection={activeSection}
          systemHealth={systemHealth}
          simulatedMode={simulatedMode}
          onToggleSimulated={handleToggleSimulated}
          role={role}
          onToggleRole={handleToggleRole}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {simulatedMode && simulatedBundle && (
          <div className="bg-amber-500/12 border-b border-amber-500/30 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
            <span>{simulatedBundle.notice}</span>
            <button
              type="button"
              onClick={handleToggleSimulated}
              className="underline hover:text-amber-100 whitespace-nowrap"
            >
              Return to Live Cloud State
            </button>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {loadError && (
            <div className="mb-6 p-4 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-200 flex items-center justify-between gap-4">
              <span>Cloud backend error: {loadError}</span>
              <button
                type="button"
                onClick={() => void fetchLiveCloudState()}
                className="px-3 py-1.5 rounded-md border border-rose-400/40 hover:bg-rose-500/20 whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-28 rounded-lg border border-slate-800 bg-[#111827] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {activeSection === 'overview' && (
                <OverviewView
                  systemHealth={systemHealth}
                  markets={activeMarkets}
                  signals={activeSignals}
                  riskSummary={activeRisk}
                  simulatedMode={simulatedMode}
                  onNavigate={setActiveSection}
                  onSelectSignal={setSelectedSignal}
                  onToggleSimulated={handleToggleSimulated}
                />
              )}
              {activeSection === 'live-signals' && (
                <SignalsView
                  signals={activeSignals}
                  mode="live"
                  onSelectSignal={setSelectedSignal}
                />
              )}
              {activeSection === 'signal-history' && (
                <SignalsView
                  signals={activeSignals}
                  mode="history"
                  onSelectSignal={setSelectedSignal}
                />
              )}
              {activeSection === 'market-watch' && (
                <MarketWatchView markets={activeMarkets} />
              )}
              {activeSection === 'multi-timeframe' && (
                <MultiTimeframeView
                  signals={activeSignals}
                  onSelectSignal={setSelectedSignal}
                />
              )}
              {activeSection === 'risk-management' && (
                <RiskManagementView riskSummary={activeRisk} signals={activeSignals} />
              )}
              {activeSection === 'portfolio-exposure' && (
                <PortfolioExposureView riskSummary={activeRisk} signals={activeSignals} />
              )}
              {activeSection === 'backtesting' && (
                <BacktestingView backtests={activeBacktests} />
              )}
              {activeSection === 'performance' && (
                <PerformanceView performance={activePerformance} />
              )}
              {activeSection === 'notifications' && (
                <NotificationsView
                  notifications={activeNotifications}
                  onAck={handleAckNotification}
                />
              )}
              {activeSection === 'system-monitor' && (
                <SystemMonitorView
                  systemHealth={systemHealth}
                  wsConnected={wsConnected}
                  auditLogs={auditLogs}
                />
              )}
              {activeSection === 'settings' && (
                <SettingsView
                  settings={settings}
                  role={role}
                  onSaveSettings={handleSaveSettings}
                  onSaveWatchlist={handleSaveWatchlist}
                />
              )}
            </>
          )}
        </main>
      </div>

      <SignalDetailDrawer
        signal={selectedSignal}
        simulatedEvents={simulatedBundle?.signalEvents}
        onClose={() => setSelectedSignal(null)}
      />
    </div>
  );
}

export default App;
