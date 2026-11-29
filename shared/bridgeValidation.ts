import type {
  AgentEventPayload,
  HeartbeatPayload,
  MarketInstrument,
  SignalEventType,
  SignalRecord,
  SignalState,
  Timeframe,
} from './types.ts';

export const BRIDGE_CONSTANTS = {
  RECOMMENDED_HEARTBEAT_INTERVAL_SECONDS: 15,
  STALE_AGENT_THRESHOLD_SECONDS: 45,
  HEARTBEAT_MAX_AGE_MS: 15 * 60_000,
  EVENT_MAX_AGE_MS: 24 * 60 * 60_000,
  MAX_FUTURE_SKEW_MS: 5 * 60_000,
  ALLOWED_TIMEFRAMES: ['D1', 'H4', 'H1', 'M15', 'M5', 'M1'] as const,
  ALLOWED_ACCOUNT_MODES: ['DEMO', 'REAL_BLOCKED', 'UNKNOWN'] as const,
  ALLOWED_FEED_STATUSES: ['LIVE', 'STALE', 'MARKET_CLOSED', 'DISCONNECTED'] as const,
  ALLOWED_DIRECTIONS: ['BUY', 'SELL'] as const,
  ALLOWED_SIGNAL_STATES: [
    'CANDIDATE',
    'AWAITING_CONFIRMATION',
    'CONFIRMED',
    'ENTRY_REACHED',
    'ACTIVE',
    'CLOSED',
    'INVALIDATED',
    'EXPIRED',
    'REJECTED',
  ] as const,
  ALLOWED_EVENT_TYPES: [
    'signal.created',
    'signal.updated',
    'signal.confirmed',
    'signal.entry_reached',
    'signal.active',
    'signal.invalidated',
    'signal.expired',
    'signal.closed',
    'signal.rejected',
  ] as const,
};

const AGENT_ID_REGEX = /^[a-zA-Z0-9._-]{3,64}$/;
const SEMVER_OR_VERSION_REGEX = /^[a-zA-Z0-9._+-]{1,32}$/;
const SYMBOL_REGEX = /^[A-Z0-9._-]{2,20}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown, maxLen = 256): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isValidIsoUtcString(value: unknown): value is string {
  if (typeof value !== 'string' || value.trim().length < 10) return false;
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(value)) return false;
  return !Number.isNaN(Date.parse(value));
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: string; status: number; message: string; details: string[] };

export function validateHeartbeatPayload(body: unknown): ValidationResult<HeartbeatPayload> {
  if (!isRecord(body)) {
    return {
      ok: false,
      code: 'INVALID_HEARTBEAT_SCHEMA',
      status: 400,
      message: 'Heartbeat body must be a JSON object.',
      details: ['root must be an object'],
    };
  }

  const errors: string[] = [];

  if (!isNonEmptyString(body.agentId, 64) || !AGENT_ID_REGEX.test(body.agentId)) {
    errors.push('agentId is required and must match ^[a-zA-Z0-9._-]{3,64}$');
  }
  if (!isNonEmptyString(body.agentVersion, 32) || !SEMVER_OR_VERSION_REGEX.test(body.agentVersion)) {
    errors.push('agentVersion is required (1-32 chars)');
  }
  if (!isValidIsoUtcString(body.observedAtUtc)) {
    errors.push('observedAtUtc is required and must be an ISO 8601 UTC timestamp');
  }
  if (typeof body.mt5Connected !== 'boolean') {
    errors.push('mt5Connected is required and must be a boolean');
  }
  if (
    body.mt5TerminalBuild !== undefined &&
    body.mt5TerminalBuild !== null &&
    typeof body.mt5TerminalBuild !== 'string'
  ) {
    errors.push('mt5TerminalBuild must be a string or null');
  }
  if (
    typeof body.accountMode !== 'string' ||
    !(BRIDGE_CONSTANTS.ALLOWED_ACCOUNT_MODES as readonly string[]).includes(body.accountMode)
  ) {
    errors.push('accountMode must be one of DEMO | REAL_BLOCKED | UNKNOWN');
  }
  if (typeof body.demoVerified !== 'boolean') {
    errors.push('demoVerified is required and must be a boolean');
  }

  if (!isRecord(body.broker) || !isNonEmptyString(body.broker.name, 128)) {
    errors.push('broker.name is required and must be a non-empty string');
  }
  if (!isRecord(body.accountServer) || !isNonEmptyString(body.accountServer.serverName, 128)) {
    errors.push('accountServer.serverName is required and must be a non-empty string');
  } else if (
    body.accountServer.tradeModeCode !== undefined &&
    body.accountServer.tradeModeCode !== null &&
    !Number.isInteger(body.accountServer.tradeModeCode)
  ) {
    errors.push('accountServer.tradeModeCode must be an integer or null');
  }

  if (!Array.isArray(body.markets)) {
    errors.push('markets is required and must be an array');
  } else {
    body.markets.forEach((m, idx) => {
      if (!isRecord(m) || !isNonEmptyString(m.canonicalSymbol, 20) || !SYMBOL_REGEX.test(m.canonicalSymbol)) {
        errors.push(`markets[${idx}].canonicalSymbol is required and must match ^[A-Z0-9._-]{2,20}$`);
      } else {
        if (typeof m.enabled !== 'boolean') {
          errors.push(`markets[${idx}].enabled must be a boolean`);
        }
        if (m.bid !== null && m.bid !== undefined && !isFiniteNumber(m.bid)) {
          errors.push(`markets[${idx}].bid must be a finite number or null`);
        }
        if (m.ask !== null && m.ask !== undefined && !isFiniteNumber(m.ask)) {
          errors.push(`markets[${idx}].ask must be a finite number or null`);
        }
        if (isFiniteNumber(m.bid) && isFiniteNumber(m.ask) && m.ask < m.bid) {
          errors.push(`markets[${idx}].ask must be >= bid`);
        }
      }
    });
  }

  if (!isRecord(body.marketDataStatus)) {
    errors.push('marketDataStatus is required and must be an object');
  } else {
    if (
      typeof body.marketDataStatus.feedStatus !== 'string' ||
      !(BRIDGE_CONSTANTS.ALLOWED_FEED_STATUSES as readonly string[]).includes(
        body.marketDataStatus.feedStatus
      )
    ) {
      errors.push('marketDataStatus.feedStatus must be LIVE | STALE | MARKET_CLOSED | DISCONNECTED');
    }
    if (!Array.isArray(body.marketDataStatus.staleSymbols)) {
      errors.push('marketDataStatus.staleSymbols must be an array of strings');
    }
    if (!Array.isArray(body.marketDataStatus.gapDetectedSymbols)) {
      errors.push('marketDataStatus.gapDetectedSymbols must be an array of strings');
    }
  }

  if (!isRecord(body.timeframeAvailability)) {
    errors.push('timeframeAvailability is required and must be an object keyed by canonical symbol');
  } else {
    for (const [sym, tfMap] of Object.entries(body.timeframeAvailability)) {
      if (!isRecord(tfMap)) {
        errors.push(`timeframeAvailability.${sym} must be an object`);
        continue;
      }
      for (const tf of BRIDGE_CONSTANTS.ALLOWED_TIMEFRAMES) {
        const entry = tfMap[tf];
        if (!isRecord(entry)) {
          errors.push(`timeframeAvailability.${sym}.${tf} is required`);
          continue;
        }
        if (typeof entry.available !== 'boolean') {
          errors.push(`timeframeAvailability.${sym}.${tf}.available must be boolean`);
        }
        if (!Number.isInteger(entry.closedBarCount) || (entry.closedBarCount as number) < 0) {
          errors.push(`timeframeAvailability.${sym}.${tf}.closedBarCount must be integer >= 0`);
        }
        if (
          entry.latestClosedBarUtc !== null &&
          !isValidIsoUtcString(entry.latestClosedBarUtc)
        ) {
          errors.push(`timeframeAvailability.${sym}.${tf}.latestClosedBarUtc must be ISO UTC or null`);
        }
        if (typeof entry.stale !== 'boolean') {
          errors.push(`timeframeAvailability.${sym}.${tf}.stale must be boolean`);
        }
      }
    }
  }

  if (
    body.lastSuccessfulDataRetrievalUtc !== null &&
    !isValidIsoUtcString(body.lastSuccessfulDataRetrievalUtc)
  ) {
    errors.push('lastSuccessfulDataRetrievalUtc must be ISO 8601 UTC string or null');
  }

  if (!isRecord(body.agentHealth)) {
    errors.push('agentHealth is required and must be an object');
  } else {
    if (!isFiniteNumber(body.agentHealth.uptimeSeconds) || body.agentHealth.uptimeSeconds < 0) {
      errors.push('agentHealth.uptimeSeconds must be a non-negative number');
    }
    if (typeof body.agentHealth.sqliteOk !== 'boolean') {
      errors.push('agentHealth.sqliteOk must be a boolean');
    }
    if (
      !Number.isInteger(body.agentHealth.pendingOutboxCount) ||
      (body.agentHealth.pendingOutboxCount as number) < 0
    ) {
      errors.push('agentHealth.pendingOutboxCount must be an integer >= 0');
    }
    if (
      body.agentHealth.lastEvaluationUtc !== null &&
      body.agentHealth.lastEvaluationUtc !== undefined &&
      !isValidIsoUtcString(body.agentHealth.lastEvaluationUtc)
    ) {
      errors.push('agentHealth.lastEvaluationUtc must be ISO 8601 UTC or null');
    }
  }

  if (errors.length > 0) {
    return {
      ok: false,
      code: 'INVALID_HEARTBEAT_SCHEMA',
      status: 400,
      message: 'Heartbeat payload failed schema validation.',
      details: errors,
    };
  }

  return { ok: true, value: body as unknown as HeartbeatPayload };
}

function validateSignalRecord(signal: unknown): string[] {
  const errors: string[] = [];
  if (!isRecord(signal)) {
    return ['signal must be an object'];
  }

  if (!isNonEmptyString(signal.id, 128)) errors.push('signal.id is required');
  if (!isNonEmptyString(signal.idempotencyKey, 200)) errors.push('signal.idempotencyKey is required');
  if (!isNonEmptyString(signal.canonicalSymbol, 20) || !SYMBOL_REGEX.test(signal.canonicalSymbol)) {
    errors.push('signal.canonicalSymbol is required and must match ^[A-Z0-9._-]{2,20}$');
  }
  if (signal.brokerSymbol !== null && !isNonEmptyString(signal.brokerSymbol, 32)) {
    errors.push('signal.brokerSymbol must be a non-empty string or null');
  }
  if (
    typeof signal.direction !== 'string' ||
    !(BRIDGE_CONSTANTS.ALLOWED_DIRECTIONS as readonly string[]).includes(signal.direction)
  ) {
    errors.push('signal.direction must be BUY or SELL');
  }
  if (!isNonEmptyString(signal.strategyName, 128)) errors.push('signal.strategyName is required');
  if (!isNonEmptyString(signal.strategyVersion, 64)) errors.push('signal.strategyVersion is required');
  if (
    typeof signal.signalTimeframe !== 'string' ||
    !(BRIDGE_CONSTANTS.ALLOWED_TIMEFRAMES as readonly string[]).includes(signal.signalTimeframe)
  ) {
    errors.push('signal.signalTimeframe must be D1 | H4 | H1 | M15 | M5 | M1');
  }
  if (!isValidIsoUtcString(signal.createdAtUtc)) errors.push('signal.createdAtUtc must be ISO UTC');
  if (!isValidIsoUtcString(signal.asOfUtc)) errors.push('signal.asOfUtc must be ISO UTC');
  if (!isValidIsoUtcString(signal.expiresAtUtc)) errors.push('signal.expiresAtUtc must be ISO UTC');
  if (
    isValidIsoUtcString(signal.createdAtUtc) &&
    isValidIsoUtcString(signal.expiresAtUtc) &&
    Date.parse(signal.expiresAtUtc) <= Date.parse(signal.createdAtUtc)
  ) {
    errors.push('signal.expiresAtUtc must be strictly after signal.createdAtUtc');
  }

  if (!isFiniteNumber(signal.entryPrice) || signal.entryPrice <= 0) {
    errors.push('signal.entryPrice must be > 0');
  }
  if (!isFiniteNumber(signal.stopLoss) || signal.stopLoss <= 0) {
    errors.push('signal.stopLoss must be > 0');
  }
  if (!isFiniteNumber(signal.tp1) || signal.tp1 <= 0) {
    errors.push('signal.tp1 must be > 0');
  }
  if (!isFiniteNumber(signal.tp2) || signal.tp2 <= 0) {
    errors.push('signal.tp2 must be > 0');
  }

  if (
    isFiniteNumber(signal.entryPrice) &&
    isFiniteNumber(signal.stopLoss) &&
    isFiniteNumber(signal.tp1) &&
    isFiniteNumber(signal.tp2)
  ) {
    if (signal.direction === 'BUY') {
      if (!(signal.stopLoss < signal.entryPrice)) {
        errors.push('BUY signal requires stopLoss < entryPrice');
      }
      if (!(signal.tp1 > signal.entryPrice && signal.tp2 >= signal.tp1)) {
        errors.push('BUY signal requires tp1 > entryPrice and tp2 >= tp1');
      }
    } else if (signal.direction === 'SELL') {
      if (!(signal.stopLoss > signal.entryPrice)) {
        errors.push('SELL signal requires stopLoss > entryPrice');
      }
      if (!(signal.tp1 < signal.entryPrice && signal.tp2 <= signal.tp1)) {
        errors.push('SELL signal requires tp1 < entryPrice and tp2 <= tp1');
      }
    }
  }

  if (
    signal.entryZoneLow !== null &&
    signal.entryZoneLow !== undefined &&
    signal.entryZoneHigh !== null &&
    signal.entryZoneHigh !== undefined
  ) {
    if (!isFiniteNumber(signal.entryZoneLow) || !isFiniteNumber(signal.entryZoneHigh)) {
      errors.push('signal.entryZoneLow/High must be numbers when provided');
    } else if (signal.entryZoneLow > signal.entryZoneHigh) {
      errors.push('signal.entryZoneLow must be <= entryZoneHigh');
    }
  }

  if (!isFiniteNumber(signal.rMultipleTp1) || signal.rMultipleTp1 <= 0) {
    errors.push('signal.rMultipleTp1 must be > 0');
  }
  if (!isFiniteNumber(signal.rMultipleTp2) || signal.rMultipleTp2 <= 0) {
    errors.push('signal.rMultipleTp2 must be > 0');
  }
  if (!isFiniteNumber(signal.proposedRiskPct) || signal.proposedRiskPct <= 0 || signal.proposedRiskPct > 2) {
    errors.push('signal.proposedRiskPct must be > 0 and <= 2.0');
  }
  if (
    !isFiniteNumber(signal.confluenceScore) ||
    signal.confluenceScore < 0 ||
    signal.confluenceScore > 100
  ) {
    errors.push('signal.confluenceScore must be between 0 and 100');
  }
  if (
    typeof signal.status !== 'string' ||
    !(BRIDGE_CONSTANTS.ALLOWED_SIGNAL_STATES as readonly string[]).includes(signal.status)
  ) {
    errors.push('signal.status must be a valid SignalState');
  }
  if (!isNonEmptyString(signal.invalidationCriteria, 500)) {
    errors.push('signal.invalidationCriteria is required');
  }
  if (!Array.isArray(signal.timeframeEvidence)) {
    errors.push('signal.timeframeEvidence must be an array');
  }
  if (!isRecord(signal.crtContext)) {
    errors.push('signal.crtContext must be an object');
  }
  if (!isRecord(signal.riskValidation)) {
    errors.push('signal.riskValidation must be an object');
  } else {
    if (
      !['APPROVED_FOR_PUBLICATION', 'REJECTED', 'CIRCUIT_BREAKER'].includes(
        String(signal.riskValidation.outcome)
      )
    ) {
      errors.push('signal.riskValidation.outcome must be APPROVED_FOR_PUBLICATION | REJECTED | CIRCUIT_BREAKER');
    }
  }

  return errors;
}

export function validateAgentEventPayload(body: unknown): ValidationResult<AgentEventPayload> {
  if (!isRecord(body)) {
    return {
      ok: false,
      code: 'INVALID_EVENT_SCHEMA',
      status: 400,
      message: 'Event body must be a JSON object.',
      details: ['root must be an object'],
    };
  }

  const errors: string[] = [];

  if (!isNonEmptyString(body.eventId, 128)) {
    errors.push('eventId is required (1-128 chars)');
  }
  if (!isNonEmptyString(body.idempotencyKey, 200)) {
    errors.push('idempotencyKey is required (1-200 chars)');
  }
  if (
    typeof body.eventType !== 'string' ||
    !(BRIDGE_CONSTANTS.ALLOWED_EVENT_TYPES as readonly string[]).includes(body.eventType)
  ) {
    errors.push(
      `eventType must be one of: ${BRIDGE_CONSTANTS.ALLOWED_EVENT_TYPES.join(', ')}`
    );
  }
  if (!isValidIsoUtcString(body.occurredAtUtc)) {
    errors.push('occurredAtUtc is required and must be an ISO 8601 UTC timestamp');
  }
  if (!isNonEmptyString(body.strategyVersion, 64)) {
    errors.push('strategyVersion is required');
  }
  if (!isNonEmptyString(body.agentId, 64) || !AGENT_ID_REGEX.test(body.agentId)) {
    errors.push('agentId is required and must match ^[a-zA-Z0-9._-]{3,64}$');
  }

  if (body.eventType === 'signal.created') {
    if (!body.signal) {
      errors.push('signal object is required when eventType is signal.created');
    } else {
      errors.push(...validateSignalRecord(body.signal));
    }
  } else if (typeof body.eventType === 'string') {
    const targetId = body.signalId || (isRecord(body.signal) ? body.signal.id : undefined);
    if (!isNonEmptyString(targetId, 128)) {
      errors.push('signalId (or signal.id) is required for signal lifecycle update events');
    }
    if (
      body.toState !== undefined &&
      (typeof body.toState !== 'string' ||
        !(BRIDGE_CONSTANTS.ALLOWED_SIGNAL_STATES as readonly string[]).includes(body.toState))
    ) {
      errors.push('toState must be a valid SignalState');
    }
    if (
      body.referencePrice !== undefined &&
      body.referencePrice !== null &&
      !isFiniteNumber(body.referencePrice)
    ) {
      errors.push('referencePrice must be a finite number or null');
    }
    if (body.eventType === 'signal.closed') {
      if (body.realizedR !== undefined && body.realizedR !== null && !isFiniteNumber(body.realizedR)) {
        errors.push('realizedR must be a finite number or null on signal.closed');
      }
    }
  }

  if (errors.length > 0) {
    const isGeometryError = errors.some(
      (e) =>
        e.includes('stopLoss') ||
        e.includes('tp1') ||
        e.includes('tp2') ||
        e.includes('entryZone') ||
        e.includes('expiresAtUtc')
    );
    return {
      ok: false,
      code: isGeometryError ? 'INVALID_SIGNAL_GEOMETRY' : 'INVALID_EVENT_SCHEMA',
      status: isGeometryError ? 422 : 400,
      message: isGeometryError
        ? 'Signal price geometry or expiry validation failed.'
        : 'Signal event payload failed schema validation.',
      details: errors,
    };
  }

  return { ok: true, value: body as unknown as AgentEventPayload };
}

export function buildBridgeOpenApiSpec(heartbeatSchema: unknown, eventSchema: unknown) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'CRT Trading Intelligence — Python Agent Bridge API',
      version: '1.0.0',
      description:
        'Authenticated outbound machine-to-machine ingestion contract for the Windows Python/Exness MT5 DEMO agent. Strictly signal-only; broker order execution is prohibited.',
    },
    servers: [{ url: '/' }],
    components: {
      securitySchemes: {
        AgentTokenHeader: {
          type: 'apiKey',
          in: 'header',
          name: 'X-Agent-Token',
          description: 'Machine-to-machine shared secret matching server AGENT_BRIDGE_TOKEN (or AGENT_BRIDGE_TOKEN_PREVIOUS during rotation).',
        },
        AgentBearerAuth: {
          type: 'http',
          scheme: 'bearer',
          description: 'Optional fallback header carrying AGENT_BRIDGE_TOKEN.',
        },
      },
      schemas: {
        HeartbeatRequest: heartbeatSchema,
        SignalEventRequest: eventSchema,
        HeartbeatAckResponse: {
          type: 'object',
          required: [
            'ackId',
            'receivedAtUtc',
            'monitoringEnabled',
            'agentReportedDemoVerified',
            'independentBrokerVerification',
            'staleThresholdSeconds',
            'recommendedHeartbeatIntervalSeconds',
          ],
          properties: {
            ackId: { type: 'string' },
            receivedAtUtc: { type: 'string', format: 'date-time' },
            monitoringEnabled: { type: 'boolean' },
            agentReportedDemoVerified: { type: 'boolean' },
            independentBrokerVerification: {
              type: 'string',
              enum: [
                'UNKNOWN',
                'SERVER_PATTERN_VERIFIED',
                'UNVERIFIED_SERVER_NAME',
                'REJECTED_NON_DEMO',
              ],
            },
            staleThresholdSeconds: { type: 'integer' },
            recommendedHeartbeatIntervalSeconds: { type: 'integer' },
            warning: { type: 'string' },
          },
        },
        AgentEventAckResponse: {
          type: 'object',
          required: [
            'accepted',
            'persisted',
            'deduplicated',
            'ackId',
            'eventId',
            'signalId',
            'currentState',
            'receivedAtUtc',
          ],
          properties: {
            accepted: { type: 'boolean' },
            persisted: { type: 'boolean' },
            deduplicated: { type: 'boolean' },
            ackId: { type: 'string' },
            eventId: { type: 'string' },
            signalId: { type: 'string' },
            currentState: { type: 'string' },
            receivedAtUtc: { type: 'string', format: 'date-time' },
          },
        },
        BridgeErrorResponse: {
          type: 'object',
          required: ['error', 'message', 'retryable'],
          properties: {
            error: { type: 'string' },
            message: { type: 'string' },
            retryable: { type: 'boolean' },
            details: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    },
    paths: {
      '/api/agent/heartbeat': {
        post: {
          summary: 'Submit agent heartbeat, MT5 DEMO verification, market snapshots, and timeframe availability',
          security: [{ AgentTokenHeader: [] }, { AgentBearerAuth: [] }],
          parameters: [
            {
              name: 'X-Agent-Timestamp',
              in: 'header',
              required: false,
              schema: { type: 'string', format: 'date-time' },
              description: 'Optional ISO 8601 UTC timestamp for header-level replay/skew check (must be within 5m of observedAtUtc).',
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/HeartbeatRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Heartbeat recorded',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/HeartbeatAckResponse' },
                },
              },
            },
            '400': { description: 'Schema validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/BridgeErrorResponse' } } } },
            '401': { description: 'Missing or invalid agent token', content: { 'application/json': { schema: { $ref: '#/components/schemas/BridgeErrorResponse' } } } },
            '422': { description: 'Timestamp outside tolerance', content: { 'application/json': { schema: { $ref: '#/components/schemas/BridgeErrorResponse' } } } },
            '429': { description: 'Rate limit exceeded (retryable)', content: { 'application/json': { schema: { $ref: '#/components/schemas/BridgeErrorResponse' } } } },
          },
        },
      },
      '/api/agent/events': {
        post: {
          summary: 'Submit idempotent CRT/ICT signal lifecycle event from local outbox',
          security: [{ AgentTokenHeader: [] }, { AgentBearerAuth: [] }],
          parameters: [
            {
              name: 'X-Agent-Timestamp',
              in: 'header',
              required: false,
              schema: { type: 'string', format: 'date-time' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SignalEventRequest' },
              },
            },
          },
          responses: {
            '201': {
              description: 'New signal event persisted before acknowledgement',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/AgentEventAckResponse' },
                },
              },
            },
            '200': {
              description: 'Idempotent duplicate event safely acknowledged without duplicate creation',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/AgentEventAckResponse' },
                },
              },
            },
            '400': { description: 'Schema validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/BridgeErrorResponse' } } } },
            '401': { description: 'Missing or invalid agent token', content: { 'application/json': { schema: { $ref: '#/components/schemas/BridgeErrorResponse' } } } },
            '422': { description: 'Illegal state transition, missing signal, geometry error, or timestamp out of tolerance', content: { 'application/json': { schema: { $ref: '#/components/schemas/BridgeErrorResponse' } } } },
            '429': { description: 'Rate limit exceeded (retryable)', content: { 'application/json': { schema: { $ref: '#/components/schemas/BridgeErrorResponse' } } } },
          },
        },
      },
    },
  };
}
