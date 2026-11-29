"""Pydantic v2 reference models matching shared/bridgeValidation.ts and JSON Schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator

Timeframe = Literal["D1", "H4", "H1", "M15", "M5", "M1"]
SignalDirection = Literal["BUY", "SELL"]
SignalState = Literal[
    "CANDIDATE",
    "AWAITING_CONFIRMATION",
    "CONFIRMED",
    "ENTRY_REACHED",
    "ACTIVE",
    "CLOSED",
    "INVALIDATED",
    "EXPIRED",
    "REJECTED",
]
SignalEventType = Literal[
    "signal.created",
    "signal.updated",
    "signal.confirmed",
    "signal.entry_reached",
    "signal.active",
    "signal.invalidated",
    "signal.expired",
    "signal.closed",
    "signal.rejected",
]


class BrokerIdentification(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=128)
    company: Optional[str] = Field(default=None, max_length=128)


class AccountServerIdentification(BaseModel):
    model_config = ConfigDict(extra="forbid")
    serverName: str = Field(min_length=1, max_length=128)
    accountLoginMasked: Optional[str] = Field(default=None, max_length=32)
    accountCurrency: Optional[str] = Field(default=None, max_length=12)
    tradeModeCode: Optional[int] = None


class InstrumentConfigModel(BaseModel):
    canonicalSymbol: str
    brokerSymbol: Optional[str] = None
    assetClass: Literal["METALS", "INDICES", "FOREX", "CRYPTO", "COMMODITIES"]
    enabled: bool
    baselineProtected: bool
    digits: Optional[int] = None
    point: Optional[float] = None
    tickSize: Optional[float] = None
    tickValue: Optional[float] = None
    contractSize: Optional[float] = None
    volumeMin: Optional[float] = None
    volumeMax: Optional[float] = None
    volumeStep: Optional[float] = None
    profitCurrency: Optional[str] = None


class MarketInstrumentModel(BaseModel):
    canonicalSymbol: str = Field(pattern=r"^[A-Z0-9._-]{2,20}$")
    brokerSymbol: Optional[str] = None
    assetClass: Literal["METALS", "INDICES", "FOREX", "CRYPTO", "COMMODITIES"]
    enabled: bool
    bid: Optional[float] = None
    ask: Optional[float] = None
    spreadPoints: Optional[float] = None
    dailyChangePct: Optional[float] = None
    session: str
    marketOpen: Optional[bool] = None
    lastCandleTimeUtc: Optional[datetime] = None
    lastQuoteTimeUtc: Optional[datetime] = None
    freshnessSeconds: Optional[float] = None
    dataSource: Literal["LIVE_DEMO_AGENT", "SIMULATED", "UNAVAILABLE"] = "LIVE_DEMO_AGENT"
    qualityWarnings: List[str] = Field(default_factory=list)
    config: InstrumentConfigModel

    @model_validator(mode="after")
    def validate_bid_ask(self) -> "MarketInstrumentModel":
        if self.bid is not None and self.ask is not None and self.ask < self.bid:
            raise ValueError("ask must be >= bid")
        return self


class MarketDataStatusReport(BaseModel):
    model_config = ConfigDict(extra="forbid")
    feedStatus: Literal["LIVE", "STALE", "MARKET_CLOSED", "DISCONNECTED"]
    staleSymbols: List[str] = Field(default_factory=list)
    gapDetectedSymbols: List[str] = Field(default_factory=list)
    lastFeedError: Optional[str] = None


class TimeframeAvailabilityEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")
    available: bool
    closedBarCount: int = Field(ge=0)
    latestClosedBarUtc: Optional[datetime] = None
    stale: bool


class AgentHealthReport(BaseModel):
    model_config = ConfigDict(extra="forbid")
    uptimeSeconds: float = Field(ge=0)
    cpuPercent: Optional[float] = None
    memoryMb: Optional[float] = None
    sqliteOk: bool
    pendingOutboxCount: int = Field(ge=0)
    lastEvaluationUtc: Optional[datetime] = None
    lastError: Optional[str] = None


class HeartbeatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    agentId: str = Field(pattern=r"^[a-zA-Z0-9._-]{3,64}$")
    agentVersion: str = Field(pattern=r"^[a-zA-Z0-9._+-]{1,32}$")
    observedAtUtc: datetime
    mt5Connected: bool
    mt5TerminalBuild: Optional[str] = None
    accountMode: Literal["DEMO", "REAL_BLOCKED", "UNKNOWN"]
    demoVerified: bool
    broker: BrokerIdentification
    accountServer: AccountServerIdentification
    markets: List[MarketInstrumentModel]
    marketDataStatus: MarketDataStatusReport
    timeframeAvailability: Dict[str, Dict[Timeframe, TimeframeAvailabilityEntry]]
    lastSuccessfulDataRetrievalUtc: Optional[datetime] = None
    agentHealth: AgentHealthReport
    riskSnapshot: Optional[dict] = None


class TimeframeEvidenceModel(BaseModel):
    timeframe: Timeframe
    weightPct: float
    contributionScore: float
    bias: Literal["BULLISH", "BEARISH", "NEUTRAL", "UNAVAILABLE"]
    sourceCandleUtc: Optional[datetime] = None
    confirmedAtUtc: Optional[datetime] = None
    emaAlignment: Optional[str] = None
    structureLabel: Optional[str] = None
    liquidityNote: Optional[str] = None
    fvgZone: Optional[dict] = None
    orderBlockZone: Optional[dict] = None
    bosOrChoch: Literal["BOS", "CHOCH", "NONE"] = "NONE"
    sweepDetected: bool = False
    missingOrStale: bool = False
    notes: List[str] = Field(default_factory=list)


class CrtAnalysisContextModel(BaseModel):
    strategyVersion: str
    dailyEma20: Optional[float] = None
    dailyEma50: Optional[float] = None
    dailyEquilibrium: Optional[float] = None
    premiumDiscountZone: Literal["PREMIUM", "DISCOUNT", "EQUILIBRIUM", "UNAVAILABLE"]
    h4CrtHigh: Optional[float] = None
    h4CrtLow: Optional[float] = None
    previousDayHigh: Optional[float] = None
    previousDayLow: Optional[float] = None
    h1SweepLevel: Optional[float] = None
    h1ReclaimConfirmed: bool
    atr14: Optional[float] = None
    nyKillzoneActive: bool


class RiskValidationResultModel(BaseModel):
    outcome: Literal["APPROVED_FOR_PUBLICATION", "REJECTED", "CIRCUIT_BREAKER"]
    proposedRiskPct: float
    estimatedMonetaryRisk: Optional[float] = None
    accountCurrency: Optional[str] = None
    estimatedLots: Optional[float] = None
    volumeStepApplied: Optional[float] = None
    rewardToRiskTp1: float
    rewardToRiskTp2: float
    dailyDrawdownAfterPct: float
    aggregatePortfolioRiskAfterPct: float
    warnings: List[str] = Field(default_factory=list)
    rejectionReasons: List[str] = Field(default_factory=list)


class SignalRecordModel(BaseModel):
    id: str = Field(min_length=1, max_length=128)
    idempotencyKey: str = Field(min_length=1, max_length=200)
    canonicalSymbol: str = Field(pattern=r"^[A-Z0-9._-]{2,20}$")
    brokerSymbol: Optional[str] = Field(default=None, max_length=32)
    direction: SignalDirection
    strategyName: str = Field(min_length=1, max_length=128)
    strategyVersion: str = Field(min_length=1, max_length=64)
    signalTimeframe: Timeframe
    createdAtUtc: datetime
    asOfUtc: datetime
    expiresAtUtc: datetime
    marketReferencePrice: Optional[float] = None
    dataSource: Literal["LIVE_DEMO_AGENT", "SIMULATED", "UNAVAILABLE"] = "LIVE_DEMO_AGENT"
    entryPrice: float = Field(gt=0)
    entryZoneLow: Optional[float] = None
    entryZoneHigh: Optional[float] = None
    stopLoss: float = Field(gt=0)
    tp1: float = Field(gt=0)
    tp1PartialPct: float = Field(ge=0, le=100)
    tp2: float = Field(gt=0)
    rMultipleTp1: float = Field(gt=0)
    rMultipleTp2: float = Field(gt=0)
    proposedRiskPct: float = Field(gt=0, le=2.0)
    estimatedPositionSize: Optional[float] = Field(default=None, ge=0)
    accountCurrency: Optional[str] = None
    confluenceScore: float = Field(ge=0, le=100)
    readiness: Literal["AWAITING_CONFIRMATION", "READY_FOR_REVIEW", "REJECTED"]
    status: SignalState
    session: str
    spreadPoints: Optional[float] = None
    invalidationCriteria: str = Field(min_length=1, max_length=500)
    qualityWarnings: List[str] = Field(default_factory=list)
    missingEvidence: List[str] = Field(default_factory=list)
    conflicts: List[str] = Field(default_factory=list)
    crtContext: CrtAnalysisContextModel
    timeframeEvidence: List[TimeframeEvidenceModel]
    riskValidation: RiskValidationResultModel
    realizedR: Optional[float] = None
    closedAtUtc: Optional[datetime] = None

    @model_validator(mode="after")
    def validate_geometry(self) -> "SignalRecordModel":
        if self.expiresAtUtc <= self.createdAtUtc:
            raise ValueError("expiresAtUtc must be strictly after createdAtUtc")
        if (
            self.entryZoneLow is not None
            and self.entryZoneHigh is not None
            and self.entryZoneLow > self.entryZoneHigh
        ):
            raise ValueError("entryZoneLow must be <= entryZoneHigh")
        if self.direction == "BUY":
            if not (self.stopLoss < self.entryPrice < self.tp1 <= self.tp2):
                raise ValueError("BUY signal requires stopLoss < entryPrice < tp1 <= tp2")
        else:
            if not (self.stopLoss > self.entryPrice > self.tp1 >= self.tp2):
                raise ValueError("SELL signal requires stopLoss > entryPrice > tp1 >= tp2")
        return self


class SignalEventRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    eventId: str = Field(min_length=1, max_length=128)
    idempotencyKey: str = Field(min_length=1, max_length=200)
    eventType: SignalEventType
    occurredAtUtc: datetime
    strategyVersion: str = Field(min_length=1, max_length=64)
    agentId: str = Field(pattern=r"^[a-zA-Z0-9._-]{3,64}$")
    signalId: Optional[str] = Field(default=None, min_length=1, max_length=128)
    toState: Optional[SignalState] = None
    referencePrice: Optional[float] = None
    realizedR: Optional[float] = None
    reason: Optional[str] = Field(default=None, max_length=500)
    signal: Optional[SignalRecordModel] = None

    @model_validator(mode="after")
    def validate_payload_presence(self) -> "SignalEventRequest":
        if self.eventType == "signal.created" and self.signal is None:
            raise ValueError("signal is required when eventType is signal.created")
        if self.eventType != "signal.created" and not (self.signalId or (self.signal and self.signal.id)):
            raise ValueError("signalId is required for lifecycle update events")
        return self
