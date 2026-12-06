import { defineMigration } from '@nocobase/db';

export default defineMigration({
  name: '202612060001_harvest',
  async up({builder}) {
    await builder.createCollection('harvestCatalog', c => {
      c.string('id').primary(); c.string('kind').notNull(); c.string('label').notNull();
      c.integer('unitWeight'); // hundredths of a jin
      c.unique(['kind','label']);
    });
    await builder.createCollection('harvestReceipts', c => {
      c.string('id').primary(); c.string('batch').notNull().unique();
      c.string('grower').notNull(); c.string('season').notNull(); c.string('variety').notNull();
      c.integer('loss').notNull(); c.string('actor').notNull(); c.datetimeTz('createdAt').notNull();
      c.belongsTo('source','harvestCatalog').foreignKey('grower').targetKey('id').constraints(true);
    });
    await builder.createCollection('harvestLots', c => {
      c.string('id').primary(); c.string('receipt').notNull(); c.string('grade').notNull(); c.string('size').notNull();
      c.integer('baskets').notNull(); c.integer('weight').notNull(); c.integer('reserved').notNull().defaultTo(0);
      c.belongsTo('delivery','harvestReceipts').foreignKey('receipt').targetKey('id').constraints(true);
      c.unique(['receipt','grade','size']);
    });
    await builder.createCollection('harvestConfirmations', c => {
      c.string('id').primary(); c.string('receipt').unique({name:'uq_harvest_confirmed_receipt'}).notNull(); c.string('actor').notNull(); c.datetimeTz('createdAt').notNull();
      c.belongsTo('delivery','harvestReceipts').foreignKey('receipt').targetKey('id').constraints(true);
    });
    await builder.createCollection('harvestOrders', c => {
      c.string('id').primary(); c.string('customer').notNull(); c.string('pack').notNull(); c.string('lot').notNull();
      c.integer('units').notNull(); c.integer('unitWeight').notNull(); c.integer('allocated').notNull();
      c.string('actor').notNull(); c.datetimeTz('createdAt').notNull();
      c.belongsTo('buyer','harvestCatalog').foreignKey('customer').targetKey('id').constraints(true);
      c.belongsTo('packaging','harvestCatalog').foreignKey('pack').targetKey('id').constraints(true);
      c.belongsTo('stock','harvestLots').foreignKey('lot').targetKey('id').constraints(true);
    });
  },
  async down({builder}) {
    for (const table of ['harvestOrders','harvestConfirmations','harvestLots','harvestReceipts','harvestCatalog'])
      await builder.dropCollection(table);
  },
});
