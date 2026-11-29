import crypto from 'node:crypto';
import { BRIDGE_CONSTANTS } from '../shared/bridgeValidation.ts';
import type {
  AgentConnectionStatus,
  AgentEventAckResponse,
  AgentEventPayload,
  AuditLogEntry,
  BacktestRun,
  BrokerDemoVerificationStatus,
  HeartbeatAckResponse,
  HeartbeatPayload,
  MarketInstrument,
  NotificationItem,
  PerformanceSummary,
  RiskSummary,
  SignalEvent,
  SignalRecord,
  SignalState,
  SystemHealth,
  UserRole,
  UserSettings,
} from '../shared/types.ts';

if (process.env.TRADING_SIGNAL_ONLY === 'false') {
  throw new Error(
    'FATAL SAFETY VIOLATION: TRADING_SIGNAL_ONLY cannot be set to false. This platform is strictly signal-only.'
  );
}

const LEGAL_TRANSITIONS: Record<SignalState, SignalState[]> = {
  CANDIDATE: ['AWAITING_CONFIRMATION', 'CONFIRMED', 'REJECTED', 'INVALIDATED', 'EXPIRED'],
  AWAITING_CONFIRMATION: ['CONFIRMED', 'REJECTED', 'INVALIDATED', 'EXPIRED'],
  CONFIRMED: ['ENTRY_REACHED', 'INVALIDATED', 'EXPIRED'],
  ENTRY_REACHED: ['ACTIVE', 'INVALIDATED', 'EXPIRED'],
  ACTIVE: ['CLOSED', 'INVALIDATED'],
  CLOSED: [],
  INVALIDATED: [],
  EXPIRED: [],
  REJECTED: [],
};

const EVENT_TYPE_DEFAULT_STATE: Partial<Record<AgentEventPayload['eventType'], SignalState>> = {
  'signal.confirmed': 'CONFIRMED',
  'signal.entry_reached': 'ENTRY_REACHED',
  'signal.active': 'ACTIVE',
  'signal.invalidated': 'INVALIDATED',
  'signal.expired': 'EXPIRED',
  'signal.closed': 'CLOSED',
  'signal.rejected': 'REJECTED',
};

function createInitialMarkets(): MarketInstrument[] {
  const baselineSymbols: Array<{
    canonicalSymbol: string;
    assetClass: 'METALS' | 'INDICES';
  }> = [
    { canonicalSymbol: 'XAUUSD', assetClass: 'METALS' },
    { canonicalSymbol: 'XAGUSD', assetClass: 'METALS' },
    { canonicalSymbol: 'US30', assetClass: 'INDICES' },
  ];

  return baselineSymbols.map((item) => ({
    canonicalSymbol: item.canonicalSymbol,
    brokerSymbol: null,
    assetClass: item.assetClass,
    enabled: true,
    bid: null,
    ask: null,
    spreadPoints: null,
    dailyChangePct: null,
    session: 'Awaiting Agent Telemetry',
    marketOpen: null,
    lastCandleTimeUtc: null,
    lastQuoteTimeUtc: null,
    freshnessSeconds: null,
    dataSource: 'UNAVAILABLE',
    qualityWarnings: ['No live Python/MT5 agent feed connected yet'],
    config: {
      canonicalSymbol: item.canonicalSymbol,
      brokerSymbol: null,
      assetClass: item.assetClass,
      enabled: true,
      baselineProtected: true,
      digits: null,
      point: null,
      tickSize: null,
      tickValue: null,
      contractSize: null,
      volumeMin: null,
      volumeMax: null,
      volumeStep: null,
      profitCurrency: null,
    },
  }));
}

export function formatZoneClock(timeZone: string): { formatted: string; hour: number; weekday: string } {
  const now = new Date();
  const formatted = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    hour12: false,
  }).format(now);
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
  }).format(now);
  return { formatted, hour: Number.parseInt(hourStr, 10) % 24, weekday };
}

export function isNyKillzoneActive(): boolean {
  const { hour, weekday } = formatZoneClock('America/New_York');
  if (weekday === 'Sat' || weekday === 'Sun') return false;
  return hour >= 7 && hour < 12;
}

export function evaluateIndependentDemoVerification(payload: HeartbeatPayload): {
  agentReportedDemoVerified: boolean;
  independentBrokerVerification: BrokerDemoVerificationStatus;
  monitoringEnabled: boolean;
  warning?: string;
} {
  const agentReportedDemoVerified =
    payload.accountMode === 'DEMO' && payload.demoVerified === true;

  const serverName = payload.accountServer.serverName.trim();
  const tradeModeCode = payload.accountServer.tradeModeCode;

  if (
    payload.accountMode !== 'DEMO' ||
    !payload.demoVerified ||
    (tradeModeCode !== undefined && tradeModeCode !== null && tradeModeCode !== 0) ||
    /(real|live)/i.test(serverName)
  ) {
    return {
      agentReportedDemoVerified,
      independentBrokerVerification: 'REJECTED_NON_DEMO',
      monitoringEnabled: false,
      warning:
        'Demo verification failed: accountMode must be DEMO, demoVerified=true, tradeModeCode=0 (if provided), and serverName must not reference a Real/Live server.',
    };
  }

  if (/(trial|demo)/i.test(serverName)) {
    return {
      agentReportedDemoVerified,
      independentBrokerVerification: 'SERVER_PATTERN_VERIFIED',
      monitoringEnabled: payload.mt5Connected,
      warning: payload.mt5Connected
        ? undefined
        : 'DEMO server verified, but MT5 terminal connection is currently false.',
    };
  }

  return {
    agentReportedDemoVerified,
    independentBrokerVerification: 'UNVERIFIED_SERVER_NAME',
    monitoringEnabled: false,
    warning:
      'Independent broker verification failed: accountServer.serverName does not match a recognized demo/trial server identifier.',
  };
}

function timingSafeMatch(expected: string, actual: string): boolean {
  const expBuf = Buffer.from(expected);
  const actBuf = Buffer.from(actual);
  if (expBuf.length !== actBuf.length) return false;
  return crypto.timingSafeEqual(expBuf, actBuf);
}

export interface CloudStoreOptions {
  bridgeToken?: string;
  previousBridgeToken?: string;
  staleThresholdMs?: number;
  nowFn?: () => number;
}

export class CloudTradingStore {
  private readonly startedAtMs: number;
  private readonly agentTokenConfigured: boolean;
  private readonly activeBridgeToken: string;
  private readonly previousBridgeToken: string | null;
  private readonly staleThresholdMs: number;
  private readonly nowFn: () => number;

  private markets: MarketInstrument[] = createInitialMarkets();
  private signals: SignalRecord[] = [];
  private signalByIdempotency = new Map<string, string>();
  private signalEvents: SignalEvent[] = [];
  private seenEventIds = new Map<string, AgentEventAckResponse>();
  private backtests: BacktestRun[] = [];
  private notifications: NotificationItem[] = [];
  private auditLogs: AuditLogEntry[] = [];

  private settings: UserSettings = {
    displayTimezone: process.env.DEFAULT_DISPLAY_TIMEZONE || 'Africa/Lagos',
    sessionTimezone: 'America/New_York',
    riskPerSignalPct: 0.75,
    maxDailyDrawdownPct: 2.0,
    maxPortfolioRiskPct: 2.0,
    tp1R: 1.5,
    tp1PartialPct: 50,
    tp2MinR: 1.8,
    signalExpiryMinutes: 180,
    candleStalenessMaxSeconds: 180,
    confluenceThreshold: 70,
    confluenceWeights: {
      D1: 20,
      H4: 20,
      H1: 25,
      M15: 15,
      M5: 10,
      M1: 10,
    },
    signalOnlyMode: true,
    watchlistSymbols: ['XAUUSD', 'XAGUSD', 'US30'],
    notifyOnConfirmed: true,
    notifyOnEntryReached: true,
    notifyOnCircuitBreaker: true,
  };

  private agentConnectedFlag = false;
  private agentState: Omit<
    AgentConnectionStatus,
    'agentConnected' | 'tokenConfigured' | 'previousTokenConfigured' | 'staleThresholdSeconds'
  > = {
    monitoringEnabled: false,
    agentId: null,
    agentVersion: null,
    mt5Connected: false,
    mt5TerminalBuild: null,
    accountMode: 'UNKNOWN',
    demoVerified: false,
    agentReportedDemoVerified: false,
    independentBrokerVerification: 'UNKNOWN',
    brokerName: null,
    accountServerName: null,
    accountCurrency: null,
    marketDataFeedStatus: 'UNKNOWN',
    lastSuccessfulDataRetrievalUtc: null,
    lastHeartbeatUtc: null,
    lastDataSyncUtc: null,
    lastEvaluationUtc: null,
    pendingOutboxCount: 0,
    lastError: null,
  };

  private riskSummary: RiskSummary = {
    signalOnlyMode: true,
    equityReference: null,
    balanceReference: null,
    accountCurrency: null,
    accountMode: 'UNKNOWN',
    demoVerified: false,
    riskPerSignalPct: 0.75,
    maxDailyDrawdownPct: 2.0,
    currentDailyDrawdownPct: 0,
    dailyStartEquity: null,
    brokerDayResetUtc: '22:00 UTC',
    maxAggregatePortfolioRiskPct: 2.0,
    currentAggregatePortfolioRiskPct: 0,
    circuitBreakerActive: false,
    circuitBreakerReason: null,
    concentrationWarnings: [],
    correlationWarnings: [],
    lastUpdatedUtc: null,
    dataSource: 'UNAVAILABLE',
  };

  private broadcastFn: ((eventType: string, payload: unknown) => void) | null = null;
  private wsClientCountFn: (() => number) | null = null;

  constructor(options: CloudStoreOptions = {}) {
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.startedAtMs = this.nowFn();
    this.staleThresholdMs =
      options.staleThresholdMs ?? BRIDGE_CONSTANTS.STALE_AGENT_THRESHOLD_SECONDS * 1000;

    const envPrimary = options.bridgeToken ?? process.env.AGENT_BRIDGE_TOKEN?.trim();
    const envPrev = options.previousBridgeToken ?? process.env.AGENT_BRIDGE_TOKEN_PREVIOUS?.trim();

    this.agentTokenConfigured = Boolean(envPrimary);
    this.activeBridgeToken = envPrimary || crypto.randomBytes(24).toString('hex');
    this.previousBridgeToken = envPrev || null;

    this.auditLogs.push({
      id: 'aud-boot-1',
      actorRole: 'SYSTEM',
      action: 'CLOUD_STORE_INITIALIZED',
      details:
        'Cloud API initialized in strict SIGNAL_ONLY mode with baseline universe XAUUSD, XAGUSD, US30.',
      occurredAtUtc: new Date(this.nowFn()).toISOString(),
    });
  }

  public attachBroadcast(
    broadcast: (eventType: string, payload: unknown) => void,
    getClientCount: () => number
  ) {
    this.broadcastFn = broadcast;
    this.wsClientCountFn = getClientCount;
  }

  public verifyAgentToken(providedToken: string | undefined): boolean {
    if (!providedToken) return false;
    const candidate = providedToken.trim();
    if (!candidate) return false;
    if (timingSafeMatch(this.activeBridgeToken, candidate)) {
      return true;
    }
    if (this.previousBridgeToken && timingSafeMatch(this.previousBridgeToken, candidate)) {
      return true;
    }
    return false;
  }

  private isHeartbeatFresh(): boolean {
    if (!this.agentState.lastHeartbeatUtc) return false;
    const lastBeatMs = Date.parse(this.agentState.lastHeartbeatUtc);
    if (Number.isNaN(lastBeatMs)) return false;
    const elapsed = this.nowFn() - lastBeatMs;
    return elapsed >= 0 && elapsed <= this.staleThresholdMs;
  }

  public sweepStaleAgent(): boolean {
    const fresh = this.isHeartbeatFresh();
    if (this.agentConnectedFlag && !fresh) {
      this.agentConnectedFlag = false;
      this.agentState = {
        ...this.agentState,
        monitoringEnabled: false,
        mt5Connected: false,
        marketDataFeedStatus: 'DISCONNECTED',
        lastError: `Heartbeat stale (> ${Math.round(this.staleThresholdMs / 1000)}s without renewal)`,
      };
      this.markets = this.markets.map((m) => ({
        ...m,
        dataSource: 'UNAVAILABLE',
        freshnessSeconds: null,
        session: 'Agent Stale / Disconnected',
        qualityWarnings: [
          `Agent heartbeat exceeded ${Math.round(this.staleThresholdMs / 1000)}s stale threshold`,
        ],
      }));
      this.pushNotification({
        severity: 'WARNING',
        eventType: 'agent.disconnected',
        title: 'Python Agent Disconnected (Stale Heartbeat)',
        message: `No heartbeat received within ${Math.round(this.staleThresholdMs / 1000)}s. Live feed marked disconnected.`,
      });
      this.appendAudit(
        'SYSTEM',
        'AGENT_HEARTBEAT_STALE',
        `Marked agent disconnected after exceeding ${Math.round(this.staleThresholdMs / 1000)}s threshold.`
      );
      this.broadcast('agent.disconnected', this.getAgentStatus());
      return true;
    }
    return false;
  }

  public getAgentStatus(): AgentConnectionStatus {
    const fresh = this.isHeartbeatFresh();
    return {
      ...this.agentState,
      agentConnected: fresh,
      monitoringEnabled: fresh ? this.agentState.monitoringEnabled : false,
      mt5Connected: fresh ? this.agentState.mt5Connected : false,
      staleThresholdSeconds: Math.round(this.staleThresholdMs / 1000),
      tokenConfigured: this.agentTokenConfigured,
      previousTokenConfigured: Boolean(this.previousBridgeToken),
    };
  }

  public getSystemHealth(): SystemHealth {
    const ny = formatZoneClock('America/New_York');
    const disp = formatZoneClock(this.settings.displayTimezone);
    const agent = this.getAgentStatus();

    return {
      status: 'OK',
      signalOnlyEnforced: true,
      cloudApiHealthy: true,
      databaseBackend: 'IN_MEMORY_CLOUD_STORE',
      firebaseConfigured: false,
      websocketClients: this.wsClientCountFn ? this.wsClientCountFn() : 0,
      uptimeSeconds: Math.floor((this.nowFn() - this.startedAtMs) / 1000),
      serverTimeUtc: new Date(this.nowFn()).toISOString(),
      agent,
      nySessionActive: isNyKillzoneActive(),
      nyTimeFormatted: `${ny.formatted} ET`,
      displayTimezone: this.settings.displayTimezone,
      displayTimeFormatted: disp.formatted,
    };
  }

  public getMarkets(): MarketInstrument[] {
    return this.markets;
  }

  public getMarketBySymbol(symbol: string): MarketInstrument | undefined {
    return this.markets.find((m) => m.canonicalSymbol.toUpperCase() === symbol.toUpperCase());
  }

  public getSignals(filters?: {
    symbol?: string;
    direction?: string;
    status?: string;
    timeframe?: string;
  }): SignalRecord[] {
    return this.signals.filter((s) => {
      if (filters?.symbol && s.canonicalSymbol !== filters.symbol.toUpperCase()) return false;
      if (filters?.direction && s.direction !== filters.direction.toUpperCase()) return false;
      if (filters?.status && s.status !== filters.status.toUpperCase()) return false;
      if (filters?.timeframe && s.signalTimeframe !== filters.timeframe.toUpperCase()) return false;
      return true;
    });
  }

  public getSignalById(id: string): SignalRecord | undefined {
    return this.signals.find((s) => s.id === id);
  }

  public getSignalEvents(signalId: string): SignalEvent[] {
    return this.signalEvents.filter((e) => e.signalId === signalId);
  }

  public getRiskSummary(): RiskSummary {
    return this.riskSummary;
  }

  public getBacktests(): BacktestRun[] {
    return this.backtests;
  }

  public getBacktestById(id: string): BacktestRun | undefined {
    return this.backtests.find((b) => b.id === id);
  }

  public getPerformanceSummary(): PerformanceSummary {
    const closedLive = this.signals.filter((s) => s.status === 'CLOSED' && s.realizedR !== null);
    if (closedLive.length === 0) {
      return {
        backtestStats: {
          sampleSize: 0,
          winRatePct: null,
          profitFactor: null,
          expectancyR: null,
          netR: null,
          maxDrawdownPct: null,
        },
        demoLiveStats: {
          sampleSize: 0,
          winRatePct: null,
          profitFactor: null,
          expectancyR: null,
          netR: null,
          maxDrawdownPct: null,
        },
        dataSource: this.getAgentStatus().agentConnected ? 'LIVE_DEMO_AGENT' : 'UNAVAILABLE',
      };
    }

    const wins = closedLive.filter((s) => (s.realizedR ?? 0) > 0);
    const grossWin = wins.reduce((acc, s) => acc + (s.realizedR ?? 0), 0);
    const grossLoss = Math.abs(
      closedLive
        .filter((s) => (s.realizedR ?? 0) <= 0)
        .reduce((acc, s) => acc + (s.realizedR ?? 0), 0)
    );
    const netR = closedLive.reduce((acc, s) => acc + (s.realizedR ?? 0), 0);

    return {
      backtestStats: {
        sampleSize: this.backtests.reduce((acc, b) => acc + b.tradeCount, 0),
        winRatePct: this.backtests[0]?.winRatePct ?? null,
        profitFactor: this.backtests[0]?.profitFactor ?? null,
        expectancyR: this.backtests[0]?.expectancyR ?? null,
        netR: null,
        maxDrawdownPct: this.backtests[0]?.maxDrawdownPct ?? null,
      },
      demoLiveStats: {
        sampleSize: closedLive.length,
        winRatePct: Number(((wins.length / closedLive.length) * 100).toFixed(1)),
        profitFactor: grossLoss > 0 ? Number((grossWin / grossLoss).toFixed(2)) : null,
        expectancyR: Number((netR / closedLive.length).toFixed(2)),
        netR: Number(netR.toFixed(2)),
        maxDrawdownPct: null,
      },
      dataSource: 'LIVE_DEMO_AGENT',
    };
  }

  public getNotifications(): NotificationItem[] {
    return this.notifications;
  }

  public acknowledgeNotification(id: string): boolean {
    const found = this.notifications.find((n) => n.id === id);
    if (!found) return false;
    found.acknowledged = true;
    return true;
  }

  public getAuditLogs(): AuditLogEntry[] {
    return this.auditLogs;
  }

  public getSettings(): UserSettings {
    return this.settings;
  }

  public updateWatchlist(symbols: string[], actorRole: UserRole): UserSettings {
    const normalized = Array.from(
      new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean))
    );
    this.settings = {
      ...this.settings,
      watchlistSymbols: normalized,
    };
    this.appendAudit(actorRole, 'WATCHLIST_UPDATED', `Watchlist updated: ${normalized.join(', ')}`);
    return this.settings;
  }

  public updateSettings(
    partial: Partial<UserSettings>,
    actorRole: UserRole
  ): { ok: true; settings: UserSettings } | { ok: false; error: string } {
    if (actorRole !== 'ADMIN') {
      return { ok: false, error: 'ADMIN role required to modify strategy or risk settings.' };
    }
    if ((partial as { signalOnlyMode?: boolean }).signalOnlyMode === false) {
      return {
        ok: false,
        error: 'Safety policy violation: signalOnlyMode cannot be disabled.',
      };
    }

    if (partial.confluenceWeights) {
      const sum = Object.values(partial.confluenceWeights).reduce((a, b) => a + b, 0);
      if (sum !== 100) {
        return {
          ok: false,
          error: `Confluence timeframe weights must sum to 100 (received ${sum}).`,
        };
      }
    }

    const nextRisk = partial.riskPerSignalPct ?? this.settings.riskPerSignalPct;
    const nextDd = partial.maxDailyDrawdownPct ?? this.settings.maxDailyDrawdownPct;
    const nextPort = partial.maxPortfolioRiskPct ?? this.settings.maxPortfolioRiskPct;
    if (
      nextRisk <= 0 ||
      nextRisk > 2 ||
      nextDd <= 0 ||
      nextDd > 5 ||
      nextPort <= 0 ||
      nextPort > 5
    ) {
      return {
        ok: false,
        error:
          'Risk parameters outside permitted safety bounds (risk <= 2%, drawdown/portfolio <= 5%).',
      };
    }

    this.settings = {
      ...this.settings,
      ...partial,
      signalOnlyMode: true,
      sessionTimezone: 'America/New_York',
    };

    this.riskSummary = {
      ...this.riskSummary,
      riskPerSignalPct: this.settings.riskPerSignalPct,
      maxDailyDrawdownPct: this.settings.maxDailyDrawdownPct,
      maxAggregatePortfolioRiskPct: this.settings.maxPortfolioRiskPct,
    };

    this.appendAudit(
      actorRole,
      'SETTINGS_UPDATED',
      `Risk=${this.settings.riskPerSignalPct}%, MaxDD=${this.settings.maxDailyDrawdownPct}%, TZ=${this.settings.displayTimezone}`
    );
    return { ok: true, settings: this.settings };
  }

  public ingestHeartbeat(
    payload: HeartbeatPayload
  ):
    | { ok: true; ack: HeartbeatAckResponse }
    | { ok: false; status: number; code: string; message: string } {
    const nowMs = this.nowFn();
    const nowUtc = new Date(nowMs).toISOString();
    const observedMs = Date.parse(payload.observedAtUtc);

    if (
      Number.isNaN(observedMs) ||
      observedMs - nowMs > BRIDGE_CONSTANTS.MAX_FUTURE_SKEW_MS ||
      nowMs - observedMs > BRIDGE_CONSTANTS.HEARTBEAT_MAX_AGE_MS
    ) {
      return {
        ok: false,
        status: 422,
        code: 'TIMESTAMP_OUT_OF_TOLERANCE',
        message: 'Heartbeat observedAtUtc is outside permitted tolerance [-15m, +5m] of server UTC.',
      };
    }

    const wasConnected = this.agentConnectedFlag && this.isHeartbeatFresh();
    const verification = evaluateIndependentDemoVerification(payload);

    this.agentConnectedFlag = true;
    this.agentState = {
      monitoringEnabled: verification.monitoringEnabled,
      agentId: payload.agentId,
      agentVersion: payload.agentVersion,
      mt5Connected: verification.monitoringEnabled ? payload.mt5Connected : false,
      mt5TerminalBuild: payload.mt5TerminalBuild ?? null,
      accountMode: payload.accountMode,
      demoVerified: verification.monitoringEnabled && verification.agentReportedDemoVerified,
      agentReportedDemoVerified: verification.agentReportedDemoVerified,
      independentBrokerVerification: verification.independentBrokerVerification,
      brokerName: payload.broker.name,
      accountServerName: payload.accountServer.serverName,
      accountCurrency: payload.accountServer.accountCurrency ?? null,
      marketDataFeedStatus: verification.monitoringEnabled
        ? payload.marketDataStatus.feedStatus
        : 'DISCONNECTED',
      lastSuccessfulDataRetrievalUtc: verification.monitoringEnabled
        ? payload.lastSuccessfulDataRetrievalUtc
        : this.agentState.lastSuccessfulDataRetrievalUtc,
      lastHeartbeatUtc: nowUtc,
      lastDataSyncUtc:
        verification.monitoringEnabled && payload.markets.length > 0
          ? nowUtc
          : this.agentState.lastDataSyncUtc,
      lastEvaluationUtc: payload.agentHealth.lastEvaluationUtc ?? this.agentState.lastEvaluationUtc,
      pendingOutboxCount: payload.agentHealth.pendingOutboxCount,
      lastError: verification.warning ?? payload.agentHealth.lastError ?? null,
    };

    if (verification.monitoringEnabled) {
      for (const incoming of payload.markets) {
        const idx = this.markets.findIndex((m) => m.canonicalSymbol === incoming.canonicalSymbol);
        if (idx >= 0) {
          this.markets[idx] = { ...incoming, dataSource: 'LIVE_DEMO_AGENT' };
        } else {
          this.markets.push({ ...incoming, dataSource: 'LIVE_DEMO_AGENT' });
        }
      }

      if (payload.riskSnapshot) {
        this.riskSummary = {
          ...this.riskSummary,
          ...payload.riskSnapshot,
          signalOnlyMode: true,
          accountMode: 'DEMO',
          demoVerified: true,
          accountCurrency:
            payload.riskSnapshot.accountCurrency ??
            payload.accountServer.accountCurrency ??
            this.riskSummary.accountCurrency,
          lastUpdatedUtc: nowUtc,
          dataSource: 'LIVE_DEMO_AGENT',
        };
      }
    } else {
      this.riskSummary = {
        ...this.riskSummary,
        accountMode: 'UNKNOWN',
        demoVerified: false,
        dataSource: 'UNAVAILABLE',
      };
    }

    if (!wasConnected) {
      this.pushNotification({
        severity: verification.monitoringEnabled ? 'INFO' : 'WARNING',
        eventType: 'agent.connected',
        title: verification.monitoringEnabled
          ? 'Python Demo Agent Connected'
          : 'Agent Connected (Demo Verification Blocked)',
        message: verification.monitoringEnabled
          ? `Agent ${payload.agentId} connected on verified server ${payload.accountServer.serverName}.`
          : verification.warning || 'Demo verification failed.',
      });
      this.appendAudit(
        'AGENT',
        verification.monitoringEnabled ? 'AGENT_CONNECTED' : 'AGENT_DEMO_VERIFICATION_BLOCKED',
        `agentId=${payload.agentId}, server=${payload.accountServer.serverName}, status=${verification.independentBrokerVerification}`
      );
      this.broadcast('agent.connected', this.getAgentStatus());
    }

    return {
      ok: true,
      ack: {
        ackId: `ack-hb-${crypto.randomUUID().slice(0, 8)}`,
        receivedAtUtc: nowUtc,
        monitoringEnabled: verification.monitoringEnabled,
        agentReportedDemoVerified: verification.agentReportedDemoVerified,
        independentBrokerVerification: verification.independentBrokerVerification,
        staleThresholdSeconds: Math.round(this.staleThresholdMs / 1000),
        recommendedHeartbeatIntervalSeconds:
          BRIDGE_CONSTANTS.RECOMMENDED_HEARTBEAT_INTERVAL_SECONDS,
        warning: verification.warning,
      },
    };
  }

  public ingestAgentEvent(
    payload: AgentEventPayload
  ):
    | { ok: true; status: number; ack: AgentEventAckResponse }
    | { ok: false; status: number; code: string; message: string } {
    const nowMs = this.nowFn();
    const nowUtc = new Date(nowMs).toISOString();

    // 1. Exact eventId idempotent deduplication (before time expiry so old outbox retries still ack safely)
    const priorAck = this.seenEventIds.get(payload.eventId);
    if (priorAck) {
      return {
        ok: true,
        status: 200,
        ack: {
          ...priorAck,
          deduplicated: true,
          receivedAtUtc: nowUtc,
        },
      };
    }

    // 2. Timestamp & replay guard on brand-new event IDs
    const occurredMs = Date.parse(payload.occurredAtUtc);
    if (
      Number.isNaN(occurredMs) ||
      occurredMs - nowMs > BRIDGE_CONSTANTS.MAX_FUTURE_SKEW_MS ||
      nowMs - occurredMs > BRIDGE_CONSTANTS.EVENT_MAX_AGE_MS
    ) {
      return {
        ok: false,
        status: 422,
        code: 'TIMESTAMP_OUT_OF_TOLERANCE',
        message: 'Event occurredAtUtc is outside permitted tolerance [-24h, +5m] of server UTC.',
      };
    }

    // 3. signal.created path
    if (payload.eventType === 'signal.created' && payload.signal) {
      const idemKey = payload.signal.idempotencyKey || payload.idempotencyKey;
      const existingSignalId = this.signalByIdempotency.get(idemKey);
      if (existingSignalId) {
        const existingSig = this.getSignalById(existingSignalId);
        const dupAck: AgentEventAckResponse = {
          accepted: true,
          persisted: true,
          deduplicated: true,
          ackId: `ack-idem-${crypto.randomUUID().slice(0, 8)}`,
          eventId: payload.eventId,
          signalId: existingSignalId,
          currentState: existingSig?.status ?? payload.signal.status,
          receivedAtUtc: nowUtc,
        };
        this.seenEventIds.set(payload.eventId, dupAck);
        return { ok: true, status: 200, ack: dupAck };
      }

      const storedSignal: SignalRecord = {
        ...payload.signal,
        dataSource: 'LIVE_DEMO_AGENT',
      };
      this.signals.unshift(storedSignal);
      this.signalByIdempotency.set(idemKey, storedSignal.id);

      const evt: SignalEvent = {
        eventId: payload.eventId,
        signalId: storedSignal.id,
        eventType: 'signal.created',
        fromState: null,
        toState: storedSignal.status,
        occurredAtUtc: payload.occurredAtUtc,
        receivedAtUtc: nowUtc,
        referencePrice: storedSignal.marketReferencePrice,
        reason: payload.reason ?? 'Created by Python CRT/ICT agent',
        dataSource: 'LIVE_DEMO_AGENT',
      };
      this.signalEvents.push(evt);

      const ack: AgentEventAckResponse = {
        accepted: true,
        persisted: true,
        deduplicated: false,
        ackId: `ack-${payload.eventId}`,
        eventId: payload.eventId,
        signalId: storedSignal.id,
        currentState: storedSignal.status,
        receivedAtUtc: nowUtc,
      };
      this.seenEventIds.set(payload.eventId, ack);
      this.broadcast('signal.created', storedSignal);

      return { ok: true, status: 201, ack };
    }

    // 4. Lifecycle transition / update event path
    const targetId = payload.signalId || payload.signal?.id;
    const existing = targetId ? this.getSignalById(targetId) : undefined;
    if (!existing) {
      return {
        ok: false,
        status: 422,
        code: 'SIGNAL_NOT_FOUND',
        message: `Referenced signal ${targetId ?? 'unknown'} not found.`,
      };
    }

    const nextState =
      payload.toState ?? EVENT_TYPE_DEFAULT_STATE[payload.eventType] ?? existing.status;

    if (nextState !== existing.status && !LEGAL_TRANSITIONS[existing.status].includes(nextState)) {
      return {
        ok: false,
        status: 422,
        code: 'ILLEGAL_STATE_TRANSITION',
        message: `Illegal lifecycle transition ${existing.status} -> ${nextState}.`,
      };
    }

    const prevState = existing.status;
    existing.status = nextState;
    existing.asOfUtc = payload.occurredAtUtc;
    if (payload.eventType === 'signal.closed') {
      existing.closedAtUtc = payload.occurredAtUtc;
      if (payload.realizedR !== undefined) {
        existing.realizedR = payload.realizedR;
      }
    }

    const evt: SignalEvent = {
      eventId: payload.eventId,
      signalId: existing.id,
      eventType: payload.eventType,
      fromState: prevState,
      toState: nextState,
      occurredAtUtc: payload.occurredAtUtc,
      receivedAtUtc: nowUtc,
      referencePrice: payload.referencePrice ?? existing.marketReferencePrice,
      reason: payload.reason ?? `Transitioned ${prevState} -> ${nextState}`,
      dataSource: 'LIVE_DEMO_AGENT',
    };
    this.signalEvents.push(evt);

    const ack: AgentEventAckResponse = {
      accepted: true,
      persisted: true,
      deduplicated: false,
      ackId: `ack-${payload.eventId}`,
      eventId: payload.eventId,
      signalId: existing.id,
      currentState: existing.status,
      receivedAtUtc: nowUtc,
    };
    this.seenEventIds.set(payload.eventId, ack);

    this.pushNotification({
      severity: nextState === 'INVALIDATED' ? 'WARNING' : 'INFO',
      eventType: payload.eventType,
      title: `${existing.canonicalSymbol} ${existing.direction} ${nextState}`,
      message: evt.reason,
      signalId: existing.id,
    });

    this.broadcast(payload.eventType, { signal: existing, event: evt });
    return { ok: true, status: 201, ack };
  }

  private pushNotification(item: Omit<NotificationItem, 'id' | 'createdAtUtc' | 'acknowledged'>) {
    this.notifications.unshift({
      ...item,
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      createdAtUtc: new Date(this.nowFn()).toISOString(),
      acknowledged: false,
    });
  }

  private appendAudit(actorRole: UserRole | 'AGENT' | 'SYSTEM', action: string, details: string) {
    this.auditLogs.unshift({
      id: `aud-${crypto.randomUUID().slice(0, 8)}`,
      actorRole,
      action,
      details,
      occurredAtUtc: new Date(this.nowFn()).toISOString(),
    });
  }

  private broadcast(eventType: string, payload: unknown) {
    if (this.broadcastFn) {
      this.broadcastFn(eventType, payload);
    }
  }
}

export function createCloudTradingStore(options?: CloudStoreOptions): CloudTradingStore {
  return new CloudTradingStore(options);
}

export const cloudStore = createCloudTradingStore();
