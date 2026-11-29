import type {
  AgentConnectionStatus,
  AuditLogEntry,
  BacktestRun,
  MarketInstrument,
  NotificationItem,
  PerformanceSummary,
  RiskSummary,
  SignalEvent,
  SignalRecord,
  SimulatedBundle,
  SystemHealth,
  UserRole,
  UserSettings,
} from '../../shared/types.ts';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || body.error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getSystemStatus: () => requestJson<SystemHealth>('/api/system/status'),
  getAgentStatus: () => requestJson<AgentConnectionStatus>('/api/agent/status'),
  getMarkets: () =>
    requestJson<{ items: MarketInstrument[]; dataSource: string }>('/api/markets'),
  getSignals: (params?: {
    symbol?: string;
    direction?: string;
    status?: string;
    timeframe?: string;
  }) => {
    const q = new URLSearchParams();
    if (params?.symbol) q.set('symbol', params.symbol);
    if (params?.direction) q.set('direction', params.direction);
    if (params?.status) q.set('status', params.status);
    if (params?.timeframe) q.set('timeframe', params.timeframe);
    const qs = q.toString();
    return requestJson<{ items: SignalRecord[]; total: number }>(
      `/api/signals${qs ? `?${qs}` : ''}`
    );
  },
  getSignalEvents: (signalId: string) =>
    requestJson<{ items: SignalEvent[] }>(`/api/signals/${encodeURIComponent(signalId)}/events`),
  getRiskSummary: () => requestJson<RiskSummary>('/api/risk/summary'),
  getPerformanceSummary: () => requestJson<PerformanceSummary>('/api/performance/summary'),
  getBacktests: () => requestJson<{ items: BacktestRun[] }>('/api/backtests'),
  getNotifications: () => requestJson<{ items: NotificationItem[] }>('/api/notifications'),
  ackNotification: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/notifications/${encodeURIComponent(id)}/ack`, {
      method: 'POST',
    }),
  getAuditLogs: () => requestJson<{ items: AuditLogEntry[] }>('/api/audit-logs'),
  getSession: () =>
    requestJson<{ role: UserRole; firebaseAuthEnabled: boolean; note: string }>(
      '/api/auth/session'
    ),
  switchPreviewRole: (role: UserRole) =>
    requestJson<{ role: UserRole }>('/api/auth/role', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),
  getSettings: () => requestJson<UserSettings>('/api/user/settings'),
  updateWatchlist: (symbols: string[]) =>
    requestJson<UserSettings>('/api/user/watchlist', {
      method: 'POST',
      body: JSON.stringify({ symbols }),
    }),
  updateSettings: (partial: Partial<UserSettings>) =>
    requestJson<UserSettings>('/api/user/settings', {
      method: 'POST',
      body: JSON.stringify(partial),
    }),
  getSimulatedFixture: () => requestJson<SimulatedBundle>('/api/simulated/fixture'),
};
