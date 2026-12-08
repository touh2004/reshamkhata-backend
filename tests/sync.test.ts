import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { normalizeVercelRequestUrl } from '../src/vercelHandler.js';
import type { SyncModels } from '../src/services/syncService.js';

function createMemoryModel<T extends { id: string; updated_at: string; date?: string }>() {
  const store = new Map<string, T>();

  return {
    store,
    findOne(filter: { id: string }) {
      const record = store.get(filter.id) ?? null;
      return {
        select() {
          return this;
        },
        async lean() {
          return record ? { ...record } : null;
        },
      };
    },
    async create(doc: T) {
      store.set(doc.id, { ...doc });
      return doc;
    },
    async updateOne(filter: { id: string }, update: { $set: T }) {
      store.set(filter.id, { ...update.$set });
      return { matchedCount: 1, modifiedCount: 1 };
    },
    find(query: { updated_at?: { $gt?: string } }) {
      const since = query?.updated_at?.$gt;
      let items = Array.from(store.values()).map((x) => ({ ...x }));
      if (since) {
        items = items.filter((item) => item.updated_at > since);
      }
      return {
        select() {
          return this;
        },
        sort() {
          return this;
        },
        async lean() {
          return items;
        },
      };
    },
  };
}

function createFakeModels(): SyncModels {
  return {
    CocoonBuy: createMemoryModel() as any,
    ReelingBatch: createMemoryModel() as any,
    SilkSale: createMemoryModel() as any,
  };
}

async function withServer(models: SyncModels, fn: (baseUrl: string) => Promise<void>) {
  const app = createApp({ familyPin: '4321', models });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
}

test('root and health endpoints are accessible without PIN and sync endpoints enforce x-family-pin', async () => {
  const models = createFakeModels();
  await withServer(models, async (baseUrl) => {
    const root = await fetch(`${baseUrl}/`);
    assert.equal(root.status, 200);
    const rootJson = (await root.json()) as { ok: boolean; service: string };
    assert.equal(rootJson.ok, true);
    assert.equal(rootJson.service, 'reshamkhata-api');

    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);
    const healthJson = (await health.json()) as { ok: boolean };
    assert.equal(healthJson.ok, true);

    const noPin = await fetch(`${baseUrl}/api/sync`);
    assert.equal(noPin.status, 401);

    const badPin = await fetch(`${baseUrl}/api/sync`, {
      headers: { 'x-family-pin': '9999' },
    });
    assert.equal(badPin.status, 401);

    const okSync = await fetch(`${baseUrl}/api/sync`, {
      headers: { 'x-family-pin': '4321' },
    });
    assert.equal(okSync.status, 200);
  });
});

test('POST /api/sync upserts records with Last-Write-Wins and GET /api/sync filters by since', async () => {
  const models = createFakeModels();
  await withServer(models, async (baseUrl) => {
    const push1 = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-family-pin': '4321',
      },
      body: JSON.stringify({
        cocoon_buys: [
          {
            id: 'buy-1',
            date: '2026-12-01',
            market_name: 'Ramanagara',
            cocoon_kg: 120.5,
            rate_per_kg: 520,
            extra_charges: 450,
            total_amount: 63110,
            status: 'pending',
            notes: 'Lot A',
            updated_at: '2026-12-01T10:00:00.000Z',
          },
        ],
        reeling_batches: [
          {
            id: 'batch-1',
            date: '2026-12-02',
            cocoon_buy_ids: JSON.stringify(['buy-1']),
            total_cocoon_kg: 120.5,
            total_cocoon_cost: 63110,
            silk_kg: 16.25,
            remaining_silk_kg: 6.25,
            status: 'partial',
            reeling_rate_per_kg: 350,
            adjustment_amount: 0,
            renditta: 7.42,
            base_cost_per_kg: 3883.69,
            all_in_cost_per_kg: 4233.69,
            total_batch_cost: 68797.5,
            notes: 'Good yield',
            is_deleted: 0,
            updated_at: '2026-12-02T12:00:00.000Z',
          },
        ],
        silk_sales: [
          {
            id: 'sale-1',
            date: '2026-12-03',
            buyer_name: 'Kanchipuram Traders',
            silk_kg: 10.0,
            selling_rate_per_kg: 4950,
            silk_revenue: 49500,
            byproduct_income: 1200,
            total_revenue: 50700,
            batch_allocations: JSON.stringify([
              { batch_id: 'batch-1', silk_kg_sold: 10.0, cost_per_kg: 4233.69 },
            ]),
            total_cost: 42336.9,
            weighted_avg_cost_per_kg: 4233.69,
            profit_loss: 8363.1,
            payment_status: 'credit',
            notes: '7 days credit',
            is_deleted: 0,
            updated_at: '2026-12-03T09:00:00.000Z',
          },
        ],
      }),
    });

    assert.equal(push1.status, 200);
    const push1Json = (await push1.json()) as any;
    assert.deepEqual(push1Json.syncedIds.cocoon_buys, ['buy-1']);
    assert.deepEqual(push1Json.syncedIds.reeling_batches, ['batch-1']);
    assert.deepEqual(push1Json.syncedIds.silk_sales, ['sale-1']);
    assert.deepEqual(push1Json.updates.reeling_batches[0].cocoon_buy_ids, ['buy-1']);
    assert.equal(push1Json.updates.reeling_batches[0].remaining_silk_kg, 6.25);
    assert.equal(push1Json.updates.reeling_batches[0].status, 'partial');
    assert.equal(push1Json.updates.silk_sales[0].batch_allocations.length, 1);
    assert.equal(push1Json.updates.silk_sales[0].is_deleted, false);

    // Stale update should NOT overwrite newer record
    const pushStale = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-family-pin': '4321',
      },
      body: JSON.stringify({
        cocoon_buys: [
          {
            id: 'buy-1',
            date: '2026-12-01',
            market_name: 'Old Name Should Not Overwrite',
            cocoon_kg: 100,
            rate_per_kg: 500,
            extra_charges: 0,
            total_amount: 50000,
            status: 'pending',
            updated_at: '2026-11-30T10:00:00.000Z',
          },
        ],
      }),
    });
    assert.equal(pushStale.status, 200);

    const pullSince = await fetch(`${baseUrl}/api/sync?since=2026-12-02T00:00:00.000Z`, {
      headers: { 'x-family-pin': '4321' },
    });
    assert.equal(pullSince.status, 200);
    const pullSinceJson = (await pullSince.json()) as any;
    assert.equal(pullSinceJson.cocoon_buys.length, 0);
    assert.equal(pullSinceJson.reeling_batches.length, 1);
    assert.equal(pullSinceJson.silk_sales.length, 1);

    const pullAll = await fetch(`${baseUrl}/api/sync`, {
      headers: { 'x-family-pin': '4321' },
    });
    const pullAllJson = (await pullAll.json()) as any;
    assert.equal(pullAllJson.cocoon_buys[0].market_name, 'Ramanagara');
  });
});

test('normalizeVercelRequestUrl restores rewritten paths and query strings', () => {
  assert.equal(normalizeVercelRequestUrl('/api/index?__vercel_path='), '/');
  assert.equal(normalizeVercelRequestUrl('/api/index?__vercel_path=api/health'), '/api/health');
  assert.equal(
    normalizeVercelRequestUrl('/api/index?__vercel_path=api/sync&since=2026-12-01T00:00:00Z'),
    '/api/sync?since=2026-12-01T00%3A00%3A00Z'
  );
  assert.equal(normalizeVercelRequestUrl('/api/health'), '/api/health');
});
