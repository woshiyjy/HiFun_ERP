import { randomUUID } from 'node:crypto';
import { defineSeed } from '@nocobase/db';

export default defineSeed({
  name: '202612060001_harvest',
  async run(ctx) {
    for (const [key,title,action] of [
      ['harvest-receiver','收果岗','receive'],['harvest-keeper','车间主任兼库管','confirm'],['harvest-sales','销售岗','allocate'],
    ]) {
      await ctx.repository('authorizationPermissionSets').createOne({values:{
        id:randomUUID(),key,title,createdAt:new Date(),updatedAt:new Date(),
        grants:[{resource:{type:'page',id:'harvest'},actions:[{action:'access'}]},
          {resource:{type:'composite',id:'harvest'},actions:[{action:'view'},{action}]}],
      }});
    }
    for(const [id,kind,label,unitWeight] of [
      ['grower-a','grower','演练种植主体甲',null],['grower-b','grower','演练种植主体乙',null],
      ['customer-a','customer','演练销售客户甲',null],['customer-b','customer','演练销售客户乙',null],
      ['white-55','pack','白胶筐 · 5.5斤',550],['demo-5','pack','演练盒装 · 5斤',500],
    ]) await ctx.repository('harvestCatalog').createOne({values:{id,kind,label,unitWeight}});
  }
});
