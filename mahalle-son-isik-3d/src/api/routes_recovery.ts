import { Router, Request, Response } from 'express';
import {
  db,
  getPlayerBagCapacity,
  getPlayerBagCount,
} from '../db/store.js';
import { Clock } from '../domain/clock.js';
import {
  computePayloadHash,
  LostBagStatus,
  parseNonEmptyString,
} from '../domain/rules.js';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function createRecoveryRouter(clock: Clock): Router {
  const router = Router();

  router.get('/lost-bags', (_req: Request, res: Response) => {
    const lostBags = Array.from(db.lostBags.values()).sort(
      (a, b) => b.created_at_utc_ms - a.created_at_utc_ms,
    );
    res.json({ lost_bags: lostBags, count: lostBags.length });
  });

  router.post('/lost-bags/:bagId/recover', (req: Request, res: Response) => {
    const body = isPlainObject(req.body) ? req.body : {};
    const playerId = parseNonEmptyString(body.player_id);
    const recoveryRequestId = parseNonEmptyString(body.recovery_request_id);
    const bagId = req.params.bagId;

    if (!playerId || !recoveryRequestId) {
      res.status(400).json({
        error: 'player_id and recovery_request_id are required non-empty strings',
      });
      return;
    }

    const payloadHash = computePayloadHash({
      bag_id: bagId,
      player_id: playerId,
      recovery_request_id: recoveryRequestId,
    });

    const existingRequest = db.recoveryRequests.get(recoveryRequestId);
    if (existingRequest) {
      if (existingRequest.payload_hash === payloadHash) {
        res.status(200).json({
          idempotent_replay: true,
          ...existingRequest.response,
        });
        return;
      }
      res.status(409).json({
        error: 'Idempotency conflict: recovery_request_id already used with different payload',
      });
      return;
    }

    const bag = db.lostBags.get(bagId);
    if (!bag) {
      res.status(404).json({ error: 'LostBag not found' });
      return;
    }

    if (bag.status === LostBagStatus.RECOVERED) {
      res.status(409).json({
        error: 'ALREADY_RECOVERED',
        message: 'LostBag has already been recovered',
      });
      return;
    }

    const currentCount = getPlayerBagCount(playerId);
    const capacity = getPlayerBagCapacity(playerId);
    if (currentCount + bag.item_count > capacity) {
      res.status(409).json({
        error: 'CAPACITY_EXCEEDED',
        message: 'Player capacity check failed; neither player nor LostBag state was mutated',
        current_count: currentCount,
        item_count: bag.item_count,
        capacity,
      });
      return;
    }

    const nowUtcMs = clock.nowUtcMs();
    const updatedBag = {
      ...bag,
      status: LostBagStatus.RECOVERED,
      recovered_by: playerId,
      recovered_at_utc_ms: nowUtcMs,
    };

    const nextCount = currentCount + bag.item_count;
    db.lostBags.set(bagId, updatedBag);
    db.playerBagCounts.set(playerId, nextCount);

    const responsePayload = {
      lost_bag: updatedBag,
      player_bag_count: nextCount,
      player_bag_capacity: capacity,
    };

    db.recoveryRequests.set(recoveryRequestId, {
      recovery_request_id: recoveryRequestId,
      bag_id: bagId,
      player_id: playerId,
      payload_hash: payloadHash,
      response: responsePayload,
      recorded_at_utc_ms: nowUtcMs,
    });

    res.status(200).json({
      idempotent_replay: false,
      ...responsePayload,
    });
  });

  return router;
}
