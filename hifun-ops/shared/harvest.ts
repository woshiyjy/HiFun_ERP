import { z } from 'zod';
const label = z.string().trim().min(1).max(80);
const positive = z.number().int().min(1).max(100000000);
export const lotInput = z.object({
  grade: label,
  size: label,
  baskets: positive,
  weight: positive,
});
export const receiptInput = z.object({
  id: z.uuid(),
  batch: label,
  season: label,
  grower: label,
  variety: label,
  loss: positive.or(z.literal(0)),
  lines: z.array(lotInput).min(1).max(50),
});
export const confirmInput = z.object({ id: z.uuid(), receipt: z.uuid() });
export const orderInput = z.object({
  id: z.uuid(),
  customer: label,
  pack: label,
  lot: z.uuid(),
  units: positive,
  allocated: positive,
});
export const catalogInput = z.object({
  id: z.uuid(),
  kind: z.enum(['grower', 'customer', 'pack','category','variety']),
  label,
  unit_weight: positive.nullable(),
});
