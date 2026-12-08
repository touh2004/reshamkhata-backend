import { Router } from 'express';
import { pullSyncData, pushAndPullSyncData, type SyncModels, type SyncPushPayload } from '../services/syncService.js';

export function createSyncRouter(models?: SyncModels): Router {
  const router = Router();

  router.get('/sync', async (req, res, next) => {
    try {
      const since = typeof req.query.since === 'string' ? req.query.since : undefined;
      const result = await pullSyncData(since, models);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post('/sync', async (req, res, next) => {
    try {
      const payload = (req.body ?? {}) as SyncPushPayload;
      const result = await pushAndPullSyncData(payload, models);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
