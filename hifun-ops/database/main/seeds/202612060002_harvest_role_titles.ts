import { defineSeed } from '@nocobase/db';
export default defineSeed({
  name: '202612060002_harvest_role_titles',
  async run(ctx) {
    const roles = ctx.repository('authorizationPermissionSets');
    for (const [key,title] of [['harvest-receiver','收果岗'],['harvest-keeper','车间主任兼库管'],['harvest-sales','销售岗']]) {
      await roles.updateMany({filter:{key},values:{title:JSON.stringify(title)}});
    }
  },
});
