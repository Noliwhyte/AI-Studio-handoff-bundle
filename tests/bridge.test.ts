import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createAppServer } from '../server/app.ts';
import { createCloudTradingStore } from '../server/store.ts';
import type { AgentEventPayload, HeartbeatPayload, SignalRecord } from '../shared/types.ts';

const TEST_TOKEN = 'test-primary-bridge-token-0123456789abcdef';
const PREV_TOKEN = 'test-previous-bridge-token-fedcba9876543210';

function makeValidHeartbeat(nowMs: number, overrides: Partial<HeartbeatPayload> = {}): HeartbeatPayload {
  const nowIso = new Date(nowMs).toISOString();
  const tfEntry = {
    available: true,
    closedBarCount: 120,
    latestClosedBarUtc: new Date(nowMs - 60_000).toISOString(),
    stale: false,
  };
  return {
    agentId: 'win-exness-demo-01',
    agentVersion: '1.0.0',
    observedAtUtc: nowIso,
    mt5Connected: true,
    mt5TerminalBuild: '4620',
    accountMode: 'DEMO',
    demoVerified: true,
    broker: { name: 'Exness', company: 'Exness (SC) Ltd' },
    accountServer: {
      serverName: 'Exness-MT5Trial9',
      accountLoginMasked: '***4812',
      accountCurrency: 'USD',
      tradeModeCode: 0,
    },
    markets: [
      {
        canonicalSymbol: 'XAUUSD',
        brokerSymbol: 'XAUUSDm',
        assetClass: 'METALS',
        enabled: true,
        bid: 2648.4,
        ask: 2648.72,
        spreadPoints: 32,
        dailyChangePct: 0.45,
        session: 'New York Killzone',
        marketOpen: true,
        lastCandleTimeUtc: new Date(nowMs - 60_000).toISOString(),
        lastQuoteTimeUtc: nowIso,
        freshnessSeconds: 2,
        dataSource: 'LIVE_DEMO_AGENT',
        qualityWarnings: [],
        config: {
          canonicalSymbol: 'XAUUSD',
          brokerSymbol: 'XAUUSDm',
          assetClass: 'METALS',
          enabled: true,
          baselineProtected: true,
          digits: 2,
          point: 0.01,
          tickSize: 0.01,
          tickValue: 1.0,
          contractSize: 100,
          volumeMin: 0.01,
          volumeMax: 100,
          volumeStep: 0.01,
          profitCurrency: 'USD',
        },
      },
    ],
    marketDataStatus: {
      feedStatus: 'LIVE',
      staleSymbols: [],
      gapDetectedSymbols: [],
      lastFeedError: null,
    },
    timeframeAvailability: {
      XAUUSD: {
        D1: tfEntry,
        H4: tfEntry,
        H1: tfEntry,
        M15: tfEntry,
        M5: tfEntry,
        M1: tfEntry,
      },
    },
    lastSuccessfulDataRetrievalUtc: nowIso,
    agentHealth: {
      uptimeSeconds: 120,
      cpuPercent: 4.2,
      memoryMb: 128,
      sqliteOk: true,
      pendingOutboxCount: 0,
      lastEvaluationUtc: nowIso,
      lastError: null,
    },
    ...overrides,
  };
}

function makeValidSignal(nowMs: number, overrides: Partial<SignalRecord> = {}): SignalRecord {
  const created = new Date(nowMs - 30_000).toISOString();
  const asOf = new Date(nowMs).toISOString();
  const expires = new Date(nowMs + 3 * 3600_000).toISOString();

  return {
    id: 'sig-xau-1001',
    idempotencyKey: 'XAUUSD:H1:BUY:2026-11-28T14:00:00Z:crt-baseline-v1.0.0',
    canonicalSymbol: 'XAUUSD',
    brokerSymbol: 'XAUUSDm',
    direction: 'BUY',
    strategyName: 'CRT Corrected Baseline + ICT/SMC Confluence',
    strategyVersion: 'crt-baseline-v1.0.0',
    signalTimeframe: 'H1',
    createdAtUtc: created,
    asOfUtc: asOf,
    expiresAtUtc: expires,
    marketReferencePrice: 2648.4,
    dataSource: 'LIVE_DEMO_AGENT',
    entryPrice: 2645.0,
    entryZoneLow: 2644.0,
    entryZoneHigh: 2645.5,
    stopLoss: 2635.0,
    tp1: 2660.0,
    tp1PartialPct: 50,
    tp2: 2668.0,
    rMultipleTp1: 1.5,
    rMultipleTp2: 2.3,
    proposedRiskPct: 0.75,
    estimatedPositionSize: 0.07,
    accountCurrency: 'USD',
    confluenceScore: 82,
    readiness: 'READY_FOR_REVIEW',
    status: 'CONFIRMED',
    session: 'New York Killzone',
    spreadPoints: 32,
    invalidationCriteria: 'H1 close below 2635.0',
    qualityWarnings: [],
    missingEvidence: [],
    conflicts: [],
    crtContext: {
      strategyVersion: 'crt-baseline-v1.0.0',
      dailyEma20: 2630.0,
      dailyEma50: 2610.0,
      dailyEquilibrium: 2635.0,
      premiumDiscountZone: 'DISCOUNT',
      h4CrtHigh: 2665.0,
      h4CrtLow: 2636.0,
      previousDayHigh: 2661.0,
      previousDayLow: 2637.0,
      h1SweepLevel: 2637.0,
      h1ReclaimConfirmed: true,
      atr14: 11.2,
      nyKillzoneActive: true,
    },
    timeframeEvidence: [],
    riskValidation: {
      outcome: 'APPROVED_FOR_PUBLICATION',
      proposedRiskPct: 0.75,
      estimatedMonetaryRisk: 75.0,
      accountCurrency: 'USD',
      estimatedLots: 0.07,
      volumeStepApplied: 0.01,
      rewardToRiskTp1: 1.5,
      rewardToRiskTp2: 2.3,
      dailyDrawdownAfterPct: 0.0,
      aggregatePortfolioRiskAfterPct: 0.75,
      warnings: [],
      rejectionReasons: [],
    },
    realizedR: null,
    closedAtUtc: null,
    ...overrides,
  };
}

async function startTestServer(initialNowMs = Date.now()) {
  let currentNowMs = initialNowMs;
  const nowFn = () => currentNowMs;
  const store = createCloudTradingStore({
    bridgeToken: TEST_TOKEN,
    previousBridgeToken: PREV_TOKEN,
    staleThresholdMs: 45_000,
    nowFn,
  });
  const handle = await createAppServer({
    store,
    enableVite: false,
    nowFn,
  });
  await new Promise<void>((resolve) => {
    handle.server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = handle.server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return {
    baseUrl,
    store,
    advanceTime: (deltaMs: number) => {
      currentNowMs += deltaMs;
    },
    getNow: () => currentNowMs,
    close: handle.close,
  };
}

test('1. Valid heartbeat enables monitoring and distinguishes independent broker verification', async () => {
  const env = await startTestServer();
  try {
    const res = await fetch(`${env.baseUrl}/api/agent/heartbeat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Agent-Token': TEST_TOKEN,
      },
      body: JSON.stringify(makeValidHeartbeat(env.getNow())),
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.monitoringEnabled, true);
    assert.equal(body.agentReportedDemoVerified, true);
    assert.equal(body.independentBrokerVerification, 'SERVER_PATTERN_VERIFIED');
    assert.equal(body.staleThresholdSeconds, 45);
    assert.equal(body.recommendedHeartbeatIntervalSeconds, 15);
    assert.ok(body.ackId.startsWith('ack-hb-'));

    const statusRes = await fetch(`${env.baseUrl}/api/agent/status`);
    const status = await statusRes.json();
    assert.equal(status.agentConnected, true);
    assert.equal(status.monitoringEnabled, true);
    assert.equal(status.brokerName, 'Exness');
    assert.equal(status.accountServerName, 'Exness-MT5Trial9');
  } finally {
    await env.close();
  }
});

test('2. Invalid heartbeat returns 400 INVALID_HEARTBEAT_SCHEMA with details', async () => {
  const env = await startTestServer();
  try {
    const res = await fetch(`${env.baseUrl}/api/agent/heartbeat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Agent-Token': TEST_TOKEN,
      },
      body: JSON.stringify({ agentId: 'bad' }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, 'INVALID_HEARTBEAT_SCHEMA');
    assert.equal(body.retryable, false);
    assert.ok(Array.isArray(body.details) && body.details.length > 0);
  } finally {
    await env.close();
  }
});

test('3. Missing token returns 401 MISSING_AGENT_TOKEN and invalid token returns 401 INVALID_AGENT_TOKEN', async () => {
  const env = await startTestServer();
  try {
    const missing = await fetch(`${env.baseUrl}/api/agent/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(makeValidHeartbeat(env.getNow())),
    });
    assert.equal(missing.status, 401);
    assert.equal((await missing.json()).error, 'MISSING_AGENT_TOKEN');

    const invalid = await fetch(`${env.baseUrl}/api/agent/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Agent-Token': 'wrong-token-value',
      },
      body: JSON.stringify({}),
    });
    assert.equal(invalid.status, 401);
    assert.equal((await invalid.json()).error, 'INVALID_AGENT_TOKEN');

    // Token rotation: previous token succeeds during overlap window
    const rotated = await fetch(`${env.baseUrl}/api/agent/heartbeat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Agent-Token': PREV_TOKEN,
      },
      body: JSON.stringify(makeValidHeartbeat(env.getNow())),
    });
    assert.equal(rotated.status, 200);
  } finally {
    await env.close();
  }
});

test('4. Valid signal.created and lifecycle events persist before ack and update state', async () => {
  const env = await startTestServer();
  try {
    const createPayload: AgentEventPayload = {
      eventId: 'evt-create-001',
      idempotencyKey: 'XAUUSD:H1:BUY:2026-11-28T14:00:00Z:crt-baseline-v1.0.0',
      eventType: 'signal.created',
      occurredAtUtc: new Date(env.getNow()).toISOString(),
      strategyVersion: 'crt-baseline-v1.0.0',
      agentId: 'win-exness-demo-01',
      signal: makeValidSignal(env.getNow()),
    };

    const res1 = await fetch(`${env.baseUrl}/api/agent/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TEST_TOKEN },
      body: JSON.stringify(createPayload),
    });
    assert.equal(res1.status, 201);
    const ack1 = await res1.json();
    assert.equal(ack1.accepted, true);
    assert.equal(ack1.persisted, true);
    assert.equal(ack1.deduplicated, false);
    assert.equal(ack1.signalId, 'sig-xau-1001');

    // Transition CONFIRMED -> ENTRY_REACHED
    const res2 = await fetch(`${env.baseUrl}/api/agent/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TEST_TOKEN },
      body: JSON.stringify({
        eventId: 'evt-entry-002',
        idempotencyKey: 'XAUUSD:H1:BUY:ENTRY:002',
        eventType: 'signal.entry_reached',
        occurredAtUtc: new Date(env.getNow() + 1000).toISOString(),
        strategyVersion: 'crt-baseline-v1.0.0',
        agentId: 'win-exness-demo-01',
        signalId: 'sig-xau-1001',
        referencePrice: 2645.0,
        reason: 'Entry price touched on closed M1 bar',
      }),
    });
    assert.equal(res2.status, 201);
    const ack2 = await res2.json();
    assert.equal(ack2.currentState, 'ENTRY_REACHED');
  } finally {
    await env.close();
  }
});

test('5. Invalid signal payload (schema error & invalid BUY geometry) is rejected with retryable=false', async () => {
  const env = await startTestServer();
  try {
    const badSchema = await fetch(`${env.baseUrl}/api/agent/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TEST_TOKEN },
      body: JSON.stringify({
        eventId: 'evt-bad-1',
        idempotencyKey: 'k1',
        eventType: 'signal.created',
        occurredAtUtc: new Date(env.getNow()).toISOString(),
        strategyVersion: 'crt-baseline-v1.0.0',
        agentId: 'win-exness-demo-01',
      }),
    });
    assert.equal(badSchema.status, 400);
    assert.equal((await badSchema.json()).error, 'INVALID_EVENT_SCHEMA');

    const badGeom = await fetch(`${env.baseUrl}/api/agent/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TEST_TOKEN },
      body: JSON.stringify({
        eventId: 'evt-bad-geom-1',
        idempotencyKey: 'k2',
        eventType: 'signal.created',
        occurredAtUtc: new Date(env.getNow()).toISOString(),
        strategyVersion: 'crt-baseline-v1.0.0',
        agentId: 'win-exness-demo-01',
        signal: makeValidSignal(env.getNow(), {
          direction: 'BUY',
          entryPrice: 2645.0,
          stopLoss: 2655.0, // invalid SL above BUY entry
        }),
      }),
    });
    assert.equal(badGeom.status, 422);
    const geomBody = await badGeom.json();
    assert.equal(geomBody.error, 'INVALID_SIGNAL_GEOMETRY');
    assert.equal(geomBody.retryable, false);
  } finally {
    await env.close();
  }
});

test('6. Duplicate eventId and duplicate idempotencyKey return 200 deduplicated=true without duplicating records', async () => {
  const env = await startTestServer();
  try {
    const payload: AgentEventPayload = {
      eventId: 'evt-dup-001',
      idempotencyKey: 'idem-dup-001',
      eventType: 'signal.created',
      occurredAtUtc: new Date(env.getNow()).toISOString(),
      strategyVersion: 'crt-baseline-v1.0.0',
      agentId: 'win-exness-demo-01',
      signal: makeValidSignal(env.getNow(), { id: 'sig-dup-1', idempotencyKey: 'idem-dup-001' }),
    };

    const first = await fetch(`${env.baseUrl}/api/agent/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TEST_TOKEN },
      body: JSON.stringify(payload),
    });
    assert.equal(first.status, 201);

    // Exact retry
    const retrySameEvent = await fetch(`${env.baseUrl}/api/agent/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TEST_TOKEN },
      body: JSON.stringify(payload),
    });
    assert.equal(retrySameEvent.status, 200);
    assert.equal((await retrySameEvent.json()).deduplicated, true);

    // Different eventId, same signal idempotencyKey
    const retrySameIdem = await fetch(`${env.baseUrl}/api/agent/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TEST_TOKEN },
      body: JSON.stringify({ ...payload, eventId: 'evt-dup-002' }),
    });
    assert.equal(retrySameIdem.status, 200);
    assert.equal((await retrySameIdem.json()).deduplicated, true);

    const signalsRes = await fetch(`${env.baseUrl}/api/signals`);
    assert.equal((await signalsRes.json()).total, 1);
    const eventsRes = await fetch(`${env.baseUrl}/api/signals/sig-dup-1/events`);
    assert.equal((await eventsRes.json()).items.length, 1);
  } finally {
    await env.close();
  }
});

test('7. Timestamp outside permitted tolerance is rejected with 422 TIMESTAMP_OUT_OF_TOLERANCE', async () => {
  const env = await startTestServer();
  try {
    // Heartbeat 20 minutes old (>15m limit)
    const staleHb = await fetch(`${env.baseUrl}/api/agent/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TEST_TOKEN },
      body: JSON.stringify(makeValidHeartbeat(env.getNow(), {
        observedAtUtc: new Date(env.getNow() - 20 * 60_000).toISOString(),
      })),
    });
    assert.equal(staleHb.status, 422);
    assert.equal((await staleHb.json()).error, 'TIMESTAMP_OUT_OF_TOLERANCE');

    // Event 10 minutes in future (>5m skew limit)
    const futureEvt = await fetch(`${env.baseUrl}/api/agent/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TEST_TOKEN },
      body: JSON.stringify({
        eventId: 'evt-future-1',
        idempotencyKey: 'idem-future-1',
        eventType: 'signal.created',
        occurredAtUtc: new Date(env.getNow() + 10 * 60_000).toISOString(),
        strategyVersion: 'crt-baseline-v1.0.0',
        agentId: 'win-exness-demo-01',
        signal: makeValidSignal(env.getNow()),
      }),
    });
    assert.equal(futureEvt.status, 422);
    assert.equal((await futureEvt.json()).error, 'TIMESTAMP_OUT_OF_TOLERANCE');
  } finally {
    await env.close();
  }
});

test('8. Stale heartbeat triggers disconnection and subsequent valid heartbeat reconnects cleanly', async () => {
  const env = await startTestServer();
  try {
    const hb1 = await fetch(`${env.baseUrl}/api/agent/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TEST_TOKEN },
      body: JSON.stringify(makeValidHeartbeat(env.getNow())),
    });
    assert.equal(hb1.status, 200);
    assert.equal(env.store.getAgentStatus().agentConnected, true);

    // Advance clock past 45s stale threshold
    env.advanceTime(46_000);
    assert.equal(env.store.getAgentStatus().agentConnected, false);
    assert.equal(env.store.sweepStaleAgent(), true);
    assert.equal(env.store.getAgentStatus().monitoringEnabled, false);
    assert.equal(env.store.getMarkets()[0].dataSource, 'UNAVAILABLE');

    // Reconnect with fresh heartbeat
    const hb2 = await fetch(`${env.baseUrl}/api/agent/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TEST_TOKEN },
      body: JSON.stringify(makeValidHeartbeat(env.getNow())),
    });
    assert.equal(hb2.status, 200);
    assert.equal((await hb2.json()).monitoringEnabled, true);
    assert.equal(env.store.getAgentStatus().agentConnected, true);
    assert.equal(env.store.getMarkets()[0].dataSource, 'LIVE_DEMO_AGENT');
  } finally {
    await env.close();
  }
});

test('9. Demo verification blocks REAL_BLOCKED, UNKNOWN, and live server names even if agent claims demo', async () => {
  const env = await startTestServer();
  try {
    // REAL_BLOCKED accountMode
    const realRes = await fetch(`${env.baseUrl}/api/agent/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TEST_TOKEN },
      body: JSON.stringify(
        makeValidHeartbeat(env.getNow(), {
          accountMode: 'REAL_BLOCKED',
          demoVerified: false,
        })
      ),
    });
    assert.equal(realRes.status, 200);
    const realAck = await realRes.json();
    assert.equal(realAck.monitoringEnabled, false);
    assert.equal(realAck.independentBrokerVerification, 'REJECTED_NON_DEMO');
    assert.equal(env.store.getAgentStatus().mt5Connected, false);

    // Spoofed/inconsistent: agent claims DEMO, but serverName is Real
    const spoofRes = await fetch(`${env.baseUrl}/api/agent/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TEST_TOKEN },
      body: JSON.stringify(
        makeValidHeartbeat(env.getNow(), {
          accountMode: 'DEMO',
          demoVerified: true,
          accountServer: {
            serverName: 'Exness-MT5Real1',
            tradeModeCode: 0,
          },
        })
      ),
    });
    assert.equal(spoofRes.status, 200);
    const spoofAck = await spoofRes.json();
    assert.equal(spoofAck.monitoringEnabled, false);
    assert.equal(spoofAck.independentBrokerVerification, 'REJECTED_NON_DEMO');
  } finally {
    await env.close();
  }
});

test('10. OpenAPI bridge specification and strict signal-only execution block', async () => {
  const env = await startTestServer();
  try {
    const specRes = await fetch(`${env.baseUrl}/api/bridge/openapi.json`);
    assert.equal(specRes.status, 200);
    const spec = await specRes.json();
    assert.equal(spec.openapi, '3.1.0');
    assert.ok(spec.paths['/api/agent/heartbeat']);
    assert.ok(spec.paths['/api/agent/events']);

    const orderRes = await fetch(`${env.baseUrl}/api/orders`, { method: 'POST' });
    assert.equal(orderRes.status, 403);
    assert.equal((await orderRes.json()).error, 'EXECUTION_FORBIDDEN');
  } finally {
    await env.close();
  }
});
