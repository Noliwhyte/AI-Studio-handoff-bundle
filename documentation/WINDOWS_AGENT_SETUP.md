# Windows Python Agent Setup & Bridge Guide

This guide configures the separate Windows Python/MetaTrader 5 service to communicate securely outbound with the **CRT Trading Intelligence** cloud backend.

> **Important:** Never expose the Windows PC, local SQLite database, or local FastAPI port (`127.0.0.1:8000`) publicly. All cloud communication is outbound HTTPS initiated by the Python agent.

---

## 1. Prerequisites on Windows PC

1. Official **MetaTrader 5** desktop terminal installed and logged into an **Exness DEMO** account (e.g., server `Exness-MT5Trial*`).
2. Python 3.11+ with `MetaTrader5`, `httpx`, `pydantic>=2.0`, and `tenacity` installed in your local `python-agent/` virtual environment.
3. Cloud URL (Development or Deployed Cloud Run URL) and a strong random `AGENT_BRIDGE_TOKEN` configured in both:
   - Google AI Studio / Cloud Run server Secrets (`AGENT_BRIDGE_TOKEN`)
   - Local Windows agent environment (never committed to Git).

---

## 2. Generate & Set `AGENT_BRIDGE_TOKEN`

Generate a 32-byte hex secret:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

Set it in your cloud server Secrets (`AGENT_BRIDGE_TOKEN`) and in your local Windows PowerShell environment:

```powershell
$env:CLOUD_BRIDGE_URL = "https://<your-cloud-app-url>"
$env:AGENT_BRIDGE_TOKEN = "<same-64-char-hex-secret>"
$env:AGENT_ID = "win-exness-demo-01"
```

---

## 3. Positive DEMO Account Verification Before Monitoring

Before publishing any heartbeat with `mt5Connected=True` or `accountMode="DEMO"`, the Python agent must inspect `mt5.account_info()`:

```python
import MetaTrader5 as mt5

info = mt5.account_info()
if info is None:
    account_mode = "UNKNOWN"
    demo_verified = False
elif info.trade_mode == mt5.ACCOUNT_TRADE_MODE_DEMO:
    account_mode = "DEMO"
    demo_verified = True
else:
    account_mode = "REAL_BLOCKED"
    demo_verified = False
```

If `account_mode != "DEMO"` or `demo_verified` is `False`, the agent **must** halt market evaluation and **must not** emit signal events.

---

## 4. Outbound Heartbeat Loop (15s Interval)

- Send `POST {CLOUD_BRIDGE_URL}/api/agent/heartbeat` every **15 seconds** with header `X-Agent-Token: {AGENT_BRIDGE_TOKEN}`.
- Use `documentation/pydantic_bridge_models.py` (`HeartbeatPayload`) to validate payloads before sending.
- Always include `observedAtUtc` in UTC (`datetime.now(timezone.utc).isoformat()`). Ensure Windows clock NTP sync is enabled.
- Inspect the `200 OK` response field `monitoringEnabled`. If `false`, pause signal publication and inspect `warning`.

---

## 5. SQLite Outbox Pattern for Signal Events

1. When CRT analysis + confluence + risk validation approve a signal or transition, write the event to local SQLite table `cloud_outbox` with `status = 'PENDING'`, unique `event_id` (UUIDv4), and deterministic `idempotency_key`.
2. Background sender reads `PENDING` rows in chronological order and sends `POST {CLOUD_BRIDGE_URL}/api/agent/events` with `X-Agent-Token`.
3. Only mark `ACKED` when the server returns HTTP `200` or `201` with `{"accepted": true, "persisted": true}`.
4. On HTTP `429` or `5xx` or network timeout (`retryable: true`), keep row `PENDING` and retry with exponential backoff + jitter.
5. On HTTP `400`, `401`, or `422` (`retryable: false`), mark row `FAILED_NON_RETRYABLE` and log the `error` + `details` for inspection—never loop infinitely on malformed payloads.
