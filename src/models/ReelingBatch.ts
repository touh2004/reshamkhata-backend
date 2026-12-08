import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const reelingBatchSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    date: { type: String, required: true, index: true },
    cocoon_buy_ids: { type: [String], required: true, default: [] },
    total_cocoon_kg: { type: Number, required: true, min: 0 },
    total_cocoon_cost: { type: Number, required: true, min: 0 },
    silk_kg: { type: Number, required: true, min: 0 },
    remaining_silk_kg: { type: Number, required: true, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['ready', 'partial', 'sold'],
      required: true,
      default: 'ready',
    },
    reeling_rate_per_kg: { type: Number, required: true, min: 0 },
    adjustment_amount: { type: Number, required: true, default: 0 },
    renditta: { type: Number, required: true, min: 0 },
    base_cost_per_kg: { type: Number, required: true, min: 0 },
    all_in_cost_per_kg: { type: Number, required: true, min: 0 },
    total_batch_cost: { type: Number, required: true, min: 0 },
    notes: { type: String, default: '' },
    is_deleted: { type: Boolean, required: true, default: false },
    updated_at: { type: String, required: true, index: true },
  },
  {
    versionKey: false,
    collection: 'reeling_batches',
  }
);

export type ReelingBatchDocument = InferSchemaType<typeof reelingBatchSchema>;

export const ReelingBatchModel =
  mongoose.models.ReelingBatch || mongoose.model('ReelingBatch', reelingBatchSchema);
