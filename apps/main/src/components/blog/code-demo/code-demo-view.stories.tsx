import { MaximizeIcon, RefreshIcon, XIcon } from '@k8ordo/ui/icons';
import { expect, waitFor, within } from 'storybook/test';

import { CodeBlock } from '@/components/site/code-block/code-block';
import { CodeGroup } from '@/components/site/code-block/code-group';
import { ToggleTheme } from '@/components/site/toggle-theme/toggle-theme';
import { buildDemoDocument } from '@/features/blog/application/demo-document';

import preview from '../../../../.storybook/preview';
import { CodeDemoView } from './code-demo-view';

// アプリでは mdx-base が読み込むため、Storybook では Story 側で読み込む
import '@repo/code-highlight/styles.css';

// 結果が読み込みの後に動かないよう、アニメーションの無い例にする
const demo = {
  name: 'message',
  html: '<p class="message">HTML のまま</p>',
  css: '.message {\n  color: light-dark(#7c3aed, #a78bfa);\n}',
  js: "document.querySelector('.message').textContent = 'JS が書き換えた';",
};

// Storybook には例の route が無いので、同じ文書を data: の URL から fetch する
const toSrc = (source: typeof demo): string =>
  `data:text/plain;charset=utf-8,${encodeURIComponent(buildDemoDocument(source))}`;
// 記事は、読んだ文書の CSP の origin の置き場を自分の origin にして描く
const demoDocument = buildDemoDocument(demo).replaceAll(
  'https://k8o-demo-origin.invalid',
  window.location.origin,
);

// rehype が出力する形に合わせ、data-label を持つ div で pre を包む
const blocks = [
  { lang: 'html', code: demo.html },
  { lang: 'css', code: demo.css },
  { lang: 'js', code: demo.js },
].map(({ lang, code }) => (
  <div className="code-annotate-block" data-label={lang} key={lang}>
    <CodeBlock className="shiki" data-lang={lang}>
      <code>{code}</code>
    </CodeBlock>
  </div>
));

const frameOf = (canvasElement: HTMLElement): HTMLIFrameElement =>
  within(canvasElement).getByTitle<HTMLIFrameElement>('message の結果');

const meta = preview.meta({
  title: 'app/blog/code-demo',
  component: CodeDemoView,
  args: {
    name: demo.name,
    src: toSrc(demo),
    replayIcon: <RefreshIcon size="sm" />,
    expandIcon: <MaximizeIcon size="sm" />,
    closeIcon: <XIcon size="sm" />,
    children: <CodeGroup>{blocks}</CodeGroup>,
  },
  // iframe の中は記事の例で、sandbox の中に axe は入れない。問い合わせたままやり直しで frame を
  // 作り直すと、axe の frame への問い合わせが落ちる
  parameters: { a11y: { options: { iframes: false } } },
});

export const Primary = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getAllByRole('tab').map((tab) => tab.textContent),
    ).toStrictEqual(['html', 'css', 'js']);
    await expect(canvas.getByText('結果')).toBeVisible();
    const frame = frameOf(canvasElement);
    // allow-same-origin が入ると、例は記事の origin で動く
    await expect(frame).toHaveAttribute('sandbox', 'allow-scripts allow-forms');
    await expect(frame).not.toHaveAttribute('src');
    await expect(frame).not.toHaveAttribute('allow');
    // 例の URL から読んだ文書を、origin を持たせずに srcdoc で描く
    await waitFor(async () => {
      await expect(frame).toHaveAttribute('srcdoc', demoDocument);
    });
  },
});

export const FitsHeightToDocument = meta.story({
  play: async ({ canvasElement }) => {
    // 例の文書が測った高さを受け取ると、既定の高さを inline の高さで置き換える
    await waitFor(async () => {
      await expect(frameOf(canvasElement).style.blockSize).toMatch(/^\d+px$/u);
    });
  },
});

export const ReloadsOnReplay = meta.story({
  play: async ({ canvasElement, userEvent }) => {
    const before = frameOf(canvasElement);
    await waitFor(async () => {
      await expect(before).toHaveAttribute('srcdoc', demoDocument);
    });

    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'やり直す' }),
    );

    await waitFor(async () => {
      await expect(frameOf(canvasElement)).not.toBe(before);
    });
    await expect(before).not.toBeInTheDocument();
    // 作り直した iframe にも、読んだ文書を入れ直す
    await expect(frameOf(canvasElement)).toHaveAttribute(
      'srcdoc',
      demoDocument,
    );
  },
});

export const FollowsColorSchemeWithoutRestarting = meta.story({
  args: {
    // 例の中は外から読めないので、動き始めた時刻と、今の字の色を例に知らせさせる
    src: toSrc({
      ...demo,
      js: `const report = () => {
  parent.postMessage(performance.timeOrigin, '*');
  parent.postMessage(getComputedStyle(document.querySelector('.message')).color, '*');
};
report();
setInterval(report, 50);`,
    }),
  },
  parameters: { theme: 'dark', vrt: { skip: true } },
  render: (args) => (
    <>
      <ToggleTheme />
      <CodeDemoView {...args} />
    </>
  ),
  play: async ({ canvas, userEvent }) => {
    const starts = new Set<number>();
    let color = '';
    const listen = ({ data }: MessageEvent<unknown>): void => {
      if (typeof data === 'number') starts.add(data);
      if (typeof data === 'string') color = data;
    };
    window.addEventListener('message', listen);
    // 届かないと、例は OS の配色（テストのブラウザではライト）で描かれたままになる
    await waitFor(async () => {
      await expect(color).toBe('rgb(167, 139, 250)');
    });

    await userEvent.click(
      canvas.getByRole('button', { name: 'テーマを切り替える' }),
    );

    await waitFor(async () => {
      await expect(color).toBe('rgb(124, 58, 237)');
    });
    window.removeEventListener('message', listen);
    await expect(starts.size).toBe(1);
  },
});

export const AllowsDeclaredPermissions = meta.story({
  args: { allow: 'clipboard-read clipboard-write screen-wake-lock' },
  play: async ({ canvasElement }) => {
    await expect(frameOf(canvasElement)).toHaveAttribute(
      'allow',
      'clipboard-read; clipboard-write; screen-wake-lock *',
    );
  },
});

export const OpensDetail = meta.story({
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '広げて見る' }),
    );

    const detail = await within(canvasElement).findByRole('dialog', {
      name: '動く例を広げて表示',
    });
    await expect(
      within(detail)
        .getAllByRole('tab')
        .map((tab) => tab.textContent),
    ).toStrictEqual(['html', 'css', 'js']);
    await waitFor(async () => {
      await expect(
        within(detail).getByTitle<HTMLIFrameElement>('message の結果'),
      ).toHaveAttribute('srcdoc', demoDocument);
    });
  },
});

export const SwitchesTabsWithoutViewTransition = meta.story({
  play: async ({ canvasElement, userEvent }) => {
    const tab = within(canvasElement).getByRole('tab', { name: 'css' });

    await userEvent.click(tab);

    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(document.activeViewTransition).toBeNull();
  },
});
