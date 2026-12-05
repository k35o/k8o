export default {
  categories: {
    correctness: 'off',
  },
  jsPlugins: ['../../src/index.ts'],
  rules: {
    'k8o/application-db-read-only': 'error',
    'k8o/database-import-boundary': 'error',
    'k8o/describe-groups': 'error',
    'k8o/feature-layer-boundary': 'error',
    'k8o/img-dimensions': 'error',
    'k8o/no-conditional-module-class': 'error',
    'k8o/require-session-gate': 'error',
    'k8o/route-content-type': 'error',
    'k8o/server-action-location': 'error',
  },
};
