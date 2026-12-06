import { defineCompositeResource } from '@nocobase/authorization/core';
import {
  authorizationToken,
  defineDatabasePermission,
} from '@nocobase/app-plugin-authorization/server';
import type { Application } from '@nocobase/app-server/application';
import { ServiceProvider } from '@nocobase/service-provider';
export default class HarvestAuthorization extends ServiceProvider<Application> {
  public readonly name = 'app/harvest-authorization';
  public override async boot() {
    const auth = this.app.container.resolve(authorizationToken);
    auth.database.collections.add({
      name: 'harvestCatalog',
      title: '采后基础档案',
    });
    const readCatalog = defineDatabasePermission((p) =>
      p
        .collection('harvestCatalog')
        .read(['id', 'kind', 'label', 'unitWeight']),
    );
    const resource = defineCompositeResource('harvest', (r) =>
      r
        .title('采后作业')
        .usedOn('harvest')
        .action('view', (a) =>
          a.title('查看').defaultFor('harvest').grant('catalog', readCatalog),
        )
        .action('receive', (a) =>
          a.title('登记收果').grant('catalog', readCatalog),
        )
        .action('confirm', (a) =>
          a.title('清点入库').grant('catalog', readCatalog),
        )
        .action('allocate', (a) =>
          a.title('销售分配').grant('catalog', readCatalog),
        )
        .action('catalog', (a) =>
          a.title('维护档案').grant('catalog', readCatalog),
        ),
    );
    auth.ui.sections.add({
      name: 'harvest',
      parent: 'business',
      title: '采后作业',
    });
    auth.ui.place(auth.compositeResources.define(resource.build()), {
      section: 'harvest',
    });
  }
}
