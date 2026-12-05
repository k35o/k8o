import type { Plugin } from 'vite-plus/lint/plugins';

import { databaseImportBoundary } from './database-import-boundary.ts';
import { featureLayerBoundary } from './feature-layer-boundary.ts';
import { imgDimensions } from './img-dimensions.ts';
import { serverActionLocation } from './server-action-location.ts';

const plugin: Plugin = {
  meta: { name: 'k8o' },
  rules: {
    'database-import-boundary': databaseImportBoundary,
    'feature-layer-boundary': featureLayerBoundary,
    'img-dimensions': imgDimensions,
    'server-action-location': serverActionLocation,
  },
};

export default plugin;
