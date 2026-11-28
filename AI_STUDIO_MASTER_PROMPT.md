# MASTER BUILD PROMPT — CRT TRADING INTELLIGENCE

## Instructions to Google AI Studio Build Agent

You are working inside an existing GitHub-imported project. Before making changes, inspect the entire repository, especially `python-agent/crt_mt5_bot_corrected.py`, `python-agent/strategies/`, `python-agent/market_data/`, `python-agent/risk/`, `python-agent/signals/`, `python-agent/api/`, `python-agent/tests/`, `python-agent/README.md`, `python-agent/AUDIT_REPORT.md`, and `python-agent/ARCHITECTURE_STATUS.md`.

Treat the existing corrected CRT file as a protected strategy baseline. Do not rewrite, simplify, replace, rename or reformat it. Do not replace it with an AI-generated approximation. Preserve it byte-for-byte unless the project owner explicitly authorises a separately reviewed change. Make new functionality through adapters, independent modules and tests.

Build the actual application, not just a plan or a static mockup. Work incrementally, keep the project runnable, run the relevant tests after each meaningful change, and report exactly what was implemented and tested. Do not claim an integration or test succeeded unless it was actually verified.

If the Build environment cannot create, edit or run Python source reliably, do not translate the CRT strategy into JavaScript or silently omit it. Preserve the Python source in `python-agent/`, implement the web/cloud components and API contracts, and clearly identify Python-agent work that must be developed or tested in a local Python environment and synchronized through GitHub.

---

# 1. PRODUCT DEFINITION

Product: **CRT Trading Intelligence**.

Create a professional, responsive, multi-asset trading intelligence application that analyses markets and publishes explainable, risk-validated trading signals. This is initially a **signals-only** product. It is not an automated trading terminal and must not execute broker orders.

Initial broker/data connection: Exness MetaTrader 5.
Initial account: DEMO only.
Initial local host: the user's Windows PC, running the official MT5 desktop terminal and a separate Python agent.
Cloud/web host: Google AI Studio's full-stack web application runtime and, when deployed, Google Cloud Run.

The product is intended to cover forex, precious metals, indices, supported commodities and selected cryptocurrencies over time. Only broker-verified and explicitly enabled instruments may be analysed as active symbols.

A claimed 99% or 100% win rate is not a requirement and must never be presented as achieved. The system must measure real performance with honest sample sizes, realistic costs and out-of-sample testing. A confluence score is an evidence-strength score, not a win probability.

# 2. NON-NEGOTIABLE SAFETY AND INTEGRITY RULES

1. Signal-only mode must be enforced in configuration and server logic.
2. Never call `mt5.order_send`, order modification, order removal, position-closing or any other broker execution function.
3. Do not build order-execution, trade-placement, trade-modification or trade-closing API routes or dashboard buttons.
4. `mt5.order_calc_profit` may be used only as a calculation helper for estimated monetary risk/position sizing; it must not submit orders.
5. The legacy CRT source contains execution-related code and a legacy `--execute` path. Never run the source with `--execute`; do not activate or import its execution path. Use only reviewed, pure analytical functions through a safe adapter. Keep the source file untouched.
6. Do not invent prices, candles, spreads, broker metadata, signals, account balances, performance or connection states.
7. Clearly label sample/demo fixtures as `SIMULATED` or `DEMO`; never label mock data as live.
8. Do not confirm a signal if any mandatory data, timeframe, confluence, price geometry or risk validation is missing.
9. Never guess broker symbol suffixes, contract specifications, tick values, volume steps, trading hours or account currency.
10. Never claim guaranteed profitability, guaranteed entries or a verified 99% accuracy rate.
11. All material settings must be configurable, validated and auditable. Do not silently change strategy or risk parameters.
12. Keep credentials and API keys out of source code, browser bundles, client storage, logs and Git history.

# 3. EXISTING CODEBASE — PRESERVE AND EXTEND

The repository contains a working offline-tested Python foundation. Inspect and reuse it rather than duplicating it unnecessarily.

Existing source includes:

- `python-agent/crt_mt5_bot_corrected.py`: original corrected CRT strategy baseline.
- `python-agent/strategies/crt/baseline.py`: adapter to the original CRT signal builder with parity tests.
- `python-agent/market_data/models.py` and `service.py`: normalized candle/symbol metadata models and an MT5 market-data adapter.
- `python-agent/strategies/ict_smc/detectors.py`: confirmed swings, FVGs, liquidity sweeps, BOS/CHOCH and a documented baseline Order Block detector.
- `python-agent/strategies/ict_smc/confluence.py`: six-timeframe confluence assessment.
- `python-agent/risk/engine.py` and `models.py`: signal geometry, sizing and risk checks.
- `python-agent/signals/engine.py` and `models.py`: signal generation and lifecycle logic.
- `python-agent/signals/repository.py`: SQLite signal persistence, events, idempotency and recovery.
- `python-agent/api/app.py` and `schemas.py`: authenticated FastAPI signal API and WebSocket event hub.
- `python-agent/tests/`: offline unit and integration tests.

The source archive was validated with 63 passing pytest tests in the preparation environment. This is an offline result only; it is not evidence of successful live Exness connectivity, profitable trading, production load capacity or a live demo run. Re-run the suite in the target environment and report the actual result.

Keep the original CRT baseline distinct from newer detectors. The current enabled strategy universe in the baseline is XAUUSD, XAGUSD and US30. Do not enable new symbols automatically.

# 4. REQUIRED HYBRID ARCHITECTURE

Google AI Studio Build creates a web application with a React client and Node.js server-side runtime. Use that stack for the cloud application. Keep the Python/MT5 engine as a separate Windows service.

## A. React + TypeScript frontend

Responsibilities:
- Responsive trading dashboard and navigation.
- Signal feed and signal detail pages.
- Market watch and chart views.
- Multi-timeframe evidence display.
- Risk and performance views.
- Notifications and settings.
- Connection and data-freshness indicators.

## B. Node.js cloud backend

Responsibilities:
- Authentication and authorisation.
- Server-side secrets.
- Firebase Authentication and Firestore integration where supported and configured.
- Cloud signal ingestion from the Python agent.
- Cloud signal read APIs.
- User preferences and watchlists.
- Audit events.
- Real-time client updates using supported Firestore subscriptions or an authenticated WebSocket mechanism.
- Rate limiting, input validation and health monitoring.

Do not put private credentials in React. Do not let the browser communicate directly with MT5.

## C. Python local trading agent

Run this separately on the user's Windows PC alongside the authenticated Exness MT5 desktop terminal. It owns:
- MT5 connectivity and account-mode verification.
- Closed-candle retrieval.
- Data validation.
- CRT baseline adapter.
- ICT/SMC detectors and indicators.
- Multi-timeframe confluence.
- Risk validation and position-size estimates.
- Signal generation and lifecycle monitoring.
- SQLite persistence and local recovery.
- Secure outbound event synchronisation to the cloud.

Keep the existing FastAPI application as the local Python service/API unless a reviewed migration is needed. Do not move Python MT5 functionality into the Node.js runtime.

## D. Secure local-to-cloud bridge

The local agent initiates outbound HTTPS requests or an authenticated outbound WebSocket to the cloud. Do not require unsolicited inbound access to the user's PC. Do not expose MT5, the local SQLite file or the local FastAPI port publicly.

Use TLS, separate machine-to-machine authentication, strong secrets, token rotation, timestamp/replay protection, idempotency, heartbeat, retries and sync acknowledgements. A tunnel is optional and disabled by default.

Implement a local outbox pattern: persist event locally → mark pending → send → verify acknowledgement → mark synced → retry safely. The cloud must deduplicate events using stable event IDs/idempotency keys.

## E. Database

Retain SQLite for local Python state initially. Use Firestore for cloud user-facing records and signal read models if the user enables Firebase. Keep repositories abstract enough to support a later PostgreSQL migration. Do not upload runtime SQLite databases to GitHub.

# 5. TRADING MODEL — CRT IS PRIMARY

The corrected CRT strategy is the primary signal foundation. ICT, SMC, price action and indicators are supporting context and confirmation; they must not replace CRT.

## 5.1 Preserve exact CRT behaviour

The existing strategy includes daily EMA20/EMA50 bias, daily equilibrium/premium/discount context, H4 CRT boundaries, previous-day liquidity levels, H1 sweep/reclaim conditions, ATR14, New York killzone filtering, causal swing points and a CRT-specific H1-derived D1/H4 data pipeline.

Preserve its original calculations, resampling, candle assumptions, timezone treatment and outputs. Do not substitute native H4/D1 bars into the original CRT pipeline unless a separately reviewed parity study explicitly approves the change. Additional analysis may use native MT5 M1/M5/M15/H1/H4/D1 candles.

The CRT adapter must call only reviewed analytical functions, never legacy order execution. Add/retain parity tests proving identical input gives identical CRT outputs. Keep an immutable baseline copy and document any proposed change separately.

## 5.2 Timeframe hierarchy

Use:

**D1 → H4 → H1 → M15 → M5 → M1**

- D1: higher-timeframe direction, EMA20/50/200, equilibrium, premium/discount, major structure, previous-day high/low.
- H4: confirmed structure, BOS/CHOCH, buy-side/sell-side liquidity, sweeps, CRT context, FVGs and Order Blocks.
- H1: primary CRT-compatible setup, liquidity sweep/reclaim, structure, ATR14, session and key zones.
- M15: setup confirmation and reaction at higher-timeframe zones.
- M5: local structure, liquidity behaviour, FVG/Order Block reaction and entry refinement.
- M1: final close-confirmed trigger and immediate invalidation check.

Use closed candles only. MT5 position 0 is the forming candle; retrieve closed bars starting at position 1. Every feature must have an availability/confirmation timestamp. Never backdate a pivot or use future candles in historical analysis.

D1 EMA50 bias requires at least 50 closed daily candles. If timeframe evidence is missing, stale or incomplete, return `AWAITING_CONFIRMATION`; do not fabricate it.

## 5.3 ICT/SMC detectors

Retain and extend deterministic, independently tested detectors:
- Confirmed swing highs/lows: available only after right-side confirmation candles close.
- Bullish/bearish three-candle Fair Value Gaps: store boundaries, formation/confirmation time and mitigation state.
- Liquidity sweeps: wick beyond a previously confirmed swing and close back across the level.
- BOS/CHOCH: close through a previously confirmed pivot; classify using prior trend state.
- Order Blocks: baseline definition is the last opposing candle within a bounded lookback before a confirmed structure break. Document this as one algorithmic interpretation, not a universal ICT definition.

Do not count multiple derived descriptions of the same event as independent confluence evidence.

## 5.4 Indicators

Optional supporting modules: EMA20/50/200, RSI14, MACD, ATR14, VWAP where valid volume exists, ADX and volume/tick-volume analysis. Use closed bars, document calculation settings, and avoid correlated-indicator double counting. Clearly distinguish real volume from tick volume.

# 6. MULTI-TIMEFRAME CONFLUENCE

Use these initial configurable weights:

| Timeframe | Initial weight |
|---|---:|
| D1 | 20% |
| H4 | 20% |
| H1 | 25% |
| M15 | 15% |
| M5 | 10% |
| M1 | 10% |

These are engineering defaults, not backtest-optimised parameters. Keep score between 0 and 100. The score measures evidence strength, not probability of profit or a win-rate prediction.

Require an identifiable D1 bias, no hard H4 directional conflict, a valid CRT-compatible H1 setup, required M15 confirmation and M5/M1 refinement. A high score must never override a hard rejection. Cap evidence by category to avoid correlated/duplicate votes.

Return a typed assessment containing symbol, direction, score, strategy version, as-of time, per-timeframe evidence, source candle timestamps, missing evidence, conflicts, data-quality warnings, readiness and rejection reasons.

Readiness values:
- `AWAITING_CONFIRMATION`
- `READY_FOR_REVIEW`
- `REJECTED`

`READY_FOR_REVIEW` is not yet an approved signal; the independent risk and signal-generation stages must still pass.

# 7. MARKET DATA AND INSTRUMENT UNIVERSE

Support native MT5 timeframes M1, M5, M15, H1, H4 and D1 for non-baseline analytics. Keep CRT's own data derivation unchanged.

Validate each candle: symbol, timeframe, UTC timestamp, OHLC, volume/tick volume, spread where available and data source. Reject invalid OHLC, duplicate timestamps, future timestamps, stale data and invalid price values. Detect gaps and report them rather than silently filling them.

Use explicit symbol mapping; never blindly append suffixes. Validate broker symbol, digits, point, tick size/value, contract size, volume min/max/step, stop/freeze levels, profit currency, account currency, trading hours and current spread. Reject risk sizing when required metadata is missing.

Planned future universe:
- Forex majors and selected crosses.
- XAUUSD and XAGUSD.
- Indices such as US30, NAS100, SPX500, GER40 and UK100 or broker equivalents.
- BTCUSD and other supported cryptocurrencies.
- Additional commodities only after broker compatibility review.

Only symbols verified on the current Exness account can be enabled. The original baseline currently has XAUUSD, XAGUSD and US30. New symbols require independent configuration and validation.

Store all internal timestamps in UTC. Display in the user's configured timezone (initial default Africa/Lagos). Use the IANA timezone `America/New_York` for New York sessions and daylight-saving handling; never hardcode a permanent UTC offset.

# 8. SIGNAL GENERATION AND LIFECYCLE

A signal may be approved for publication only when:
1. Market data is valid and fresh.
2. CRT analysis completed through the preserved adapter.
3. Supporting ICT/SMC evidence is calculated.
4. Confluence is `READY_FOR_REVIEW`.
5. Directional hard conflicts are absent.
6. Entry, stop and targets come from a real upstream strategy result.
7. Price geometry and reward-to-risk are valid.
8. Independent risk validation passes.
9. Idempotency/duplicate prevention passes.

Never invent price levels to fill a UI card.

Signal fields:
- Unique signal ID and idempotency key.
- Canonical and broker symbol.
- BUY/SELL direction.
- Strategy name/version and signal timeframe.
- Created/as-of timestamps.
- Market reference price and data source.
- Entry price or entry zone.
- Stop-loss, TP1, TP2 and R multiples.
- Proposed risk %, estimated position size only when broker metadata is validated, account currency.
- Confluence score and per-timeframe evidence.
- Invalidation criteria, expiry, current status, session, spread and quality warnings.

Lifecycle states:
`CANDIDATE`, `AWAITING_CONFIRMATION`, `CONFIRMED`, `ENTRY_REACHED`, `ACTIVE`, `CLOSED`, `INVALIDATED`, `EXPIRED`, `REJECTED`.

Enforce documented legal transitions and append-only event history. Entry reached/active/invalidated/expired statuses must be based on validated market prices and rules, not a frontend user's click. Make transition retries idempotent.

TP1 baseline: 1.5R. Indicative TP1 partial: 50%. TP2 minimum: 1.8R. Stop: ATR-informed and structure-aware, sourced from the strategy output. These are recommendations only; do not execute partial closes or orders.

# 9. RISK MANAGEMENT — HARD GATES

Initial baselines inherited from the existing project:
- Risk per signal: 0.75% of configured equity reference.
- Maximum daily drawdown: 2%.
- Maximum aggregate portfolio open/proposed risk: 2%.
- TP1: 1.5R, indicative 50%.
- TP2 minimum: 1.8R.

Keep them centrally configurable but require authorised change, validation and audit history.

Calculate estimated monetary risk using equity, entry/stop distance, tick size/value, contract metadata and account currency. Where connected, validate with `mt5.order_calc_profit` strictly as a calculation. Respect volume min/max/step and round DOWN to volume step. Never round up to minimum; reject when minimum lot would exceed permitted risk. Missing metadata means reject sizing.

Implement daily drawdown relative to an explicit daily starting-equity reference and a documented broker-day reset time. Once 2% is reached, block new signal approvals and log the circuit breaker. Do not silently reset it.

Aggregate proposed/open risk across signals; add per-symbol concentration and correlation-aware warnings. Avoid double counting duplicate signals. Keep these outcomes distinct:
- `APPROVED_FOR_PUBLICATION`
- `REJECTED`
- `CIRCUIT_BREAKER`

Approval is publication approval only, never order execution.

# 10. BACKTESTING AND VALIDATION

Preserve the CRT baseline backtester where possible. Its existing assumptions include next-H1-open entry, BID OHLC conventions, conservative stop-first handling when stop and target are both touched in one candle, and TP1 partial plus remaining runner. These assumptions must be documented and challenged by sensitivity tests.

Add configurable realistic commission, swap, spread, slippage, trading hours, per-instrument contract specifications and market availability. Do not present zero commission as realistic broker costs. Use a justified Sharpe annualisation appropriate to instrument/timeframe rather than one fixed factor for every asset.

Use chronological evaluation, no lookahead, closed-candle decisions, out-of-sample holdout, walk-forward validation, strategy-version tracking, missing-data reports and portfolio-level analysis.

Metrics: trade count, wins/losses, win rate, profit factor, net return, maximum drawdown, average R, expectancy, average win/loss, consecutive wins/losses, Sharpe where appropriate, and results by symbol, timeframe, session and strategy version. Keep backtest, demo and live records separate. Display sample size with win rate. No guaranteed performance language.

# 11. PERSISTENCE AND CLOUD DATA MODEL

Local SQLite: signals, signal events, processed-bar keys, strategy version, risk state, daily drawdown state, outbox and idempotency records. Recover non-terminal signals and pending sync events after restart.

Cloud Firestore, when provisioned: `users`, `user_settings`, `watchlists`, `instruments`, `market_status`, `signals`, `signal_events`, `risk_snapshots`, `performance_snapshots`, `backtest_runs`, `system_status`, `agent_connections`, `audit_logs`.

Cloud ingestion must authenticate the machine agent, validate strict schemas, enforce event idempotency, record receipt times and return a verifiable acknowledgement. Avoid direct browser writes for authoritative signals or risk state.

# 12. API CONTRACTS

Use a documented, versioned API. Suggested cloud routes:
- `GET /api/health`
- `GET /api/system/status`
- `GET /api/markets` and `GET /api/markets/:symbol`
- `GET /api/signals` and `GET /api/signals/:id`
- `GET /api/signals/:id/events`
- `GET /api/signals/:id/analysis`
- `GET /api/risk/summary`
- `GET /api/risk/circuit-breaker`
- `GET /api/performance/summary`
- `GET /api/backtests` and `GET /api/backtests/:id`
- `GET /api/agent/status`
- authenticated machine-only `POST /api/agent/heartbeat`
- authenticated machine-only `POST /api/agent/events`
- authenticated user `POST /api/user/watchlist` and `POST /api/user/settings`

Do not duplicate local and cloud responsibilities. The existing Python FastAPI is the local agent API; Node.js is the cloud/user API. Define shared JSON schemas and explicit ownership of each route. No order execution endpoints.

Use authentication/authorisation, strict validation, pagination, rate limits, structured error responses and audit logging. WebSocket/Firestore events may include `signal.created`, `signal.updated`, `signal.confirmed`, `signal.entry_reached`, `signal.invalidated`, `signal.expired`, `signal.closed`, `risk.warning`, `risk.circuit_breaker`, `market.status_changed`, `agent.connected` and `agent.disconnected`.

# 13. FRONTEND EXPERIENCE

Design a professional institutional-style financial technology interface: dark navy/charcoal, clean typography, restrained cyan/blue/gold accents, green bullish, red bearish, amber warning and neutral unavailable states. Responsive on desktop, tablet and mobile. Avoid clutter, fake animations and decorative mock data.

Main navigation:
1. Overview
2. Live Signals
3. Market Watch
4. Multi-Timeframe Analysis
5. Risk Management
6. Portfolio Exposure
7. Backtesting
8. Performance Analytics
9. Signal History
10. Notifications
11. System Monitor
12. Settings

Overview: actual system status, MT5 connection, Python-agent heartbeat, last data update, enabled instruments, today's signal counts by state, active signals, daily drawdown, aggregate proposed risk, market session and data freshness.

Live signals: cards with symbol, BUY/SELL, state, entry, SL, TP1/TP2, R multiples, risk, confluence evidence score, strategy/version, creation time and session. Filters by symbol, direction, state, strategy, timeframe and date.

Signal detail: chart; entry, SL and targets; CRT boundaries; liquidity; FVG and Order Block zones; BOS/CHOCH; D1/H4/H1/M15/M5/M1 evidence; risk check; invalidation; full lifecycle timeline.

Market watch: real bid/ask, spread, price change, session, availability and data freshness only when received from the actual source. Otherwise show disconnected/unavailable or clearly labelled simulated data.

Risk: equity/balance only when authoritatively available, currency, proposed risk, daily drawdown, circuit breaker, aggregate risk, concentration and correlation warnings.

Analytics: separate historical backtest and demo results; filters by date, symbol, timeframe and strategy version; display sample sizes.

System monitor: MT5 terminal, demo account validation, Python engine, cloud API, data feed, database, WebSocket, last evaluation, last sync and errors.

No fake live metrics, fake account balances or fake connection badges. Provide useful loading, empty, error and disconnected states.

# 14. OPTIONAL GEMINI EXPLANATION ASSISTANT

Gemini may explain a validated signal, summarise CRT/ICT/SMC evidence, interpret risk calculations and summarise historical performance using structured data supplied by the application.

Gemini must not generate an authoritative live signal, invent market data, change CRT calculations, override risk controls, invent historical performance, claim guaranteed returns or execute trades. Clearly label generated explanations as AI-generated commentary. Use Gemini calls server-side with Secrets management.

# 15. SECURITY AND ROLES

Implement secure authentication, role-based access, server-side secrets, agent authentication, TLS, input validation, rate limiting, secure database rules, audit logging and safe error handling.

Roles: `ADMIN` (configuration/users/risk settings/system administration) and `VIEWER` (read-only signals, analysis and history). Default new users to least privilege. Require confirmation and audit trail for risk/configuration changes.

No MT5 password collection in the web application. The local agent must use the already authenticated desktop session. Verify the account is DEMO before enabling market monitoring. If demo status cannot be proven, show a warning and block the connection from being labelled demo-ready.

# 16. CONFIGURATION

Centralise: enabled symbols, broker mapping, timeframes, CRT version, detector settings, confluence weights and thresholds, risk %, drawdown, portfolio cap, TP1/TP2, ATR, session timezone, candle freshness, signal expiry, database, bridge, notification settings and feature flags.

Use `.env.example` only for variable names and explanations. Never commit real secrets. Keep the signal-only invariant enforced even if environment values are wrong; configuration must fail closed if asked to disable it.

# 17. TESTING

Extend tests for:
- CRT parity and untouched baseline.
- Closed-candle retrieval and no-lookahead.
- OHLC/timezone/staleness/gap validation.
- Explicit symbol mapping and broker metadata failures.
- Confirmed swing, FVG, sweep, BOS/CHOCH and Order Block logic.
- Bullish/bearish alignment, conflict, missing timeframe, stale data and evidence deduplication.
- Risk maths, tick-value calculator, round-down volume, minimum-lot rejection, daily circuit breaker, aggregate risk and correlation warnings.
- Signal creation, idempotency, legal/illegal transitions, expiry, invalidation, persistence and restart recovery.
- API auth, machine-to-machine auth, schema validation, pagination, rate limits, WebSocket/realtime updates and cloud outbox retry.
- Security: no execution route, no client secrets, no unauthenticated ingestion, no public MT5/local DB.

Run tests and compilation in their actual target runtimes. Report exact commands and results. Clearly separate mocked/offline tests from integration tests, demo tests and production tests.

# 18. IMPLEMENTATION ORDER

Phase A — Audit imported repository and create an implementation plan without modifying the CRT baseline.
Phase B — Build the React dashboard shell, responsive navigation and honest disconnected/empty states.
Phase C — Build Node.js cloud backend, authentication, Firestore (after user configuration), schemas and cloud APIs.
Phase D — Define and implement secure Python-agent-to-cloud contracts and an outbox ingestion path.
Phase E — Refine local Python agent and connect the existing FastAPI, market-data, CRT, detectors, confluence, risk, signal and persistence modules.
Phase F — Implement charts, signal detail, risk, history, performance and system-monitor views.
Phase G — Add realistic backtesting and analytics without lookahead.
Phase H — Test, document and prepare Windows/Exness DEMO setup.

Do not pretend the web preview has a live MT5 connection. The Python agent has to be installed and running on the user's PC, logged into an Exness DEMO terminal, and successfully synchronised before any status may be labelled connected.

# 19. GOOGLE AI STUDIO-SPECIFIC REQUIREMENTS

Use Google AI Studio Build for the React web client and Node.js cloud backend. Use Firebase Authentication/Firestore only after the user enables/configures the Firebase project. Use AI Studio's server-side Secrets handling for API credentials. Import and sync the repository through GitHub; do not ask the user to paste broker credentials into the prompt.

Do not assume the Build runtime can host the Windows MT5 terminal or run a persistent Python process. Do not attempt to connect to `localhost` on the user's PC from the cloud service. The Python agent connects outbound to the cloud.

If the AI Studio agent cannot write or execute `.py` modules in its workspace, do not work around that by converting the strategy to JavaScript. Keep Python changes in the separate local project and explain how to sync them using GitHub/local development tools.

# 20. FIRST TASK AND REQUIRED RESPONSE

Start by:
1. Inventorying the imported repository.
2. Identifying existing modules and tests.
3. Confirming the CRT source file is unchanged.
4. Identifying missing frontend/cloud pieces and potential integration conflicts.
5. Proposing an implementation sequence with minimal changes to proven Python modules.
6. Then begin implementing Phase A/B: create a professional, functional React dashboard shell with real loading, empty and disconnected states, typed models and API service boundaries. Do not fill it with fake live prices or pretend signals.

For each phase, report:
- Files created/modified.
- Actual features implemented.
- Tests/commands executed and exact results.
- External configuration still required.
- Known limitations and security concerns.
- Next bounded task.

The final product is a dependable, explainable, risk-controlled, multi-asset trading intelligence platform built around the preserved corrected CRT strategy. It publishes signals only. It does not execute trades.

**BUILD THE APPLICATION, NOT JUST A MOCKUP. PRESERVE THE CRT BASELINE. NEVER EXECUTE BROKER TRADES.**
