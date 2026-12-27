import { Router, Request, Response } from 'express';
import { db, redisMock } from '../db/store.js';
import { LostBagStatus } from '../domain/rules.js';

export function createMapRouter(): Router {
  const router = Router();

  router.get('/', async (_req: Request, res: Response) => {
    const echoes = Array.from(db.echoes.values()).sort(
      (a, b) => b.created_at_utc_ms - a.created_at_utc_ms,
    );
    const cacheHits = await redisMock.incr('map:read_count');

    res.json({
      echoes,
      lost_bags_available: Array.from(db.lostBags.values()).filter(
        (b) => b.status === LostBagStatus.AVAILABLE,
      ).length,
      storage: 'in-memory',
      read_count: cacheHits,
    });
  });

  router.get('/echoes', (_req: Request, res: Response) => {
    const echoes = Array.from(db.echoes.values()).sort(
      (a, b) => b.created_at_utc_ms - a.created_at_utc_ms,
    );
    res.json({ echoes, count: echoes.length });
  });

  router.post('/echoes', (_req: Request, res: Response) => {
    res.status(501).json({
      error: 'Not yet migrated',
      reason: 'Echo creation trigger is marked as a pending product decision in README.md',
    });
  });

  return router;
}
