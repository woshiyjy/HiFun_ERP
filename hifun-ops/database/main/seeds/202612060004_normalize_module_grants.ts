import {defineSeed} from '@nocobase/db';
export default defineSeed({name:'202612060004_normalize_module_grants',async run(ctx){
 const sets=ctx.repository('authorizationPermissionSets');
 for(const key of ['member','harvest-receiver','harvest-sales','harvest-keeper']){
 const row=await sets.findOne({filter:{key}});if(!row)continue;
 const items=typeof row.grants==='string'?JSON.parse(row.grants):row.grants;
 const serialized=items.filter((g:unknown)=>typeof g==='string').join('');
 if(serialized)await sets.updateMany({filter:{key},values:{grants:[...JSON.parse(serialized),...items.filter((g:unknown)=>typeof g==='object')]}});
 }
}});
