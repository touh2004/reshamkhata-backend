import type { Model } from 'mongoose';
import { CocoonBuyModel } from '../models/CocoonBuy.js';
import { ReelingBatchModel } from '../models/ReelingBatch.js';
import { SilkSaleModel } from '../models/SilkSale.js';

export interface BatchAllocationInput {
  batch_id: string;
  silk_kg_sold: number;
  cost_per_kg: number;
}

export interface CocoonBuyInput {
  id: string;
  date: string;
  market_name: string;
  cocoon_kg: number;
  rate_per_kg: number;
  extra_charges?: number;
  total_amount: number;
  status: 'pending' | 'reeled';
  notes?: string;
  is_deleted?: boolean | number;
  updated_at: string;
}

export interface ReelingBatchInput {
  id: string;
  date: string;
  cocoon_buy_ids: string[] | string;
  total_cocoon_kg: number;
  total_cocoon_cost: number;
  silk_kg: number;
  remaining_silk_kg?: number;
  status?: 'ready' | 'partial' | 'sold';
  reeling_rate_per_kg: number;
  adjustment_amount?: number;
  renditta: number;
  base_cost_per_kg: number;
  all_in_cost_per_kg: number;
  total_batch_cost: number;
  notes?: string;
  is_deleted?: boolean | number;
  updated_at: string;
}

export interface SilkSaleInput {
  id: string;
  date: string;
  buyer_name: string;
  silk_kg: number;
  selling_rate_per_kg: number;
  silk_revenue: number;
  byproduct_income?: number;
  total_revenue: number;
  batch_allocations?: BatchAllocationInput[] | string;
  total_cost?: number;
  weighted_avg_cost_per_kg?: number;
  profit_loss?: number;
  payment_status: 'paid' | 'credit';
  notes?: string;
  is_deleted?: boolean | number;
  updated_at: string;
}

export interface SyncPushPayload {
  lastSyncedAt?: string;
  cocoon_buys?: CocoonBuyInput[];
  reeling_batches?: ReelingBatchInput[];
  silk_sales?: SilkSaleInput[];
}

export interface SyncModels {
  CocoonBuy: Model<any>;
  ReelingBatch: Model<any>;
  SilkSale: Model<any>;
}

const defaultModels: SyncModels = {
  CocoonBuy: CocoonBuyModel,
  ReelingBatch: ReelingBatchModel,
  SilkSale: SilkSaleModel,
};

function parseStringArray(value: string[] | string | undefined): string[] {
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

function parseAllocations(value: BatchAllocationInput[] | string | undefined): BatchAllocationInput[] {
  let rawList: any[] = [];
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

function toBool(val: boolean | number | undefined): boolean {
  return val === true || val === 1;
}

function sanitizeCocoonBuy(raw: CocoonBuyInput) {
  return {
    id: String(raw.id),
    date: String(raw.date),
    market_name: String(raw.market_name ?? '').trim() || 'Local Market',
    cocoon_kg: Number(raw.cocoon_kg) || 0,
    rate_per_kg: Number(raw.rate_per_kg) || 0,
    extra_charges: Number(raw.extra_charges) || 0,
    total_amount: Number(raw.total_amount) || 0,
    status: raw.status === 'reeled' ? ('reeled' as const) : ('pending' as const),
    notes: String(raw.notes ?? ''),
    is_deleted: toBool(raw.is_deleted),
    updated_at: String(raw.updated_at),
  };
}

function sanitizeReelingBatch(raw: ReelingBatchInput) {
  const silkKg = Number(raw.silk_kg) || 0;
  const remainingKg =
    raw.remaining_silk_kg !== undefined && raw.remaining_silk_kg !== null
      ? Math.max(0, Number(raw.remaining_silk_kg) || 0)
      : silkKg;

  let status: 'ready' | 'partial' | 'sold' = 'ready';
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
    notes: String(raw.notes ?? ''),
    is_deleted: toBool(raw.is_deleted),
    updated_at: String(raw.updated_at),
  };
}

function sanitizeSilkSale(raw: SilkSaleInput) {
  return {
    id: String(raw.id),
    date: String(raw.date),
    buyer_name: String(raw.buyer_name ?? '').trim() || 'Walk-in Buyer',
    silk_kg: Number(raw.silk_kg) || 0,
    selling_rate_per_kg: Number(raw.selling_rate_per_kg) || 0,
    silk_revenue: Number(raw.silk_revenue) || 0,
    byproduct_income: Number(raw.byproduct_income) || 0,
    total_revenue: Number(raw.total_revenue) || 0,
    batch_allocations: parseAllocations(raw.batch_allocations),
    total_cost: Number(raw.total_cost) || 0,
    weighted_avg_cost_per_kg: Number(raw.weighted_avg_cost_per_kg) || 0,
    profit_loss: Number(raw.profit_loss) || 0,
    payment_status: raw.payment_status === 'credit' ? ('credit' as const) : ('paid' as const),
    notes: String(raw.notes ?? ''),
    is_deleted: toBool(raw.is_deleted),
    updated_at: String(raw.updated_at),
  };
}

async function upsertLwwCollection<
  TInput extends { id: string; updated_at: string },
  TClean extends { id: string; updated_at: string },
>(
  model: Model<any>,
  records: TInput[],
  sanitizer: (item: TInput) => TClean
): Promise<string[]> {
  const acceptedIds: string[] = [];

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
      .lean<{ updated_at?: string } | null>();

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

export async function pullSyncData(since?: string, models: SyncModels = defaultModels) {
  const query = since && since.trim() && since !== '0' ? { updated_at: { $gt: since.trim() } } : {};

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

export async function pushAndPullSyncData(
  payload: SyncPushPayload,
  models: SyncModels = defaultModels
) {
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
