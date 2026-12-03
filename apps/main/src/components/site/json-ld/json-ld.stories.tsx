import { useEffect } from 'react';
import type { FC, ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { hydrateRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { expect } from 'storybook/test';

import preview from '../../../../.storybook/preview';
import { JsonLd } from './json-ld';

const article = {
  '@context': 'https://schema.org',
  '@type': 'BlogPosting',
  headline: 'コンテナクエリでレイアウトを切り替える',
};

const otherArticle = {
  '@context': 'https://schema.org',
  '@type': 'BlogPosting',
  headline: 'React Hooks 入門',
};

const jsonLdScripts = (container: HTMLElement): HTMLScriptElement[] => [
  ...container.querySelectorAll<HTMLScriptElement>(
    'script[type="application/ld+json"]',
  ),
];

const Committed: FC<{ onCommit: () => void }> = ({ onCommit }) => {
  useEffect(onCommit);
  return null;
};

// hydrate のあと useSyncExternalStore がブラウザの値で描き直すかは、effect の中で決まる。後ろに置いた部品の
// effect が流れるまで待ってから確かめる
const hydrateFromHtml = async (
  host: HTMLElement,
  element: ReactElement,
): Promise<{ root: Root; htmlScripts: HTMLScriptElement[] }> => {
  host.innerHTML = renderToString(element);
  const htmlScripts = jsonLdScripts(host);
  let root: Root | undefined;
  await new Promise<void>((resolve) => {
    root = hydrateRoot(
      host,
      <>
        {element}
        <Committed onCommit={resolve} />
      </>,
    );
  });
  if (root === undefined) {
    throw new Error('hydrate できませんでした');
  }
  return { root, htmlScripts };
};

const withHost = async (
  canvasElement: HTMLElement,
  run: (host: HTMLElement) => Promise<void>,
): Promise<void> => {
  const host = document.createElement('div');
  canvasElement.append(host);
  try {
    await run(host);
  } finally {
    host.remove();
  }
};

const meta = preview.meta({
  component: JsonLd,
  args: { data: article },
  parameters: { vrt: { skip: true } },
});

export const RenderInBrowser = meta.story({
  play: async ({ canvasElement }) => {
    await expect(jsonLdScripts(canvasElement)).toStrictEqual([]);
  },
});

export const HydrateFromHtml = meta.story({
  render: () => <div />,
  play: async ({ canvasElement }) => {
    await withHost(canvasElement, async (host) => {
      const { root, htmlScripts } = await hydrateFromHtml(
        host,
        <JsonLd data={article} />,
      );
      try {
        const scripts = jsonLdScripts(host);
        await expect(scripts).toHaveLength(1);
        await expect(scripts[0]).toBe(htmlScripts[0]);
        await expect(scripts[0]?.textContent).toBe(
          '{"@context":"https://schema.org","@type":"BlogPosting","headline":"コンテナクエリでレイアウトを切り替える"}',
        );
      } finally {
        root.unmount();
      }
    });
  },
});

export const ChangeDataAfterHydration = meta.story({
  render: () => <div />,
  play: async ({ canvasElement }) => {
    await withHost(canvasElement, async (host) => {
      const { root } = await hydrateFromHtml(host, <JsonLd data={article} />);
      try {
        flushSync(() => {
          root.render(<JsonLd data={otherArticle} />);
        });
        await expect(jsonLdScripts(host)).toStrictEqual([]);

        flushSync(() => {
          root.render(<JsonLd data={article} />);
        });
        await expect(jsonLdScripts(host)).toStrictEqual([]);
      } finally {
        root.unmount();
      }
    });
  },
});
