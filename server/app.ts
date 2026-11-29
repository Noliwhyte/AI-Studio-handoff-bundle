import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { CloudTradingStore, cloudStore as defaultStore } from './store.ts';
import { buildSimulatedInspectionBundle } from './simulatedFixture.ts';
import {
  BRIDGE_CONSTANTS,
  buildBridgeOpenApiSpec,
  isValidIsoUtcString,
  validateAgentEventPayload,
  validateHeartbeatPayload,
} from '../shared/bridgeValidation.ts';
import type { BridgeErrorResponse, UserRole } from '../shared/types.ts';

export interface AppServerOptions {
  store?: CloudTradingStore;
  enableVite?: boolean;
  rateLimitMaxPerMinute?: number;
  nowFn?: () => number;
}

function loadJsonSchema(filename: string): unknown {
  try {
    const filePath = path.resolve(process.cwd(), 'documentation', filename);
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return { type: 'object' };
  }
}

function bridgeError(
  res: express.Response,
  status: number,
  error: string,
  message: string,
  retryable: boolean,
  details?: string[]
) {
  const payload: BridgeErrorResponse = {
    error,
    message,
    retryable,
    ...(details && details.length > 0 ? { details } : {}),
  };
  return res.status(status).json(payload);
}

export async function createAppServer(options: AppServerOptions = {}) {
  const store = options.store ?? defaultStore;
  const nowFn = options.nowFn ?? (() => Date.now());
  const rateLimitMax = options.rateLimitMaxPerMinute ?? 240;

  const app = express();

  app.use((req, res, next) => {
    express.json({ limit: '1mb' })(req, res, (err) => {
      if (err) {
        return bridgeError(res, 400, 'MALFORMED_JSON', 'Request body is not valid JSON.', false);
      }
      next();
    });
  });

  // Sliding-window rate limiter per IP for API endpoints
  const requestWindow = new Map<string, number[]>();
  app.use('/api', (req, res, next) => {
    const key = req.ip || 'local';
    const now = nowFn();
    const hits = (requestWindow.get(key) || []).filter((t) => now - t < 60_000);
    if (hits.length >= rateLimitMax) {
      res.setHeader('Retry-After', '15');
      return bridgeError(
        res,
        429,
        'RATE_LIMIT_EXCEEDED',
        'Too many requests. Retry after backoff.',
        true
      );
    }
    hits.push(now);
    requestWindow.set(key, hits);
    next();
  });

  // Preview RBAC role (defaults to least-privilege VIEWER)
  let currentPreviewRole: UserRole = 'VIEWER';

  const requireAgentAuth: express.RequestHandler = (req, res, next) => {
    const xAgentToken = req.header('x-agent-token');
    const authHeader = req.header('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const providedToken = xAgentToken ?? bearerToken;

    if (!providedToken || providedToken.trim().length === 0) {
      return bridgeError(
        res,
        401,
        'MISSING_AGENT_TOKEN',
        'Missing authentication header. Provide X-Agent-Token (or Authorization: Bearer) with AGENT_BRIDGE_TOKEN.',
        false
      );
    }

    if (!store.verifyAgentToken(providedToken)) {
      return bridgeError(
        res,
        401,
        'INVALID_AGENT_TOKEN',
        'Invalid machine-to-machine agent token.',
        false
      );
    }

    const headerTs = req.header('x-agent-timestamp');
    if (headerTs !== undefined) {
      if (!isValidIsoUtcString(headerTs)) {
        return bridgeError(
          res,
          422,
          'TIMESTAMP_OUT_OF_TOLERANCE',
          'X-Agent-Timestamp header must be a valid ISO 8601 UTC timestamp.',
          false
        );
      }
      const headerMs = Date.parse(headerTs);
      const currentMs = nowFn();
      if (
        headerMs - currentMs > BRIDGE_CONSTANTS.MAX_FUTURE_SKEW_MS ||
        currentMs - headerMs > BRIDGE_CONSTANTS.HEARTBEAT_MAX_AGE_MS
      ) {
        return bridgeError(
          res,
          422,
          'TIMESTAMP_OUT_OF_TOLERANCE',
          'X-Agent-Timestamp header is outside permitted tolerance [-15m, +5m].',
          false
        );
      }
    }

    next();
  };

  // Health & OpenAPI Bridge Specification
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      signalOnlyMode: true,
      timestampUtc: new Date(nowFn()).toISOString(),
    });
  });

  app.get('/api/bridge/openapi.json', (_req, res) => {
    const hbSchema = loadJsonSchema('HEARTBEAT_SCHEMA.json');
    const evSchema = loadJsonSchema('SIGNAL_EVENT_SCHEMA.json');
    res.json(buildBridgeOpenApiSpec(hbSchema, evSchema));
  });

  app.get('/api/system/status', (_req, res) => {
    res.json(store.getSystemHealth());
  });

  app.get('/api/agent/status', (_req, res) => {
    res.json(store.getAgentStatus());
  });

  // Markets
  app.get('/api/markets', (_req, res) => {
    res.json({
      items: store.getMarkets(),
      dataSource: store.getAgentStatus().monitoringEnabled ? 'LIVE_DEMO_AGENT' : 'UNAVAILABLE',
    });
  });

  app.get('/api/markets/:symbol', (req, res) => {
    const market = store.getMarketBySymbol(req.params.symbol);
    if (!market) {
      return res.status(404).json({ error: 'SYMBOL_NOT_CONFIGURED' });
    }
    res.json(market);
  });

  // Signals
  app.get('/api/signals', (req, res) => {
    const items = store.getSignals({
      symbol: typeof req.query.symbol === 'string' ? req.query.symbol : undefined,
      direction: typeof req.query.direction === 'string' ? req.query.direction : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      timeframe: typeof req.query.timeframe === 'string' ? req.query.timeframe : undefined,
    });
    res.json({
      items,
      total: items.length,
    });
  });

  app.get('/api/signals/:id', (req, res) => {
    const signal = store.getSignalById(req.params.id);
    if (!signal) {
      return res.status(404).json({ error: 'SIGNAL_NOT_FOUND' });
    }
    res.json(signal);
  });

  app.get('/api/signals/:id/events', (req, res) => {
    res.json({ items: store.getSignalEvents(req.params.id) });
  });

  app.get('/api/signals/:id/analysis', (req, res) => {
    const signal = store.getSignalById(req.params.id);
    if (!signal) {
      return res.status(404).json({ error: 'SIGNAL_NOT_FOUND' });
    }
    res.json({
      signalId: signal.id,
      crtContext: signal.crtContext,
      timeframeEvidence: signal.timeframeEvidence,
      riskValidation: signal.riskValidation,
    });
  });

  // Risk & Performance & Backtests
  app.get('/api/risk/summary', (_req, res) => {
    res.json(store.getRiskSummary());
  });

  app.get('/api/risk/circuit-breaker', (_req, res) => {
    const summary = store.getRiskSummary();
    res.json({
      circuitBreakerActive: summary.circuitBreakerActive,
      reason: summary.circuitBreakerReason,
      currentDailyDrawdownPct: summary.currentDailyDrawdownPct,
      maxDailyDrawdownPct: summary.maxDailyDrawdownPct,
      brokerDayResetUtc: summary.brokerDayResetUtc,
    });
  });

  app.get('/api/performance/summary', (_req, res) => {
    res.json(store.getPerformanceSummary());
  });

  app.get('/api/backtests', (_req, res) => {
    res.json({ items: store.getBacktests() });
  });

  app.get('/api/backtests/:id', (req, res) => {
    const run = store.getBacktestById(req.params.id);
    if (!run) {
      return res.status(404).json({ error: 'BACKTEST_NOT_FOUND' });
    }
    res.json(run);
  });

  // Notifications & Audit
  app.get('/api/notifications', (_req, res) => {
    res.json({ items: store.getNotifications() });
  });

  app.post('/api/notifications/:id/ack', (req, res) => {
    const ok = store.acknowledgeNotification(req.params.id);
    if (!ok) return res.status(404).json({ error: 'NOTIFICATION_NOT_FOUND' });
    res.json({ ok: true });
  });

  app.get('/api/audit-logs', (_req, res) => {
    res.json({ items: store.getAuditLogs() });
  });

  // Session Role & User Preferences
  app.get('/api/auth/session', (_req, res) => {
    res.json({
      role: currentPreviewRole,
      firebaseAuthEnabled: false,
      note: 'Preview RBAC session. Connect Firebase Auth for production multi-user identity.',
    });
  });

  app.post('/api/auth/role', (req, res) => {
    const nextRole = req.body?.role;
    if (nextRole !== 'ADMIN' && nextRole !== 'VIEWER') {
      return res.status(400).json({ error: 'INVALID_ROLE' });
    }
    currentPreviewRole = nextRole;
    res.json({ role: currentPreviewRole });
  });

  app.get('/api/user/settings', (_req, res) => {
    res.json(store.getSettings());
  });

  app.post('/api/user/watchlist', (req, res) => {
    if (!Array.isArray(req.body?.symbols)) {
      return res.status(400).json({ error: 'INVALID_WATCHLIST_PAYLOAD' });
    }
    const updated = store.updateWatchlist(req.body.symbols, currentPreviewRole);
    res.json(updated);
  });

  app.post('/api/user/settings', (req, res) => {
    const result = store.updateSettings(req.body ?? {}, currentPreviewRole);
    if (!result.ok) {
      return res.status(403).json({ error: 'SETTINGS_UPDATE_REJECTED', message: result.error });
    }
    res.json(result.settings);
  });

  // Authenticated Machine-to-Machine Agent Bridge Routes
  app.post('/api/agent/heartbeat', requireAgentAuth, (req, res) => {
    const validation = validateHeartbeatPayload(req.body);
    if (!validation.ok) {
      return bridgeError(
        res,
        validation.status,
        validation.code,
        validation.message,
        false,
        validation.details
      );
    }

    const headerTs = req.header('x-agent-timestamp');
    if (headerTs) {
      const diff = Math.abs(Date.parse(headerTs) - Date.parse(validation.value.observedAtUtc));
      if (diff > BRIDGE_CONSTANTS.MAX_FUTURE_SKEW_MS) {
        return bridgeError(
          res,
          422,
          'TIMESTAMP_OUT_OF_TOLERANCE',
          'X-Agent-Timestamp diverges from observedAtUtc by more than 5 minutes.',
          false
        );
      }
    }

    const result = store.ingestHeartbeat(validation.value);
    if (!result.ok) {
      return bridgeError(res, result.status, result.code, result.message, false);
    }

    res.status(200).json(result.ack);
  });

  app.post('/api/agent/events', requireAgentAuth, (req, res) => {
    const validation = validateAgentEventPayload(req.body);
    if (!validation.ok) {
      return bridgeError(
        res,
        validation.status,
        validation.code,
        validation.message,
        false,
        validation.details
      );
    }

    const result = store.ingestAgentEvent(validation.value);
    if (!result.ok) {
      return bridgeError(res, result.status, result.code, result.message, false);
    }

    res.status(result.status).json(result.ack);
  });

  // Explicitly isolated SIMULATED fixture endpoint for optional UI inspection
  app.get('/api/simulated/fixture', (_req, res) => {
    res.json(buildSimulatedInspectionBundle());
  });

  // Explicitly block any legacy or accidental trade execution paths
  app.use('/api/orders', (_req, res) => {
    res.status(403).json({
      error: 'EXECUTION_FORBIDDEN',
      message:
        'CRT Trading Intelligence is strictly signal-only. Broker order execution is prohibited.',
    });
  });

  // Error handler for unexpected internal errors
  app.use(
    (
      err: Error,
      req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error('Unhandled server error:', err);
      if (req.path.startsWith('/api/agent/')) {
        return bridgeError(
          res,
          500,
          'INTERNAL_SERVER_ERROR',
          'Unexpected server failure while processing bridge request.',
          true
        );
      }
      res.status(500).json({ error: 'INTERNAL_SERVER_ERROR' });
    }
  );

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  store.attachBroadcast(
    (eventType, payload) => {
      const frame = JSON.stringify({
        eventType,
        payload,
        timestampUtc: new Date(nowFn()).toISOString(),
      });
      for (const client of wss.clients) {
        if (client.readyState === WebSocket.OPEN) {
          client.send(frame);
        }
      }
    },
    () => wss.clients.size
  );

  wss.on('connection', (ws) => {
    ws.send(
      JSON.stringify({
        eventType: 'system.connected',
        payload: store.getSystemHealth(),
        timestampUtc: new Date(nowFn()).toISOString(),
      })
    );
  });

  // Sweep stale heartbeats every 15 seconds
  const sweepTimer = setInterval(() => {
    store.sweepStaleAgent();
  }, 15_000);
  sweepTimer.unref();

  if (options.enableVite !== false) {
    if (process.env.NODE_ENV === 'production') {
      const distDir = path.resolve(process.cwd(), 'dist');
      app.use(express.static(distDir));
      app.get('*splat', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    }
  }

  return {
    app,
    server,
    wss,
    store,
    close: async () => {
      clearInterval(sweepTimer);
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
