const express = require('express');
const { pullSyncData, pushAndPullSyncData } = require('../services/syncService');

function createSyncRouter(models) {
  const router = express.Router();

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
      const payload = req.body || {};
      const result = await pushAndPullSyncData(payload, models);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = { createSyncRouter };
