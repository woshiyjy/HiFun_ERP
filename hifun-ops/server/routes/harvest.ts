import type { Application } from '@nocobase/app-server/application';
import {
  authenticationToken,
  type AuthEnv,
} from '@nocobase/app-plugin-authentication';
import { authorizationToken } from '@nocobase/app-plugin-authorization/server';
import { databaseManagerToken } from '@nocobase/db';
import {
  defineApiRoutes,
  describeRoute,
  dataResponse,
  apiErrorResponses,
  apiErrorHandler,
  ApiError,
  apiValidator,
} from '@nocobase/app-server/router';
import { Hono, type MiddlewareHandler } from 'hono';
import type { Knex } from 'knex';
import { z } from 'zod';
import {
  receiptInput,
  confirmInput,
  orderInput,
  catalogInput,
} from '../../shared/harvest.js';
import { HarvestService, conflict } from '../providers/harvest.js';

export default defineApiRoutes((app: Application) => {
  const r = new Hono<AuthEnv>();
  const db = app.container.resolve(databaseManagerToken).connection();
  const service = async () => new HarvestService(await db.client<Knex>());
  const authorization = app.container.resolve(authorizationToken);
  const access = async (id: string) => {
    const principal = { type: 'user', id };
    const auth = authorization.for({
      principal,
      subjects: [
        { type: 'authenticated', id: '*' },
        ...(await authorization.subjects.resolveFor(principal)),
      ],
    });
    const flags = await Promise.all(
      ['view', 'receive', 'confirm', 'allocate', 'catalog'].map((action) =>
        auth.can({ resource: { type: 'composite', id: 'harvest' }, action }),
      ),
    );
    return {
      view: flags[0],
      receive: flags[1],
      confirm: flags[2],
      allocate: flags[3],
      catalog: flags[4],
    };
  };
  const permit =
    (
      action: keyof Awaited<ReturnType<typeof access>>,
    ): MiddlewareHandler<AuthEnv> =>
    async (c, next) => {
      if (!(await access(c.get('auth')!.user.id))[action])
        throw new ApiError({
          domain: 'harvest',
          reason: 'ROLE_REQUIRED',
          status: 'PERMISSION_DENIED',
          message: '当前岗位无此操作权限',
        });
      await next();
    };
  const doc = (name: string) =>
    describeRoute({
      operationId: 'harvest' + name,
      tags: ['采后作业'],
      responses: { 200: dataResponse(z.unknown()), ...apiErrorResponses },
    });
  r.use(
    '*',
    app.container.resolve(authenticationToken).required({ scopedKeys: false }),
  );
  r.onError((err, c) =>
    apiErrorHandler(
      ['23505', '23503'].includes((err as { code?: string }).code ?? '')
        ? conflict('重复记录或引用失效，请刷新核对')
        : err,
      c,
    ),
  );
  r.get('/', doc('Overview'), permit('view'), async (c) =>
    c.json({
      data: {
        ...(await (await service()).snapshot()),
        access: await access(c.get('auth')!.user.id),
      },
    }),
  );
  r.post(
    '/receive',
    doc('Receive'),
    permit('receive'),
    apiValidator('json', receiptInput),
    async (c) => {
      await (
        await service()
      ).saveReceipt(c.req.valid('json'), c.get('auth')!.user.id);
      return c.json({ data: true });
    },
  );
  r.post(
    '/confirm',
    doc('Confirm'),
    permit('confirm'),
    apiValidator('json', confirmInput),
    async (c) => {
      await (
        await service()
      ).confirm(c.req.valid('json'), c.get('auth')!.user.id);
      return c.json({ data: true });
    },
  );
  r.post(
    '/allocate',
    doc('Allocate'),
    permit('allocate'),
    apiValidator('json', orderInput),
    async (c) => {
      await (
        await service()
      ).allocate(c.req.valid('json'), c.get('auth')!.user.id);
      return c.json({ data: true });
    },
  );
  r.post(
    '/catalog',
    doc('Catalog'),

    apiValidator('json', catalogInput),
    async (c) => {
      const flags=await access(c.get('auth')!.user.id);
      const k=c.req.valid('json').kind;
      if(!(flags.catalog || (k==='customer'?flags.allocate:k==='grower'||k==='variety'?flags.receive:flags.confirm)))throw new ApiError({domain:'harvest',reason:'ROLE_REQUIRED',status:'PERMISSION_DENIED',message:'当前岗位不可维护此档案'});
      await (await service()).addReference(c.req.valid('json'));
      return c.json({ data: true });
    },
  );
  r.post('/amend',doc('AmendOrder'),permit('allocate'),apiValidator('json',z.object({id:z.uuid(),order:z.uuid(),previousUnits:z.number().int(),previousAllocated:z.number().int(),units:z.number().int().positive().max(100000000),allocated:z.number().int().positive().max(100000000)})),async c=>{
    const v=c.req.valid('json');
    await (await db.client<Knex>()).transaction(async tx=>{
      const order=await tx('harvest_orders').where({id:v.order}).forUpdate().first();
      if(!order||order.units!==v.previousUnits||order.allocated!==v.previousAllocated)throw conflict('订单已变化，请重新打开');
      const lot=await tx('harvest_lots').where({id:order.lot}).forUpdate().first();
      const delta=v.allocated-order.allocated;
      if(delta>lot.weight-lot.reserved)throw conflict('可分配库存不足');
      await tx('harvest_order_changes').insert({id:v.id,order_id:v.order,actor:c.get('auth')!.user.id,created_at:new Date(),old_units:order.units,new_units:v.units,old_allocated:order.allocated,new_allocated:v.allocated});
      await tx('harvest_orders').where({id:v.order}).update({units:v.units,allocated:v.allocated});
      await tx('harvest_lots').where({id:lot.id}).increment('reserved',delta);
    });return c.json({data:true});
  });
  return new Hono().route('/harvest', r);
});
