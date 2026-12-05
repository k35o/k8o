import type { Plugin } from 'vite-plus/lint/plugins';

import { applicationDbReadOnly } from './application-db-read-only.ts';
import { databaseImportBoundary } from './database-import-boundary.ts';
import { describeGroups } from './describe-groups.ts';
import { featureLayerBoundary } from './feature-layer-boundary.ts';
import { imgDimensions } from './img-dimensions.ts';
import { noConditionalModuleClass } from './no-conditional-module-class.ts';
import { requireSessionGate } from './require-session-gate.ts';
import { routeContentType } from './route-content-type.ts';
import { serverActionLocation } from './server-action-location.ts';

const plugin: Plugin = {
  meta: { name: 'k8o' },
  rules: {
    'application-db-read-only': applicationDbReadOnly,
    'database-import-boundary': databaseImportBoundary,
    'describe-groups': describeGroups,
    'feature-layer-boundary': featureLayerBoundary,
    'img-dimensions': imgDimensions,
    'no-conditional-module-class': noConditionalModuleClass,
    'require-session-gate': requireSessionGate,
    'route-content-type': routeContentType,
    'server-action-location': serverActionLocation,
  },
};

export default plugin;
