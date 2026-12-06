import {randomUUID} from 'node:crypto';
import {defineSeed} from '@nocobase/db';
export default defineSeed({name:'202612060003_module_access',async run(ctx){
 const sets=ctx.repository('authorizationPermissionSets');
 const grants=[...['orders', 'allocate', 'confirm', 'queue', 'receive', 'receipts', 'stock', 'customer', 'grower', 'variety', 'category', 'pack'].map(k=>({resource:{type:'page',id:'ops-'+k},actions:[{action:'access'}]})),{resource:{type:'page',id:'harvest'},actions:[{action:'access'}]},{resource:{type:'composite',id:'harvest'},actions:[{action:'view'}]}];
 await sets.createOne({values:{id:randomUUID(),key:'harvest-viewer',title:JSON.stringify('经营查看（只读）'),grants,createdAt:new Date(),updatedAt:new Date()}});
 const member=await sets.findOne({filter:{key:'member'}});
 if(member)await sets.updateMany({filter:{key:'member'},values:{grants:[...(member.grants as object[]),...grants]}});
 for(const key of ['harvest-receiver','harvest-sales','harvest-keeper']){
 const role=await sets.findOne({filter:{key}});if(role)await sets.updateMany({filter:{key},values:{grants:[...(role.grants as object[]),...grants.filter(g=>g.resource.id.startsWith('ops-'))]}});
 }
 await ctx.repository('harvestCatalog').createOne({values:{id:'variety-hq98',kind:'variety',label:'红情98'}});
}});
