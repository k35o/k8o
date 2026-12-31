import type { Plugin } from 'vite-plus/lint/plugins';

import { applicationDbReadOnly } from './application-db-read-only.ts';
import { databaseImportBoundary } from './database-import-boundary.ts';
import { describeGroups } from './describe-groups.ts';
import { featureLayerBoundary } from './feature-layer-boundary.ts';
import { featureOrder } from './feature-order.ts';
import { imgDimensions } from './img-dimensions.ts';
import { noConditionalModuleClass } from './no-conditional-module-class.ts';
import { noMockOwnCode } from './no-mock-own-code.ts';
import { routeContentType } from './route-content-type.ts';
import { srcFolderOrder } from './src-folder-order.ts';

const plugin: Plugin = {
  meta: { name: 'k8o' },
  rules: {
    'application-db-read-only': applicationDbReadOnly,
    'database-import-boundary': databaseImportBoundary,
    'describe-groups': describeGroups,
    'feature-layer-boundary': featureLayerBoundary,
    'feature-order': featureOrder,
    'img-dimensions': imgDimensions,
    'no-conditional-module-class': noConditionalModuleClass,
    'no-mock-own-code': noMockOwnCode,
    'route-content-type': routeContentType,
    'src-folder-order': srcFolderOrder,
  },
};

export default plugin;
