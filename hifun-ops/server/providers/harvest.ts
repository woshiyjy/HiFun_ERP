import { randomUUID } from 'node:crypto';
import type { Knex } from 'knex';
import { ApiError } from '@nocobase/app-server/router';
import type { z } from 'zod';
import type {
  receiptInput,
  confirmInput,
  orderInput,
  catalogInput,
} from '../../shared/harvest.js';

export function conflict(message: string) {
  return new ApiError({
    domain: 'harvest',
    status: 'ALREADY_EXISTS',
    reason: 'HARVEST_CONFLICT',
    message,
  });
}
async function reference(tx: Knex, id: string, kind: string) {
  const row = await tx('harvest_catalog').where({ id, kind }).first();
  if (!row) throw conflict('所选档案不存在，请刷新后重新选择');
  return row;
}
export class HarvestService {
  constructor(private db: Knex) {}
  async snapshot() {
    return this.db.transaction(async (tx) => {
      await tx.raw(
        'SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY',
      );
      const catalog = await tx('harvest_catalog').select('*').orderBy('label');
      const lots = await tx('harvest_lots as l')
        .join('harvest_receipts as r', 'r.id', 'l.receipt')
        .leftJoin('harvest_confirmations as c', 'c.receipt', 'r.id')
        .select(
          'l.*',
          'r.batch',
          'r.grower',
          'r.season',
          'r.variety',
          'r.loss',
          'r.created_at',
          'c.actor as keeper',
          'c.created_at as confirmed_at',
        )
        .orderBy('r.created_at', 'desc')
        .orderBy('l.grade')
        .orderBy('l.size');
      const orders = await tx('harvest_orders')
        .select('*')
        .orderBy('created_at', 'desc');
      return { catalog, lots, orders };
    });
  }
  async saveReceipt(input: z.infer<typeof receiptInput>, actor: string) {
    await this.db.transaction(async (tx) => {
      await reference(tx, input.grower, 'grower');
      const { lines, ...receipt } = input;
      await tx('harvest_receipts').insert({
        ...receipt,
        actor,
        created_at: new Date(),
      });
      await tx('harvest_lots').insert(
        lines.map((line) => ({
          ...line,
          id: randomUUID(),
          receipt: input.id,
          reserved: 0,
        })),
      );
    });
  }
  async confirm(input: z.infer<typeof confirmInput>, actor: string) {
    await this.db('harvest_confirmations').insert({
      ...input,
      actor,
      created_at: new Date(),
    });
  }
  async allocate(input: z.infer<typeof orderInput>, actor: string) {
    await this.db.transaction(async (tx) => {
      await reference(tx, input.customer, 'customer');
      const pack = await reference(tx, input.pack, 'pack');
      const lot = await tx('harvest_lots')
        .where({ id: input.lot })
        .forUpdate()
        .first();
      if (
        !lot ||
        !(await tx('harvest_confirmations')
          .where({ receipt: lot.receipt })
          .first())
      )
        throw conflict('原料尚未确认入库');
      if (lot.weight - lot.reserved < input.allocated)
        throw conflict('当前可分配库存不足，请刷新后调整');
      await tx('harvest_orders').insert({
        ...input,
        unit_weight: pack.unit_weight,
        actor,
        created_at: new Date(),
      });
      await tx('harvest_lots')
        .where({ id: lot.id })
        .increment('reserved', input.allocated);
    });
  }
  async addReference(input: z.infer<typeof catalogInput>) {
    if ((input.kind === 'pack') !== (input.unit_weight !== null))
      throw conflict('包材必须填写每件装果斤数');
    await this.db('harvest_catalog').insert(input);
  }
}
