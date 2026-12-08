import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const cocoonBuySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    date: { type: String, required: true, index: true },
    market_name: { type: String, required: true },
    cocoon_kg: { type: Number, required: true, min: 0 },
    rate_per_kg: { type: Number, required: true, min: 0 },
    extra_charges: { type: Number, required: true, default: 0, min: 0 },
    total_amount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['pending', 'reeled'], required: true, default: 'pending' },
    notes: { type: String, default: '' },
    is_deleted: { type: Boolean, required: true, default: false },
    updated_at: { type: String, required: true, index: true },
  },
  {
    versionKey: false,
    collection: 'cocoon_buys',
  }
);

export type CocoonBuyDocument = InferSchemaType<typeof cocoonBuySchema>;

export const CocoonBuyModel =
  mongoose.models.CocoonBuy || mongoose.model('CocoonBuy', cocoonBuySchema);
