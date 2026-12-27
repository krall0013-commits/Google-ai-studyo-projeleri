import express, { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMapRouter } from './src/api/routes_map.js';
import { createRecoveryRouter } from './src/api/routes_recovery.js';
import { createRunsRouter } from './src/api/routes_runs.js';
import { SystemClock } from './src/domain/clock.js';
import { expireOverdueRuns } from './src/worker/expire_runs.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '0.0.0.0';
const EXPIRE_INTERVAL_MS = 60 * 1000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const clock = new SystemClock();
  const app = express();

  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'mahalle-son-isik',
      runtime: 'node',
      storage: 'in-memory',
      platform: 'android-web',
    });
  });

  app.use('/api/runs', createRunsRouter(clock));
  app.use('/api/recovery', createRecoveryRouter(clock));
  app.use('/api/map', createMapRouter());

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  app.use(
    (err: Error & { type?: string }, _req: Request, res: Response, _next: NextFunction) => {
      if (err.type === 'entity.parse.failed') {
        res.status(400).json({ error: 'Invalid JSON request body' });
        return;
      }
      console.error('[server] Unhandled error:', err.message);
      res.status(500).json({ error: 'Internal server error' });
    },
  );

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const clientDist = resolve(__dirname, 'client');
    if (existsSync(clientDist)) {
      app.use(express.static(clientDist));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(join(clientDist, 'index.html'));
      });
    } else {
      app.get('*', (_req: Request, res: Response) => {
        res.status(503).send('Client build not found. Run npm run build.');
      });
    }
  }

  const expireTimer = setInterval(() => {
    expireOverdueRuns(clock);
  }, EXPIRE_INTERVAL_MS);
  expireTimer.unref();

  app.listen(PORT, HOST, () => {
    console.log(`Mahalle: Son Işık listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
