const { CocoonBuyModel } = require('../models/CocoonBuy');
const { ReelingBatchModel } = require('../models/ReelingBatch');
const { SilkSaleModel } = require('../models/SilkSale');

const defaultModels = {
  CocoonBuy: CocoonBuyModel,
  ReelingBatch: ReelingBatchModel,
  SilkSale: SilkSaleModel,
};

function parseStringArray(value) {
  if (Array.isArray(value)) {
    return value.map(String);
  }
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseAllocations(value) {
  let rawList = [];
  if (Array.isArray(value)) {
    rawList = value;
  } else if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        rawList = parsed;
      }
    } catch {
      rawList = [];
    }
  }
  return rawList
    .filter((x) => x && typeof x.batch_id === 'string')
    .map((x) => ({
      batch_id: String(x.batch_id),
      silk_kg_sold: Number(x.silk_kg_sold) || 0,
      cost_per_kg: Number(x.cost_per_kg) || 0,
    }));
}

function toBool(val) {
  return val === true || val === 1;
}

function sanitizeCocoonBuy(raw) {
  return {
    id: String(raw.id),
    date: String(raw.date),
    market_name: String(raw.market_name || '').trim() || 'Local Market',
    cocoon_kg: Number(raw.cocoon_kg) || 0,
    rate_per_kg: Number(raw.rate_per_kg) || 0,
    extra_charges: Number(raw.extra_charges) || 0,
    total_amount: Number(raw.total_amount) || 0,
    status: raw.status === 'reeled' ? 'reeled' : 'pending',
    notes: String(raw.notes || ''),
    is_deleted: toBool(raw.is_deleted),
    updated_at: String(raw.updated_at),
  };
}

function sanitizeReelingBatch(raw) {
  const silkKg = Number(raw.silk_kg) || 0;
  const remainingKg =
    raw.remaining_silk_kg !== undefined && raw.remaining_silk_kg !== null
      ? Math.max(0, Number(raw.remaining_silk_kg) || 0)
      : silkKg;

  let status = 'ready';
  if (raw.status === 'sold' || remainingKg <= 0.001) {
    status = 'sold';
  } else if (raw.status === 'partial' || remainingKg < silkKg - 0.001) {
    status = 'partial';
  }

  return {
    id: String(raw.id),
    date: String(raw.date),
    cocoon_buy_ids: parseStringArray(raw.cocoon_buy_ids),
    total_cocoon_kg: Number(raw.total_cocoon_kg) || 0,
    total_cocoon_cost: Number(raw.total_cocoon_cost) || 0,
    silk_kg: silkKg,
    remaining_silk_kg: remainingKg,
    status,
    reeling_rate_per_kg: Number(raw.reeling_rate_per_kg) || 0,
    adjustment_amount: Number(raw.adjustment_amount) || 0,
    renditta: Number(raw.renditta) || 0,
    base_cost_per_kg: Number(raw.base_cost_per_kg) || 0,
    all_in_cost_per_kg: Number(raw.all_in_cost_per_kg) || 0,
    total_batch_cost: Number(raw.total_batch_cost) || 0,
    notes: String(raw.notes || ''),
    is_deleted: toBool(raw.is_deleted),
    updated_at: String(raw.updated_at),
  };
}

function sanitizeSilkSale(raw) {
  return {
    id: String(raw.id),
    date: String(raw.date),
    buyer_name: String(raw.buyer_name || '').trim() || 'Walk-in Buyer',
    silk_kg: Number(raw.silk_kg) || 0,
    selling_rate_per_kg: Number(raw.selling_rate_per_kg) || 0,
    silk_revenue: Number(raw.silk_revenue) || 0,
    byproduct_income: Number(raw.byproduct_income) || 0,
    total_revenue: Number(raw.total_revenue) || 0,
    batch_allocations: parseAllocations(raw.batch_allocations),
    total_cost: Number(raw.total_cost) || 0,
    weighted_avg_cost_per_kg: Number(raw.weighted_avg_cost_per_kg) || 0,
    profit_loss: Number(raw.profit_loss) || 0,
    payment_status: raw.payment_status === 'credit' ? 'credit' : 'paid',
    notes: String(raw.notes || ''),
    is_deleted: toBool(raw.is_deleted),
    updated_at: String(raw.updated_at),
  };
}

async function upsertLwwCollection(model, records, sanitizer) {
  const acceptedIds = [];

  for (const raw of records) {
    if (
      !raw ||
      typeof raw.id !== 'string' ||
      !raw.id.trim() ||
      typeof raw.updated_at !== 'string' ||
      !raw.updated_at.trim()
    ) {
      continue;
    }

    const clean = sanitizer(raw);
    const existing = await model
      .findOne({ id: clean.id })
      .select({ updated_at: 1 })
      .lean();

    if (!existing) {
      await model.create(clean);
      acceptedIds.push(clean.id);
      continue;
    }

    if (!existing.updated_at || clean.updated_at >= existing.updated_at) {
      await model.updateOne({ id: clean.id }, { $set: clean });
      acceptedIds.push(clean.id);
    } else {
      acceptedIds.push(clean.id);
    }
  }

  return acceptedIds;
}

async function pullSyncData(since, models = defaultModels) {
  const query =
    since && String(since).trim() && since !== '0'
      ? { updated_at: { $gt: String(since).trim() } }
      : {};

  const [cocoon_buys, reeling_batches, silk_sales] = await Promise.all([
    models.CocoonBuy.find(query).select({ _id: 0 }).sort({ date: -1, updated_at: -1 }).lean(),
    models.ReelingBatch.find(query).select({ _id: 0 }).sort({ date: -1, updated_at: -1 }).lean(),
    models.SilkSale.find(query).select({ _id: 0 }).sort({ date: -1, updated_at: -1 }).lean(),
  ]);

  return {
    serverTime: new Date().toISOString(),
    cocoon_buys,
    reeling_batches,
    silk_sales,
  };
}

async function pushAndPullSyncData(payload, models = defaultModels) {
  const cocoonBuys = Array.isArray(payload.cocoon_buys) ? payload.cocoon_buys : [];
  const reelingBatches = Array.isArray(payload.reeling_batches) ? payload.reeling_batches : [];
  const silkSales = Array.isArray(payload.silk_sales) ? payload.silk_sales : [];

  const [syncedCocoonBuyIds, syncedReelingBatchIds, syncedSilkSaleIds] = await Promise.all([
    upsertLwwCollection(models.CocoonBuy, cocoonBuys, sanitizeCocoonBuy),
    upsertLwwCollection(models.ReelingBatch, reelingBatches, sanitizeReelingBatch),
    upsertLwwCollection(models.SilkSale, silkSales, sanitizeSilkSale),
  ]);

  const pulled = await pullSyncData(payload.lastSyncedAt, models);

  return {
    serverTime: pulled.serverTime,
    syncedIds: {
      cocoon_buys: syncedCocoonBuyIds,
      reeling_batches: syncedReelingBatchIds,
      silk_sales: syncedSilkSaleIds,
    },
    updates: {
      cocoon_buys: pulled.cocoon_buys,
      reeling_batches: pulled.reeling_batches,
      silk_sales: pulled.silk_sales,
    },
  };
}

module.exports = {
  pullSyncData,
  pushAndPullSyncData,
};
