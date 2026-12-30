import type { ServerResponse } from 'node:http';

import type { Plugin } from 'vite';

const allowSelf = (value: unknown): unknown => {
  if (typeof value === 'string') {
    return value.replace("'strict-dynamic'", "'self'");
  }
  return Array.isArray(value) ? value.map(allowSelf) : value;
};

// framework() は、ビルドしたページの script-src には 'self' を、dev のページには 'strict-dynamic' を書く。
// 'strict-dynamic' があると 'self' が効かず、ページの CSP を引き継ぐ例の文書は、例の js（DEMO_SCRIPT）を読めない。
// dev でもビルドと同じ 'self' で許す。頭は、framework() が writeHead の引数で渡す
export const allowSelfScripts = (response: ServerResponse): void => {
  const writeHead = response.writeHead.bind(response);
  response.writeHead = (...args: unknown[]): ServerResponse => {
    Reflect.apply(writeHead, response, args.map(allowSelf));
    return response;
  };
};

export const devPagePolicy: Plugin = {
  name: 'k8o:dev-page-policy',
  configureServer(server) {
    server.middlewares.use((_request, response, next) => {
      allowSelfScripts(response);
      next();
    });
  },
};
