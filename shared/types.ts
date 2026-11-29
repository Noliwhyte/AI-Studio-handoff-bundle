export type Timeframe = 'D1' | 'H4' | 'H1' | 'M15' | 'M5' | 'M1';

export type SignalDirection = 'BUY' | 'SELL';

export type SignalState =
  | 'CANDIDATE'
  | 'AWAITING_CONFIRMATION'
  | 'CONFIRMED'
  | 'ENTRY_REACHED'
  | 'ACTIVE'
  | 'CLOSED'
  | 'INVALIDATED'
  | 'EXPIRED'
  | 'REJECTED';

export type ConfluenceReadiness =
  | 'AWAITING_CONFIRMATION'
  | 'READY_FOR_REVIEW'
  | 'REJECTED';

export type RiskOutcome =
  | 'APPROVED_FOR_PUBLICATION'
  | 'REJECTED'
  | 'CIRCUIT_BREAKER';

export type DataSourceMode = 'LIVE_DEMO_AGENT' | 'SIMULATED' | 'UNAVAILABLE';

export type UserRole = 'ADMIN' | 'VIEWER';

export type NavigationSection =
  | 'overview'
  | 'live-signals'
  | 'market-watch'
  | 'multi-timeframe'
  | 'risk-management'
  | 'portfolio-exposure'
  | 'backtesting'
  | 'performance'
  | 'signal-history'
  | 'notifications'
  | 'system-monitor'
  | 'settings';

export type BrokerDemoVerificationStatus =
  | 'UNKNOWN'
  | 'SERVER_PATTERN_VERIFIED'
  | 'UNVERIFIED_SERVER_NAME'
  | 'REJECTED_NON_DEMO';

export interface TimeframeWeightConfig {
  D1: number;
  H4: number;
  H1: number;
  M15: number;
  M5: number;
  M1: number;
}

export interface InstrumentConfig {
  canonicalSymbol: string;
  brokerSymbol: string | null;
  assetClass: 'METALS' | 'INDICES' | 'FOREX' | 'CRYPTO' | 'COMMODITIES';
  enabled: boolean;
  baselineProtected: boolean;
  digits: number | null;
  point: number | null;
  tickSize: number | null;
  tickValue: number | null;
  contractSize: number | null;
  volumeMin: number | null;
  volumeMax: number | null;
  volumeStep: number | null;
  profitCurrency: string | null;
}

export interface MarketInstrument {
  canonicalSymbol: string;
  brokerSymbol: string | null;
  assetClass: InstrumentConfig['assetClass'];
  enabled: boolean;
  bid: number | null;
  ask: number | null;
  spreadPoints: number | null;
  dailyChangePct: number | null;
  session: string;
  marketOpen: boolean | null;
  lastCandleTimeUtc: string | null;
  lastQuoteTimeUtc: string | null;
  freshnessSeconds: number | null;
  dataSource: DataSourceMode;
  qualityWarnings: string[];
  config: InstrumentConfig;
}

export interface BrokerIdentification {
  name: string;
  company?: string | null;
}

export interface AccountServerIdentification {
  serverName: string;
  accountLoginMasked?: string | null;
  accountCurrency?: string | null;
  tradeModeCode?: number | null;
}

export interface MarketDataStatusReport {
  feedStatus: 'LIVE' | 'STALE' | 'MARKET_CLOSED' | 'DISCONNECTED';
  staleSymbols: string[];
  gapDetectedSymbols: string[];
  lastFeedError: string | null;
}

export interface TimeframeAvailabilityEntry {
  available: boolean;
  closedBarCount: number;
  latestClosedBarUtc: string | null;
  stale: boolean;
}

export interface AgentHealthReport {
  uptimeSeconds: number;
  cpuPercent?: number | null;
  memoryMb?: number | null;
  sqliteOk: boolean;
  pendingOutboxCount: number;
  lastEvaluationUtc: string | null;
  lastError: string | null;
}

export interface HeartbeatPayload {
  agentId: string;
  agentVersion: string;
  observedAtUtc: string;
  mt5Connected: boolean;
  mt5TerminalBuild?: string | null;
  accountMode: 'DEMO' | 'REAL_BLOCKED' | 'UNKNOWN';
  demoVerified: boolean;
  broker: BrokerIdentification;
  accountServer: AccountServerIdentification;
  markets: MarketInstrument[];
  marketDataStatus: MarketDataStatusReport;
  timeframeAvailability: Record<string, Record<Timeframe, TimeframeAvailabilityEntry>>;
  lastSuccessfulDataRetrievalUtc: string | null;
  agentHealth: AgentHealthReport;
  riskSnapshot?: Partial<RiskSummary>;
}

export interface HeartbeatAckResponse {
  ackId: string;
  receivedAtUtc: string;
  monitoringEnabled: boolean;
  agentReportedDemoVerified: boolean;
  independentBrokerVerification: BrokerDemoVerificationStatus;
  staleThresholdSeconds: number;
  recommendedHeartbeatIntervalSeconds: number;
  warning?: string;
}

export interface TimeframeEvidence {
  timeframe: Timeframe;
  weightPct: number;
  contributionScore: number;
  bias: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'UNAVAILABLE';
  sourceCandleUtc: string | null;
  confirmedAtUtc: string | null;
  emaAlignment: string | null;
  structureLabel: string | null;
  liquidityNote: string | null;
  fvgZone: { low: number; high: number; mitigated: boolean } | null;
  orderBlockZone: { low: number; high: number; direction: SignalDirection } | null;
  bosOrChoch: 'BOS' | 'CHOCH' | 'NONE';
  sweepDetected: boolean;
  missingOrStale: boolean;
  notes: string[];
}

export interface CrtAnalysisContext {
  strategyVersion: string;
  dailyEma20: number | null;
  dailyEma50: number | null;
  dailyEquilibrium: number | null;
  premiumDiscountZone: 'PREMIUM' | 'DISCOUNT' | 'EQUILIBRIUM' | 'UNAVAILABLE';
  h4CrtHigh: number | null;
  h4CrtLow: number | null;
  previousDayHigh: number | null;
  previousDayLow: number | null;
  h1SweepLevel: number | null;
  h1ReclaimConfirmed: boolean;
  atr14: number | null;
  nyKillzoneActive: boolean;
}

export interface RiskValidationResult {
  outcome: RiskOutcome;
  proposedRiskPct: number;
  estimatedMonetaryRisk: number | null;
  accountCurrency: string | null;
  estimatedLots: number | null;
  volumeStepApplied: number | null;
  rewardToRiskTp1: number;
  rewardToRiskTp2: number;
  dailyDrawdownAfterPct: number;
  aggregatePortfolioRiskAfterPct: number;
  warnings: string[];
  rejectionReasons: string[];
}

export interface SignalRecord {
  id: string;
  idempotencyKey: string;
  canonicalSymbol: string;
  brokerSymbol: string | null;
  direction: SignalDirection;
  strategyName: string;
  strategyVersion: string;
  signalTimeframe: Timeframe;
  createdAtUtc: string;
  asOfUtc: string;
  expiresAtUtc: string;
  marketReferencePrice: number | null;
  dataSource: DataSourceMode;
  entryPrice: number;
  entryZoneLow: number | null;
  entryZoneHigh: number | null;
  stopLoss: number;
  tp1: number;
  tp1PartialPct: number;
  tp2: number;
  rMultipleTp1: number;
  rMultipleTp2: number;
  proposedRiskPct: number;
  estimatedPositionSize: number | null;
  accountCurrency: string | null;
  confluenceScore: number;
  readiness: ConfluenceReadiness;
  status: SignalState;
  session: string;
  spreadPoints: number | null;
  invalidationCriteria: string;
  qualityWarnings: string[];
  missingEvidence: string[];
  conflicts: string[];
  crtContext: CrtAnalysisContext;
  timeframeEvidence: TimeframeEvidence[];
  riskValidation: RiskValidationResult;
  realizedR: number | null;
  closedAtUtc: string | null;
}

export type SignalEventType =
  | 'signal.created'
  | 'signal.updated'
  | 'signal.confirmed'
  | 'signal.entry_reached'
  | 'signal.active'
  | 'signal.invalidated'
  | 'signal.expired'
  | 'signal.closed'
  | 'signal.rejected';

export interface AgentEventPayload {
  eventId: string;
  idempotencyKey: string;
  eventType: SignalEventType;
  occurredAtUtc: string;
  strategyVersion: string;
  agentId: string;
  signal?: SignalRecord;
  signalId?: string;
  toState?: SignalState;
  referencePrice?: number | null;
  realizedR?: number | null;
  reason?: string;
}

export interface AgentEventAckResponse {
  accepted: boolean;
  persisted: boolean;
  deduplicated: boolean;
  ackId: string;
  eventId: string;
  signalId: string;
  currentState: SignalState;
  receivedAtUtc: string;
}

export interface BridgeErrorResponse {
  error: string;
  message: string;
  retryable: boolean;
  details?: string[];
}

export interface SignalEvent {
  eventId: string;
  signalId: string;
  eventType: SignalEventType;
  fromState: SignalState | null;
  toState: SignalState;
  occurredAtUtc: string;
  receivedAtUtc: string;
  referencePrice: number | null;
  reason: string;
  dataSource: DataSourceMode;
}

export interface RiskSummary {
  signalOnlyMode: true;
  equityReference: number | null;
  balanceReference: number | null;
  accountCurrency: string | null;
  accountMode: 'DEMO' | 'UNKNOWN';
  demoVerified: boolean;
  riskPerSignalPct: number;
  maxDailyDrawdownPct: number;
  currentDailyDrawdownPct: number;
  dailyStartEquity: number | null;
  brokerDayResetUtc: string;
  maxAggregatePortfolioRiskPct: number;
  currentAggregatePortfolioRiskPct: number;
  circuitBreakerActive: boolean;
  circuitBreakerReason: string | null;
  concentrationWarnings: string[];
  correlationWarnings: string[];
  lastUpdatedUtc: string | null;
  dataSource: DataSourceMode;
}

export interface BacktestRun {
  id: string;
  label: string;
  dataSource: 'SIMULATED' | 'BACKTEST_ARCHIVE';
  strategyVersion: string;
  symbols: string[];
  timeframe: Timeframe;
  startDateUtc: string;
  endDateUtc: string;
  inSampleEndUtc: string;
  outOfSampleStartUtc: string;
  commissionPerLotUsd: number;
  spreadAssumedPoints: number;
  slippagePoints: number;
  swapIncluded: boolean;
  stopFirstRule: boolean;
  tradeCount: number;
  wins: number;
  losses: number;
  winRatePct: number;
  profitFactor: number;
  netReturnPct: number;
  maxDrawdownPct: number;
  averageR: number;
  expectancyR: number;
  avgWinR: number;
  avgLossR: number;
  maxConsecutiveWins: number;
  maxConsecutiveLosses: number;
  sharpeRatio: number;
  sharpeAnnualizationNote: string;
  missingDataReport: string[];
  equityCurve: { index: number; dateUtc: string; equityR: number; drawdownPct: number }[];
  bySymbol: { symbol: string; trades: number; winRatePct: number; netR: number }[];
}

export interface PerformanceSummary {
  backtestStats: {
    sampleSize: number;
    winRatePct: number | null;
    profitFactor: number | null;
    expectancyR: number | null;
    netR: number | null;
    maxDrawdownPct: number | null;
  };
  demoLiveStats: {
    sampleSize: number;
    winRatePct: number | null;
    profitFactor: number | null;
    expectancyR: number | null;
    netR: number | null;
    maxDrawdownPct: number | null;
  };
  dataSource: DataSourceMode;
}

export interface NotificationItem {
  id: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  eventType: string;
  title: string;
  message: string;
  createdAtUtc: string;
  acknowledged: boolean;
  signalId?: string;
}

export interface AgentConnectionStatus {
  agentConnected: boolean;
  monitoringEnabled: boolean;
  agentId: string | null;
  agentVersion: string | null;
  mt5Connected: boolean;
  mt5TerminalBuild: string | null;
  accountMode: 'DEMO' | 'REAL_BLOCKED' | 'UNKNOWN';
  demoVerified: boolean;
  agentReportedDemoVerified: boolean;
  independentBrokerVerification: BrokerDemoVerificationStatus;
  brokerName: string | null;
  accountServerName: string | null;
  accountCurrency: string | null;
  marketDataFeedStatus: MarketDataStatusReport['feedStatus'] | 'UNKNOWN';
  lastSuccessfulDataRetrievalUtc: string | null;
  lastHeartbeatUtc: string | null;
  lastDataSyncUtc: string | null;
  lastEvaluationUtc: string | null;
  pendingOutboxCount: number;
  staleThresholdSeconds: number;
  lastError: string | null;
  tokenConfigured: boolean;
  previousTokenConfigured: boolean;
}

export interface SystemHealth {
  status: 'OK' | 'DEGRADED';
  signalOnlyEnforced: true;
  cloudApiHealthy: boolean;
  databaseBackend: 'IN_MEMORY_CLOUD_STORE' | 'FIRESTORE';
  firebaseConfigured: boolean;
  websocketClients: number;
  uptimeSeconds: number;
  serverTimeUtc: string;
  agent: AgentConnectionStatus;
  nySessionActive: boolean;
  nyTimeFormatted: string;
  displayTimezone: string;
  displayTimeFormatted: string;
}

export interface UserSettings {
  displayTimezone: string;
  sessionTimezone: 'America/New_York';
  riskPerSignalPct: number;
  maxDailyDrawdownPct: number;
  maxPortfolioRiskPct: number;
  tp1R: number;
  tp1PartialPct: number;
  tp2MinR: number;
  signalExpiryMinutes: number;
  candleStalenessMaxSeconds: number;
  confluenceThreshold: number;
  confluenceWeights: TimeframeWeightConfig;
  signalOnlyMode: true;
  watchlistSymbols: string[];
  notifyOnConfirmed: boolean;
  notifyOnEntryReached: boolean;
  notifyOnCircuitBreaker: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorRole: UserRole | 'AGENT' | 'SYSTEM';
  action: string;
  details: string;
  occurredAtUtc: string;
}

export interface SimulatedBundle {
  label: 'SIMULATED';
  notice: string;
  markets: MarketInstrument[];
  signals: SignalRecord[];
  signalEvents: SignalEvent[];
  riskSummary: RiskSummary;
  backtests: BacktestRun[];
  performance: PerformanceSummary;
  notifications: NotificationItem[];
}
