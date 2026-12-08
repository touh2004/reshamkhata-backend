import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const batchAllocationSchema = new Schema(
  {
    batch_id: { type: String, required: true },
    silk_kg_sold: { type: Number, required: true, min: 0 },
    cost_per_kg: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const silkSaleSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    date: { type: String, required: true, index: true },
    buyer_name: { type: String, required: true },
    silk_kg: { type: Number, required: true, min: 0 },
    selling_rate_per_kg: { type: Number, required: true, min: 0 },
    silk_revenue: { type: Number, required: true, min: 0 },
    byproduct_income: { type: Number, required: true, default: 0, min: 0 },
    total_revenue: { type: Number, required: true, min: 0 },
    batch_allocations: { type: [batchAllocationSchema], required: true, default: [] },
    total_cost: { type: Number, required: true, default: 0, min: 0 },
    weighted_avg_cost_per_kg: { type: Number, required: true, default: 0, min: 0 },
    profit_loss: { type: Number, required: true, default: 0 },
    payment_status: { type: String, enum: ['paid', 'credit'], required: true, default: 'paid' },
    notes: { type: String, default: '' },
    is_deleted: { type: Boolean, required: true, default: false },
    updated_at: { type: String, required: true, index: true },
  },
  {
    versionKey: false,
    collection: 'silk_sales',
  }
);

export type SilkSaleDocument = InferSchemaType<typeof silkSaleSchema>;

export const SilkSaleModel =
  mongoose.models.SilkSale || mongoose.model('SilkSale', silkSaleSchema);
