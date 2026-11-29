# Bridge Error Codes & Retry Classification

All error responses from `POST /api/agent/heartbeat` and `POST /api/agent/events` return the structured JSON envelope:

```json
{
  "error": "ERROR_CODE",
  "message": "Human-readable explanation",
  "retryable": false,
  "details": ["optional field-level validation messages"]
}
```

| HTTP Status | `error` Code | `retryable` | Cause | Python Agent Action |
|---|---|---|---|---|
| `400` | `MALFORMED_JSON` | `false` | Request body could not be parsed as JSON | Dead-letter / log bug; do not retry unchanged payload |
| `400` | `INVALID_HEARTBEAT_SCHEMA` | `false` | Missing or wrongly typed field in `POST /api/agent/heartbeat` | Fix payload serialization; do not retry unchanged |
| `400` | `INVALID_EVENT_SCHEMA` | `false` | Missing or wrongly typed field in `POST /api/agent/events` | Mark outbox item `FAILED_NON_RETRYABLE`; alert operator |
| `401` | `MISSING_AGENT_TOKEN` | `false` | Missing or empty `X-Agent-Token` (and no `Bearer` fallback) | Fix agent configuration; pause outbox until fixed |
| `401` | `INVALID_AGENT_TOKEN` | `false` | Token did not match `AGENT_BRIDGE_TOKEN` or `AGENT_BRIDGE_TOKEN_PREVIOUS` | Verify secret rotation / `.env`; pause outbox |
| `422` | `TIMESTAMP_OUT_OF_TOLERANCE` | `false` | `observedAtUtc` outside `[-15m, +5m]`, new `occurredAtUtc` outside `[-24h, +5m]`, or `X-Agent-Timestamp` skewed | Sync Windows system NTP clock; do not retry expired new events |
| `422` | `INVALID_SIGNAL_GEOMETRY` | `false` | Invalid SL/TP1/TP2 ordering vs direction, `entryZoneLow > entryZoneHigh`, or `expiresAtUtc <= createdAtUtc` | Fix upstream signal/risk gate; mark `FAILED_NON_RETRYABLE` |
| `422` | `SIGNAL_NOT_FOUND` | `false` | Non-create event referenced a `signalId` not present in cloud store | Check outbox ordering; replay `signal.created` first if missing |
| `422` | `ILLEGAL_STATE_TRANSITION` | `false` | Requested `toState` violates legal lifecycle state machine | Reconcile local signal state; do not retry illegal transition |
| `429` | `RATE_LIMIT_EXCEEDED` | `true` | Exceeded 240 requests/minute per IP; check `Retry-After` header | Retry with exponential backoff + jitter (respect `Retry-After`) |
| `500` | `INTERNAL_SERVER_ERROR` | `true` | Unexpected cloud server failure | Keep outbox item `PENDING` and retry with exponential backoff |
| Network / `502` / `503` / `504` | Transport failure | `true` | Timeout, TLS reset, or upstream Cloud Run cold/restart | Keep outbox item `PENDING` and retry safely (idempotent) |
