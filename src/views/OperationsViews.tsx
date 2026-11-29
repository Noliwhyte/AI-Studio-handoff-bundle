import React, { useState } from 'react';
import type {
  AuditLogEntry,
  NotificationItem,
  SystemHealth,
  UserRole,
  UserSettings,
} from '../../shared/types.ts';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onAck: (id: string) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  onAck,
}) => {
  return (
    <div className="space-y-4">
      {notifications.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-[#111827] p-12 text-center space-y-2">
          <h2 className="text-sm font-semibold text-slate-200">No Notifications</h2>
          <p className="text-xs text-slate-400">
            Signal transitions, agent connection events, and risk circuit-breaker alerts appear here in real time.
          </p>
        </div>
      ) : (
        notifications.map((n) => (
          <div
            key={n.id}
            className="rounded-lg border border-slate-800 bg-[#111827] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="text-xs text-slate-400 font-mono-tabular">
                {n.severity} · {n.eventType} · {new Date(n.createdAtUtc).toLocaleString()}
              </div>
              <div className="text-sm font-medium text-slate-100">{n.title}</div>
              <div className="text-xs text-slate-400">{n.message}</div>
            </div>
            {!n.acknowledged ? (
              <button
                type="button"
                onClick={() => onAck(n.id)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 text-slate-200 hover:border-cyan-500/40 shrink-0"
              >
                Acknowledge
              </button>
            ) : (
              <span className="text-xs text-slate-500 shrink-0">Acknowledged</span>
            )}
          </div>
        ))
      )}
    </div>
  );
};

interface SystemMonitorViewProps {
  systemHealth: SystemHealth | null;
  wsConnected: boolean;
  auditLogs: AuditLogEntry[];
}

export const SystemMonitorView: React.FC<SystemMonitorViewProps> = ({
  systemHealth,
  wsConnected,
  auditLogs,
}) => {
  const agent = systemHealth?.agent;

  const components = [
    {
      name: 'Cloud Node.js API',
      status: systemHealth?.cloudApiHealthy ? 'Healthy' : 'Unknown',
      detail: `Uptime ${systemHealth?.uptimeSeconds ?? 0}s · Signal-Only Enforced`,
    },
    {
      name: 'Dashboard WebSocket',
      status: wsConnected ? 'Connected' : 'Reconnecting',
      detail: `${systemHealth?.websocketClients ?? 0} active client(s)`,
    },
    {
      name: 'Cloud Persistence Layer',
      status: systemHealth?.firebaseConfigured ? 'Firestore Active' : 'In-Memory Cloud Store',
      detail: 'Firestore ready for user provisioning when enabled',
    },
    {
      name: 'Windows Python Agent',
      status: agent?.agentConnected ? 'Connected' : 'Disconnected',
      detail: agent?.agentId
        ? `${agent.agentId} (${agent.agentVersion}) · Stale threshold ${agent.staleThresholdSeconds}s`
        : 'Awaiting outbound POST /api/agent/heartbeat',
    },
    {
      name: 'Exness MT5 Terminal',
      status: agent?.monitoringEnabled ? 'Monitoring Active' : agent?.mt5Connected ? 'Blocked' : 'Disconnected',
      detail: agent?.accountServerName
        ? `${agent.brokerName ?? 'Broker'} · ${agent.accountServerName} · ${agent.independentBrokerVerification}`
        : `Account mode: ${agent?.accountMode ?? 'UNKNOWN'} (${agent?.independentBrokerVerification ?? 'UNKNOWN'})`,
    },
    {
      name: 'Bridge Auth Secret',
      status: agent?.tokenConfigured ? 'Env Secret Configured' : 'Ephemeral Dev Token',
      detail: agent?.previousTokenConfigured
        ? 'Rotation token (AGENT_BRIDGE_TOKEN_PREVIOUS) also active'
        : 'Set AGENT_BRIDGE_TOKEN in server Secrets for persistent agent auth',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {components.map((c) => (
          <div key={c.name} className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-1.5">
            <div className="text-xs text-slate-400">{c.name}</div>
            <div className="text-base font-semibold text-slate-100">{c.status}</div>
            <div className="text-xs text-slate-500">{c.detail}</div>
          </div>
        ))}
      </div>

      <section className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-100">
            Outbound Python Agent Bridge Contract
          </h3>
          <a
            href="/api/bridge/openapi.json"
            target="_blank"
            rel="noreferrer"
            className="text-xs font-mono-tabular text-cyan-400 hover:text-cyan-300 underline"
          >
            GET /api/bridge/openapi.json
          </a>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          The local Windows Python engine initiates outbound HTTPS requests to this cloud service—never expose your local PC or MT5 port inbound. Include{' '}
          <code className="font-mono-tabular text-cyan-300">X-Agent-Token</code> matching{' '}
          <code className="font-mono-tabular text-cyan-300">AGENT_BRIDGE_TOKEN</code>.
        </p>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs font-mono-tabular">
          <div className="p-3.5 rounded-md bg-[#0B111B] border border-slate-800 space-y-1 text-slate-300">
            <div className="text-cyan-400">POST /api/agent/heartbeat</div>
            <div className="text-slate-500">
              {`{ "agentId", "agentVersion", "observedAtUtc", "mt5Connected", "accountMode", "demoVerified", "broker", "accountServer", "markets", "marketDataStatus", "timeframeAvailability", "lastSuccessfulDataRetrievalUtc", "agentHealth" }`}
            </div>
          </div>
          <div className="p-3.5 rounded-md bg-[#0B111B] border border-slate-800 space-y-1 text-slate-300">
            <div className="text-cyan-400">POST /api/agent/events</div>
            <div className="text-slate-500">
              {`{ "eventId", "idempotencyKey", "eventType", "occurredAtUtc", "strategyVersion", "agentId", "signal" | "signalId" }`}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-[#111827] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-100">Audit Trail</h3>
        <div className="divide-y divide-slate-800/70 text-xs">
          {auditLogs.slice(0, 12).map((log) => (
            <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-mono-tabular text-cyan-300 mr-2">{log.actorRole}</span>
                <span className="font-medium text-slate-200 mr-2">{log.action}</span>
                <span className="text-slate-400">{log.details}</span>
              </div>
              <span className="font-mono-tabular text-slate-500 shrink-0">
                {new Date(log.occurredAtUtc).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

interface SettingsViewProps {
  settings: UserSettings | null;
  role: UserRole;
  onSaveSettings: (partial: Partial<UserSettings>) => Promise<void>;
  onSaveWatchlist: (symbols: string[]) => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  role,
  onSaveSettings,
  onSaveWatchlist,
}) => {
  const [riskPerSignal, setRiskPerSignal] = useState(
    String(settings?.riskPerSignalPct ?? 0.75)
  );
  const [maxDd, setMaxDd] = useState(String(settings?.maxDailyDrawdownPct ?? 2.0));
  const [maxPort, setMaxPort] = useState(String(settings?.maxPortfolioRiskPct ?? 2.0));
  const [timezone, setTimezone] = useState(settings?.displayTimezone ?? 'Africa/Lagos');
  const [watchlistText, setWatchlistText] = useState(
    (settings?.watchlistSymbols ?? ['XAUUSD', 'XAGUSD', 'US30']).join(', ')
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!settings) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);
    try {
      await onSaveSettings({
        riskPerSignalPct: Number.parseFloat(riskPerSignal),
        maxDailyDrawdownPct: Number.parseFloat(maxDd),
        maxPortfolioRiskPct: Number.parseFloat(maxPort),
        displayTimezone: timezone,
      });
      setFeedback('Risk & display configuration saved and audit-logged.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings');
    }
  };

  const handleWatchlistSave = async () => {
    setFeedback(null);
    setErrorMsg(null);
    try {
      const list = watchlistText
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      await onSaveWatchlist(list);
      setFeedback('Watchlist updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update watchlist');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {role !== 'ADMIN' && (
        <div className="p-4 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-200">
          Current role is VIEWER (read-only). Switch to ADMIN in the top bar to test audited configuration updates.
        </div>
      )}

      {feedback && (
        <div className="p-3.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-300">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-lg border border-slate-800 bg-[#111827] p-6 space-y-5"
      >
        <div className="border-b border-slate-800 pb-3">
          <h2 className="text-sm font-semibold text-slate-100">
            Risk Governance & Session Configuration
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Signal-only mode is permanently locked ON. Session window uses America/New_York with automatic DST handling.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5 block">
            <span className="text-slate-400">Risk Per Signal (%)</span>
            <input
              type="number"
              step="0.05"
              value={riskPerSignal}
              onChange={(e) => setRiskPerSignal(e.target.value)}
              disabled={role !== 'ADMIN'}
              className="w-full bg-[#0B111B] border border-slate-700 rounded-md px-3 py-2 text-slate-100 font-mono-tabular disabled:opacity-50"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-slate-400">Max Daily Drawdown Circuit Breaker (%)</span>
            <input
              type="number"
              step="0.1"
              value={maxDd}
              onChange={(e) => setMaxDd(e.target.value)}
              disabled={role !== 'ADMIN'}
              className="w-full bg-[#0B111B] border border-slate-700 rounded-md px-3 py-2 text-slate-100 font-mono-tabular disabled:opacity-50"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-slate-400">Max Aggregate Portfolio Risk (%)</span>
            <input
              type="number"
              step="0.1"
              value={maxPort}
              onChange={(e) => setMaxPort(e.target.value)}
              disabled={role !== 'ADMIN'}
              className="w-full bg-[#0B111B] border border-slate-700 rounded-md px-3 py-2 text-slate-100 font-mono-tabular disabled:opacity-50"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-slate-400">Display Timezone (IANA)</span>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              disabled={role !== 'ADMIN'}
              className="w-full bg-[#0B111B] border border-slate-700 rounded-md px-3 py-2 text-slate-100 disabled:opacity-50"
            >
              <option value="Africa/Lagos">Africa/Lagos</option>
              <option value="UTC">UTC</option>
              <option value="America/New_York">America/New_York</option>
              <option value="Europe/London">Europe/London</option>
            </select>
          </label>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-800">
          <div className="text-xs text-slate-400">
            Signal-Only Mode:{' '}
            <span className="font-mono-tabular text-emerald-400">LOCKED ON</span>
          </div>
          <button
            type="submit"
            disabled={role !== 'ADMIN'}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-40 transition-colors"
          >
            Save Risk Settings
          </button>
        </div>
      </form>

      <div className="rounded-lg border border-slate-800 bg-[#111827] p-6 space-y-4">
        <h3 className="text-sm font-semibold text-slate-100">Watchlist Preferences</h3>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={watchlistText}
            onChange={(e) => setWatchlistText(e.target.value)}
            className="flex-1 bg-[#0B111B] border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100 font-mono-tabular"
            placeholder="XAUUSD, XAGUSD, US30"
          />
          <button
            type="button"
            onClick={handleWatchlistSave}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-700 text-slate-200 hover:border-cyan-500/40"
          >
            Update Watchlist
          </button>
        </div>
      </div>
    </div>
  );
};
