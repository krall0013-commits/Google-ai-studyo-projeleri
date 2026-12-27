import { randomUUID } from 'node:crypto';
import { Router, Request, Response } from 'express';
import {
  checkpointKey,
  db,
  eventKey,
  listRunCheckpoints,
  listRunEvents,
  RunRecord,
} from '../db/store.js';
import { Clock } from '../domain/clock.js';
import {
  computePayloadHash,
  DEFAULT_RUN_TTL_MS,
  isTerminalRunStatus,
  MAX_CHECKPOINTS_PER_RUN,
  MAX_EVENTS_PER_RUN,
  parseNonEmptyString,
  parseNonNegativeInt,
  RunStatus,
  validateRunVerificationInvariant,
} from '../domain/rules.js';
import { verifyRunFinish } from '../domain/verifier.js';
import { expireOverdueRuns } from '../worker/expire_runs.js';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function createRunsRouter(clock: Clock): Router {
  const router = Router();

  router.get('/', (_req: Request, res: Response) => {
    const runs = Array.from(db.runs.values()).sort(
      (a, b) => b.started_at_utc_ms - a.started_at_utc_ms,
    );
    res.json({ runs, count: runs.length });
  });

  router.post('/expire', (_req: Request, res: Response) => {
    const summary = expireOverdueRuns(clock);
    res.json(summary);
  });

  router.post('/', (req: Request, res: Response) => {
    const body = isPlainObject(req.body) ? req.body : {};
    const playerId = parseNonEmptyString(body.player_id);
    const districtId = parseNonEmptyString(body.district_id);

    if (!playerId || !districtId) {
      res.status(400).json({
        error: 'player_id and district_id are required non-empty strings',
      });
      return;
    }

    const rawTtl = body.ttl_ms;
    const ttlMs =
      rawTtl === undefined ? DEFAULT_RUN_TTL_MS : parseNonNegativeInt(rawTtl);
    if (ttlMs === null || ttlMs === 0) {
      res.status(400).json({ error: 'ttl_ms must be a positive integer' });
      return;
    }

    const nowUtcMs = clock.nowUtcMs();
    const run: RunRecord = {
      run_id: randomUUID(),
      player_id: playerId,
      district_id: districtId,
      status: RunStatus.ACTIVE,
      verification_status: null,
      started_at_utc_ms: nowUtcMs,
      expires_at_utc_ms: nowUtcMs + Math.min(ttlMs, 60 * 60 * 1000),
      finished_at_utc_ms: null,
      verification_flags: [],
    };

    const invariantError = validateRunVerificationInvariant(
      run.status,
      run.verification_status,
    );
    if (invariantError) {
      res.status(500).json({ error: invariantError });
      return;
    }

    db.runs.set(run.run_id, run);
    res.status(201).json({ run });
  });

  router.get('/:runId', (req: Request, res: Response) => {
    const run = db.runs.get(req.params.runId);
    if (!run) {
      res.status(404).json({ error: 'Run not found' });
      return;
    }

    res.json({
      run,
      checkpoints: listRunCheckpoints(run.run_id),
      events: listRunEvents(run.run_id),
    });
  });

  router.post('/:runId/checkpoints', (req: Request, res: Response) => {
    const run = db.runs.get(req.params.runId);
    if (!run) {
      res.status(404).json({ error: 'Run not found' });
      return;
    }

    const body = isPlainObject(req.body) ? req.body : {};
    const seq = parseNonNegativeInt(body.seq);
    if (seq === null) {
      res.status(400).json({ error: 'seq must be a non-negative integer' });
      return;
    }

    const payload = isPlainObject(body.payload) ? body.payload : {};
    const payloadHash = computePayloadHash({ seq, payload });
    const key = checkpointKey(run.run_id, seq);
    const existing = db.checkpoints.get(key);

    if (existing) {
      if (existing.payload_hash === payloadHash) {
        res.status(200).json({ idempotent_replay: true, checkpoint: existing });
        return;
      }
      res.status(409).json({
        error: 'Idempotency conflict: (run_id, seq) already exists with different payload',
      });
      return;
    }

    if (isTerminalRunStatus(run.status)) {
      res.status(409).json({
        error: `Late mutation rejected: run is in terminal status ${run.status}`,
      });
      return;
    }

    const currentCheckpoints = listRunCheckpoints(run.run_id);
    if (currentCheckpoints.length >= MAX_CHECKPOINTS_PER_RUN) {
      res.status(422).json({ error: 'Checkpoint limit reached for run' });
      return;
    }

    const checkpoint = {
      run_id: run.run_id,
      seq,
      payload_hash: payloadHash,
      payload,
      recorded_at_utc_ms: clock.nowUtcMs(),
    };
    db.checkpoints.set(key, checkpoint);
    res.status(201).json({ idempotent_replay: false, checkpoint });
  });

  router.post('/:runId/events', (req: Request, res: Response) => {
    const run = db.runs.get(req.params.runId);
    if (!run) {
      res.status(404).json({ error: 'Run not found' });
      return;
    }

    const body = isPlainObject(req.body) ? req.body : {};
    const eventId = parseNonEmptyString(body.event_id);
    const eventType = parseNonEmptyString(body.event_type);
    if (!eventId || !eventType) {
      res.status(400).json({
        error: 'event_id and event_type are required non-empty strings',
      });
      return;
    }

    const payload = isPlainObject(body.payload) ? body.payload : {};
    const payloadHash = computePayloadHash({ event_id: eventId, event_type: eventType, payload });
    const key = eventKey(run.run_id, eventId);
    const existing = db.events.get(key);

    if (existing) {
      if (existing.payload_hash === payloadHash) {
        res.status(200).json({ idempotent_replay: true, event: existing });
        return;
      }
      res.status(409).json({
        error: 'Idempotency conflict: (run_id, event_id) already exists with different payload',
      });
      return;
    }

    if (isTerminalRunStatus(run.status)) {
      res.status(409).json({
        error: `Late mutation rejected: run is in terminal status ${run.status}`,
      });
      return;
    }

    const currentEvents = listRunEvents(run.run_id);
    if (currentEvents.length >= MAX_EVENTS_PER_RUN) {
      res.status(422).json({ error: 'Event limit reached for run' });
      return;
    }

    const event = {
      run_id: run.run_id,
      event_id: eventId,
      event_type: eventType,
      payload_hash: payloadHash,
      payload,
      recorded_at_utc_ms: clock.nowUtcMs(),
    };
    db.events.set(key, event);
    res.status(201).json({ idempotent_replay: false, event });
  });

  router.post('/:runId/finish', (req: Request, res: Response) => {
    const run = db.runs.get(req.params.runId);
    if (!run) {
      res.status(404).json({ error: 'Run not found' });
      return;
    }

    const body = isPlainObject(req.body) ? req.body : {};
    const finishRequestId = parseNonEmptyString(body.finish_request_id);
    const outcome = body.outcome;

    if (!finishRequestId) {
      res.status(400).json({ error: 'finish_request_id is required' });
      return;
    }

    if (outcome !== RunStatus.EXTRACTED && outcome !== RunStatus.COLLAPSED) {
      res.status(400).json({
        error: 'outcome must be EXTRACTED or COLLAPSED',
      });
      return;
    }

    const payloadHash = computePayloadHash({
      run_id: run.run_id,
      finish_request_id: finishRequestId,
      outcome,
    });

    const existingRequest = db.finishRequests.get(finishRequestId);
    if (existingRequest) {
      if (
        existingRequest.run_id === run.run_id &&
        existingRequest.payload_hash === payloadHash
      ) {
        res.status(200).json({
          idempotent_replay: true,
          ...existingRequest.response,
        });
        return;
      }
      res.status(409).json({
        error: 'Idempotency conflict: finish_request_id already used with different payload',
      });
      return;
    }

    if (isTerminalRunStatus(run.status)) {
      res.status(409).json({
        error: `Late mutation rejected: run is already in terminal status ${run.status}`,
      });
      return;
    }

    const serverNowUtcMs = clock.nowUtcMs();
    const checkpoints = listRunCheckpoints(run.run_id);
    const events = listRunEvents(run.run_id);

    const verification = verifyRunFinish({
      startedAtUtcMs: run.started_at_utc_ms,
      expiresAtUtcMs: run.expires_at_utc_ms,
      serverNowUtcMs,
      requestedOutcome: outcome,
      checkpointSeqs: checkpoints.map((c) => c.seq),
      eventCount: events.length,
    });

    const invariantError = validateRunVerificationInvariant(
      verification.finalStatus,
      verification.verificationStatus,
    );
    if (invariantError) {
      res.status(500).json({ error: invariantError });
      return;
    }

    const finishedRun: RunRecord = {
      ...run,
      status: verification.finalStatus,
      verification_status: verification.verificationStatus,
      finished_at_utc_ms: serverNowUtcMs,
      verification_flags: [...run.verification_flags, ...verification.flags],
    };

    const responsePayload = {
      run: finishedRun,
      flags: verification.flags,
    };

    db.runs.set(finishedRun.run_id, finishedRun);
    db.finishRequests.set(finishRequestId, {
      finish_request_id: finishRequestId,
      run_id: finishedRun.run_id,
      payload_hash: payloadHash,
      response: responsePayload,
      recorded_at_utc_ms: serverNowUtcMs,
    });

    res.status(200).json({
      idempotent_replay: false,
      ...responsePayload,
    });
  });

  return router;
}
