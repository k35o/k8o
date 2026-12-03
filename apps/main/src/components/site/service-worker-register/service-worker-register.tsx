'use client';

import { useEffect } from 'react';
import type { FC } from 'react';

import { serviceWorkerScriptURL } from '@/shared/browser/service-worker-script-url';

// Web Push を受け取るために Service Worker (/sw.js) をサイト全体で登録する。
export const ServiceWorkerRegister: FC = () => {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      return;
    }
    navigator.serviceWorker
      .register(serviceWorkerScriptURL())
      .catch((error: unknown) => {
        console.error('Service Worker の登録に失敗しました:', error);
      });
  }, []);

  return null;
};
