import type { ClientErrorHandler } from '@k8ordo/framework';

import { reportClientError } from '@/shared/browser/report-client-error';

const onError: ClientErrorHandler = (error, { recovered }) => {
  if (import.meta.env.DEV) {
    return;
  }
  reportClientError({ error, recovered });
};

export default onError;
