# Python Agent–Cloud Bridge Contract

**Status:** Frozen v1.0.0  
**Mode:** Signal-only (`TRADING_SIGNAL_ONLY=true`, fail-closed; broker execution routes are permanently forbidden).  
**OpenAPI Specification:** `GET /api/bridge/openapi.json`  
**JSON Schemas:** `documentation/HEARTBEAT_SCHEMA.json`, `documentation/SIGNAL_EVENT_SCHEMA.json`  
**Backend Validators:** `shared/bridgeValidation.ts` (`validateHeartbeatPayload`, `validateAgentEventPayload`)  
**Python Reference Models:** `documentation/pydantic_bridge_models.py`

---

## 1. Endpoints Overview

| Method & Path | Purpose | Auth Required | Success Code |
|---|---|---|---|
| `POST /api/agent/heartbeat` | Report agent liveness, MT5 DEMO verification, market snapshots, timeframe readiness, and optional risk summary | Yes (`X-Agent-Token`) | `200 OK` |
| `POST /api/agent/events` | Publish idempotent signal creation and lifecycle state transitions from the local SQLite outbox | Yes (`X-Agent-Token`) | `201 Created` (new) / `200 OK` (deduplicated) |
| `GET /api/bridge/openapi.json` | Machine-readable OpenAPI 3.1.0 specification for both bridge endpoints | No | `200 OK` |

---

## 2. Authentication, Token Rotation, and Replay Protection

### Required Request Headers
- `Content-Type: application/json` (required)
- `X-Agent-Token: <AGENT_BRIDGE_TOKEN>` (required primary authentication header; `Authorization: Bearer <AGENT_BRIDGE_TOKEN>` is accepted as a fallback)
- `X-Agent-Timestamp: <ISO-8601-UTC>` (optional; if sent, validated to be valid ISO 8601 UTC, within `[-15m, +5m]` of server UTC, and within `5m` of `observedAtUtc` on heartbeats)

### Token Validation & Storage
- `AGENT_BRIDGE_TOKEN` is stored exclusively in server-side environment variables (`process.env.AGENT_BRIDGE_TOKEN`) and never exposed to browser clients or public API responses.
- Verification uses constant-time comparison (`crypto.timingSafeEqual`).
- If `AGENT_BRIDGE_TOKEN` is unset at startup, the server generates an ephemeral in-memory 48-hex-char token (logged nowhere to the browser). Production deployments must configure `AGENT_BRIDGE_TOKEN` explicitly.

### Missing & Invalid Token Behaviour
- **Missing or empty header:** `401 Unauthorized` with `{ "error": "MISSING_AGENT_TOKEN", "retryable": false }`.
- **Non-matching token:** `401 Unauthorized` with `{ "error": "INVALID_AGENT_TOKEN", "retryable": false }`.

### Zero-Downtime Token Rotation
- Configure `AGENT_BRIDGE_TOKEN` with the **new** secret and `AGENT_BRIDGE_TOKEN_PREVIOUS` with the **old** secret on the cloud server.
- While both environment variables are set, `verifyAgentToken` accepts either token via constant-time comparison.
- Update the Windows Python agent secret, restart the agent, confirm heartbeats succeed, and remove `AGENT_BRIDGE_TOKEN_PREVIOUS` from server environment variables.

### Timestamp & Replay Protection
- **Heartbeats (`observedAtUtc`):** Must be ISO 8601 UTC with timezone designator (`Z` or `±HH:MM`), within `[-15 minutes, +5 minutes]` of server UTC. Outside tolerance returns `422 TIMESTAMP_OUT_OF_TOLERANCE`.
- **Signal Events (`occurredAtUtc`):**
  - Exact `eventId` duplicates are checked **first** and return `200 OK` (`deduplicated: true`) even if the original event is older than 24h, ensuring safe outbox retries.
  - Brand-new `eventId` submissions must fall within `[-24 hours, +5 minutes]` of server UTC. Outside tolerance returns `422 TIMESTAMP_OUT_OF_TOLERANCE`.

---

## 3. Complete Heartbeat Contract (`POST /api/agent/heartbeat`)

Every field below is actively validated by `validateHeartbeatPayload` in `shared/bridgeValidation.ts` and persisted by `CloudTradingStore.ingestHeartbeat` in `server/store.ts`.

| Field | Type | Required | Allowed Values / Validation |
|---|---|---|---|
| `agentId` | `string` | Yes | Regex `^[a-zA-Z0-9._-]{3,64}$` |
| `agentVersion` | `string` | Yes | Regex `^[a-zA-Z0-9._+-]{1,32}$` |
| `observedAtUtc` | `string` | Yes | ISO 8601 UTC datetime within `[-15m, +5m]` of server UTC |
| `mt5Connected` | `boolean` | Yes | `true` or `false` (forced `false` by server if DEMO verification fails) |
| `mt5TerminalBuild` | `string \| null` | No | MT5 build identifier or `null` |
| `accountMode` | `string` | Yes | `'DEMO' \| 'REAL_BLOCKED' \| 'UNKNOWN'` |
| `demoVerified` | `boolean` | Yes | Agent-reported boolean from MT5 `trade_mode == ACCOUNT_TRADE_MODE_DEMO` |
| `broker` | `object` | Yes | `{ name: string (1..128), company?: string \| null }` |
| `accountServer` | `object` | Yes | `{ serverName: string (1..128), accountLoginMasked?: string \| null, accountCurrency?: string \| null, tradeModeCode?: integer \| null }` |
| `markets` | `MarketInstrument[]` | Yes | Array (may be empty if disconnected). Each element requires `canonicalSymbol` (`^[A-Z0-9._-]{2,20}$`), `enabled: boolean`, finite `bid`/`ask` or `null` with `ask >= bid` |
| `marketDataStatus` | `object` | Yes | `{ feedStatus: 'LIVE' \| 'STALE' \| 'MARKET_CLOSED' \| 'DISCONNECTED', staleSymbols: string[], gapDetectedSymbols: string[], lastFeedError: string \| null }` |
| `timeframeAvailability` | `Record<string, Record<Timeframe, Entry>>` | Yes | Keyed by canonical symbol; each symbol must provide `D1, H4, H1, M15, M5, M1` with `{ available: boolean, closedBarCount: integer >= 0, latestClosedBarUtc: ISO UTC \| null, stale: boolean }` |
| `lastSuccessfulDataRetrievalUtc` | `string \| null` | Yes | ISO 8601 UTC timestamp or `null` |
| `agentHealth` | `object` | Yes | `{ uptimeSeconds: number >= 0, cpuPercent?: number \| null, memoryMb?: number \| null, sqliteOk: boolean, pendingOutboxCount: integer >= 0, lastEvaluationUtc: ISO UTC \| null, lastError: string \| null }` |
| `riskSnapshot` | `object` | No | Optional equity/drawdown snapshot (`equityReference`, `balanceReference`, `accountCurrency`, `currentDailyDrawdownPct`, `dailyStartEquity`, `brokerDayResetUtc`, `currentAggregatePortfolioRiskPct`, `circuitBreakerActive`, `circuitBreakerReason`, `concentrationWarnings`, `correlationWarnings`). Ignored unless DEMO verification passes. |

### Heartbeat Success Response (`200 OK`)
```json
{
  "ackId": "ack-hb-4f82b91a",
  "receivedAtUtc": "2026-11-28T22:00:00.000Z",
  "monitoringEnabled": true,
  "agentReportedDemoVerified": true,
  "independentBrokerVerification": "SERVER_PATTERN_VERIFIED",
  "staleThresholdSeconds": 45,
  "recommendedHeartbeatIntervalSeconds": 15
}
```
If DEMO verification fails, `200 OK` is still returned so the agent knows the server received its status, with `"monitoringEnabled": false`, `"independentBrokerVerification": "REJECTED_NON_DEMO"` (or `"UNVERIFIED_SERVER_NAME"`), and an explanatory `"warning"` field.

---

## 4. Complete Signal Event Contract (`POST /api/agent/events`)

### Envelope Fields
| Field | Type | Required | Allowed Values / Validation |
|---|---|---|---|
| `eventId` | `string` | Yes | 1–128 chars (UUIDv4 recommended). Unique per outbox emission. |
| `idempotencyKey` | `string` | Yes | 1–200 chars. Deterministic key for the signal/event (e.g., `XAUUSD:H1:BUY:2026-11-28T14:00:00Z:crt-baseline-v1.0.0`). |
| `eventType` | `string` | Yes | `'signal.created' \| 'signal.updated' \| 'signal.confirmed' \| 'signal.entry_reached' \| 'signal.active' \| 'signal.invalidated' \| 'signal.expired' \| 'signal.closed' \| 'signal.rejected'` |
| `occurredAtUtc` | `string` | Yes | ISO 8601 UTC timestamp within `[-24h, +5m]` for new events. |
| `strategyVersion` | `string` | Yes | 1–64 chars (e.g., `crt-baseline-v1.0.0`). |
| `agentId` | `string` | Yes | Regex `^[a-zA-Z0-9._-]{3,64}$`. |
| `signal` | `SignalRecord` | On `signal.created` | Complete signal payload defined below. |
| `signalId` | `string` | On non-create events | Existing signal ID (or `signal.id`). |
| `toState` | `SignalState` | No | Optional target state; if omitted, inferred from `eventType` (`CONFIRMED`, `ENTRY_REACHED`, `ACTIVE`, `INVALIDATED`, `EXPIRED`, `CLOSED`, `REJECTED`). Must satisfy legal state transitions. |
| `referencePrice` | `number \| null` | No | Validated market reference price at transition time. |
| `realizedR` | `number \| null` | No | Used on `signal.closed` to persist realized R outcome. |
| `reason` | `string` | No | Max 500 chars explaining transition/event. |

### `signal` Payload (`SignalRecord`)
- **Identity & Metadata:** `id`, `idempotencyKey`, `canonicalSymbol` (`^[A-Z0-9._-]{2,20}$`), `brokerSymbol`, `direction` (`BUY | SELL`), `strategyName`, `strategyVersion`, `signalTimeframe` (`D1 | H4 | H1 | M15 | M5 | M1`), `createdAtUtc`, `asOfUtc`, `expiresAtUtc` (`> createdAtUtc`), `marketReferencePrice`, `session`, `spreadPoints`.
- **Levels & R-Multiples:**
  - `entryPrice > 0`, optional `entryZoneLow <= entryZoneHigh`
  - `stopLoss > 0` (`BUY`: `stopLoss < entryPrice`; `SELL`: `stopLoss > entryPrice`)
  - `tp1 > 0`, `tp2 > 0` (`BUY`: `tp1 > entryPrice && tp2 >= tp1`; `SELL`: `tp1 < entryPrice && tp2 <= tp1`)
  - `tp1PartialPct` (`0..100`), `rMultipleTp1 > 0`, `rMultipleTp2 > 0`
- **Risk & Confluence:** `proposedRiskPct` (`> 0` and `<= 2.0`), `estimatedPositionSize` (`>= 0` or `null`), `accountCurrency`, `confluenceScore` (`0..100`), `readiness` (`AWAITING_CONFIRMATION | READY_FOR_REVIEW | REJECTED`), `status` (`SignalState`).
- **Evidence & Validation:** `invalidationCriteria` (non-empty string, max 500), `crtContext` (daily EMA20/50, equilibrium, premium/discount, H4 CRT high/low, PDH/PDL, H1 sweep/reclaim, ATR14, NY killzone), `timeframeEvidence` (array of D1..M1 evidence items), `riskValidation` (`outcome`: `APPROVED_FOR_PUBLICATION | REJECTED | CIRCUIT_BREAKER`, monetary risk, lots, volume step, R multiples, drawdown/aggregate checks, warnings, rejectionReasons), `qualityWarnings`, `missingEvidence`, `conflicts`, `realizedR`, `closedAtUtc`.

### Event Success Responses
- **Newly Persisted (`201 Created`):**
```json
{
  "accepted": true,
  "persisted": true,
  "deduplicated": false,
  "ackId": "ack-evt-1234",
  "eventId": "evt-1234",
  "signalId": "sig-xauusd-001",
  "currentState": "CONFIRMED",
  "receivedAtUtc": "2026-11-28T22:00:01.000Z"
}
```
- **Idempotent Duplicate (`200 OK`):**
```json
{
  "accepted": true,
  "persisted": true,
  "deduplicated": true,
  "ackId": "ack-evt-1234",
  "eventId": "evt-1234",
  "signalId": "sig-xauusd-001",
  "currentState": "CONFIRMED",
  "receivedAtUtc": "2026-11-28T22:00:05.000Z"
}
```

---

## 5. Heartbeat Monitoring & Stale-Agent Rules

- **Recommended Interval:** Send `POST /api/agent/heartbeat` every **15 seconds**.
- **Server Stale Threshold:** **45 seconds** (`STALE_AGENT_THRESHOLD_SECONDS = 45`).
- **Dynamic Online Rule:** `getAgentStatus()` computes `agentConnected = (now - lastHeartbeatUtc) <= 45_000`. It never marks the agent connected solely because a prior heartbeat succeeded.
- **Background Sweep:** Every 15 seconds, `sweepStaleAgent()` checks whether a previously connected agent crossed the 45-second threshold. When stale:
  1. `agentConnected`, `mt5Connected`, and `monitoringEnabled` flip to `false`.
  2. `marketDataFeedStatus` flips to `DISCONNECTED` and live markets revert to `dataSource: 'UNAVAILABLE'`.
  3. An audit log entry (`AGENT_HEARTBEAT_STALE`) and `WARNING` notification are recorded.
  4. WebSocket event `agent.disconnected` is broadcast to connected dashboard clients.
- **Reconnection:** The next valid heartbeat flips `agentConnected` back to `true`, broadcasts `agent.connected`, and resumes `LIVE_DEMO_AGENT` data updates if DEMO verification passes.

---

## 6. Idempotency & Durability

- **Persistence-Before-Ack:** `CloudTradingStore.ingestAgentEvent` writes the signal record, updates `signalByIdempotency`, appends to `signalEvents`, and records `seenEventIds` **before** returning `201` / `200`.
- **Safe Retries:** Repeating a request with the same `eventId` (or same `idempotencyKey` on `signal.created`) returns `200 OK` with `"deduplicated": true` and creates no duplicate signal or event rows.
- **Local Outbox Recovery:** The Windows Python agent must persist events to its local SQLite outbox as `PENDING` before HTTP transmission and mark them `ACKED` only after receiving HTTP `200` or `201` with `"persisted": true`.
- **Cloud Persistence Boundary Note:** Currently the cloud backend uses an in-memory `CloudTradingStore` (persisted for the running Node.js process lifetime). Provisioning Firestore (when enabled by the user) adds durable cross-restart cloud persistence without changing this wire contract.

---

## 7. Demo Verification Rules

1. The Python agent must read `mt5.account_info()` from the live local MT5 terminal:
   - `trade_mode == mt5.ACCOUNT_TRADE_MODE_DEMO` (`0`) -> `accountMode = "DEMO"`, `demoVerified = True`.
   - `trade_mode == mt5.ACCOUNT_TRADE_MODE_REAL` (`2`) or `CONTEST` (`1`) -> `accountMode = "REAL_BLOCKED"`, `demoVerified = False`.
   - `account_info() is None` -> `accountMode = "UNKNOWN"`, `demoVerified = False`.
2. **Server Distinction:** The cloud API exposes both `agentReportedDemoVerified` and `independentBrokerVerification`:
   - `REJECTED_NON_DEMO`: `accountMode !== 'DEMO'`, `demoVerified !== true`, `tradeModeCode !== 0` (when provided), or `accountServer.serverName` contains `Real` or `Live`.
   - `SERVER_PATTERN_VERIFIED`: `accountMode === 'DEMO'`, `demoVerified === true`, `tradeModeCode` is `0` or omitted, and `accountServer.serverName` matches `/trial|demo/i` (e.g., `Exness-MT5Trial9`).
   - `UNVERIFIED_SERVER_NAME`: `accountServer.serverName` does not match a demo/trial identifier.
3. **Fail-Closed Gate:** Only `SERVER_PATTERN_VERIFIED` combined with `mt5Connected === true` enables `monitoringEnabled = true` and accepts market/risk snapshots. `UNKNOWN`, `REAL_BLOCKED`, or unverified servers keep `monitoringEnabled = false`.
