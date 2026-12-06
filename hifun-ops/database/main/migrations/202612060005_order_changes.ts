import {defineMigration} from '@nocobase/db';
export default defineMigration({name:'202612060005_order_changes',async up({builder}){
 await builder.createCollection('harvestOrderChanges',c=>{c.string('id').primary();c.string('orderId').notNull();c.string('actor').notNull();c.datetimeTz('createdAt').notNull();for(const field of ['oldUnits','newUnits','oldAllocated','newAllocated'])c.integer(field).notNull()});
},async down({builder}){await builder.dropCollection('harvestOrderChanges')}});
