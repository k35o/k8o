import { MaximizeIcon, RefreshIcon, UndoIcon, XIcon } from '@k8ordo/ui/icons';
import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import type { queries, UserEventObject } from 'storybook/test';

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
const toSrcdoc = (source: typeof demo): string =>
  buildDemoDocument(source).replaceAll(
    'https://k8o-demo-origin.invalid',
    window.location.origin,
  );
const demoDocument = toSrcdoc(demo);

const tokenStyle = { color: '#7c3aed', '--shiki-dark': '#a78bfa' };

// rehype が出力する形に合わせ、data-label を持つ div で pre を包み、行ごとに色の付いた字を並べる
const renderBlock = (lang: string, code: string): ReactNode => (
  <div className="code-annotate-block" data-label={lang} key={lang}>
    <CodeBlock className="shiki" data-lang={lang}>
      <code>
        {code.split('\n').map((line, index) => (
          <Fragment key={line}>
            {index > 0 && '\n'}
            <span className="line">
              <span style={tokenStyle}>{line}</span>
            </span>
          </Fragment>
        ))}
      </code>
    </CodeBlock>
  </div>
);

const frameOf = (canvasElement: HTMLElement): HTMLIFrameElement =>
  within(canvasElement).getByTitle<HTMLIFrameElement>('message の結果');

type Canvas = ReturnType<typeof within<typeof queries>>;

// 広げて、書き換える欄に入れ替わるまで待つ
const openDetail = async (
  canvas: Canvas,
  user: UserEventObject,
): Promise<Canvas> => {
  await user.click(canvas.getByRole('button', { name: '広げて試す' }));
  const dialog = await canvas.findByRole('dialog', {
    name: '動く例を広げて試す',
  });
  const detail = within(dialog);
  // 欄は押してから読むので、冷えた Vite では既定の1秒を超えることがある
  await detail.findByLabelText('html のコード', undefined, { timeout: 5000 });
  return detail;
};

const replaceCode = async (
  detail: Canvas,
  user: UserEventObject,
  { lang, code }: { lang: 'html' | 'css'; code: string },
): Promise<void> => {
  await user.click(detail.getByRole('tab', { name: lang }));
  await user.clear(detail.getByLabelText(`${lang} のコード`));
  await user.paste(code);
};

// 新しい結果は、準備ができるまで隠れている。撮った画面が揺れないように、見えるまで待つ
const expectResult = async (detail: Canvas, srcdoc: string): Promise<void> => {
  await waitFor(async () => {
    const frame = detail.getByTitle('message の結果');
    await expect(frame).toBeVisible();
    await expect(frame).toHaveAttribute('srcdoc', srcdoc);
  });
};

const meta = preview.meta({
  title: 'app/blog/code-demo',
  component: CodeDemoView,
  args: {
    name: demo.name,
    src: toSrc(demo),
    icons: {
      close: <XIcon size="sm" />,
      expand: <MaximizeIcon size="sm" />,
      replay: <RefreshIcon size="sm" />,
      reset: <UndoIcon size="sm" />,
    },
    children: (
      <CodeGroup>
        {renderBlock('html', demo.html)}
        {renderBlock('css', demo.css)}
        {renderBlock('js', demo.js)}
      </CodeGroup>
    ),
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

// 例の中は外から読めないので、動き始めた時刻と、今の字の色を例に知らせさせる
const reportingArgs = {
  src: toSrc({
    ...demo,
    js: `const report = () => {
  parent.postMessage(performance.timeOrigin, '*');
  parent.postMessage(getComputedStyle(document.querySelector('.message')).color, '*');
};
report();
setInterval(report, 50);`,
  }),
};

const reported = { starts: new Set<number>(), color: '' };

const listenToDemo = (): (() => void) => {
  reported.starts.clear();
  reported.color = '';
  const listen = ({ data }: MessageEvent<unknown>): void => {
    if (typeof data === 'number') reported.starts.add(data);
    if (typeof data === 'string') reported.color = data;
  };
  window.addEventListener('message', listen);
  return () => {
    window.removeEventListener('message', listen);
  };
};

const LIGHT_COLOR = 'rgb(124, 58, 237)';
const DARK_COLOR = 'rgb(167, 139, 250)';

// 届かないと、例は OS の配色（テストのブラウザではライト）で描かれたままになる
export const StartsInSiteColorScheme = meta.story({
  args: reportingArgs,
  parameters: { theme: 'dark', vrt: { skip: true } },
  beforeEach: listenToDemo,
  play: async () => {
    await waitFor(async () => {
      await expect(reported.color).toBe(DARK_COLOR);
    });
  },
});

export const FollowsColorSchemeWithoutRestarting = meta.story({
  args: reportingArgs,
  parameters: { theme: 'system', vrt: { skip: true } },
  beforeEach: listenToDemo,
  render: (args) => (
    <>
      <ToggleTheme />
      <CodeDemoView {...args} />
    </>
  ),
  play: async ({ canvas, userEvent }) => {
    const toggleButton = canvas.getByRole('button', {
      name: 'テーマを切り替える',
    });
    await waitFor(async () => {
      await expect(reported.color).toBe(LIGHT_COLOR);
    });

    await userEvent.click(toggleButton);
    await waitFor(async () => {
      await expect(reported.color).toBe(DARK_COLOR);
    });

    await userEvent.click(toggleButton);
    await waitFor(async () => {
      await expect(reported.color).toBe(LIGHT_COLOR);
    });
    await expect(reported.starts.size).toBe(1);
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
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);

    for (const lang of ['html', 'css', 'js'] as const) {
      await expect(detail.getByLabelText(`${lang} のコード`)).toHaveValue(
        demo[lang],
      );
    }
    await expect(detail.getByLabelText('js のコード')).toHaveAttribute(
      'readonly',
    );
    // 欄の下に敷いた字には、記事のコードと同じ色が付く
    await expect(detail.getByText(demo.html, { selector: 'span' })).toHaveStyle(
      { color: 'rgb(124, 58, 237)' },
    );
    await expect(detail.getByRole('button', { name: '閉じる' })).toHaveFocus();
    await expectResult(detail, demoDocument);
    const frame = detail.getByTitle<HTMLIFrameElement>('message の結果');
    await expect(frame).toHaveAttribute('sandbox', 'allow-scripts allow-forms');
    await expect(frame.contentDocument).toBeNull();
  },
});

export const OpensFirstLanguageInArticle = meta.story({
  args: {
    src: toSrc({ ...demo, js: '' }),
    children: (
      <CodeGroup>
        {renderBlock('css', demo.css)}
        {renderBlock('html', demo.html)}
      </CodeGroup>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);

    await expect(
      detail.getAllByRole('tab').map((tab) => tab.textContent),
    ).toStrictEqual(['css', 'html']);
    await expect(detail.getByRole('tab', { name: 'css' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expectResult(detail, toSrcdoc({ ...demo, js: '' }));
  },
});

export const ReloadsDetailOnReplay = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await expectResult(detail, demoDocument);
    const before = detail.getByTitle('message の結果');
    const stage = before.parentElement as HTMLElement;
    const seen: string[][] = [];
    const observer = new MutationObserver(() => {
      seen.push(
        Array.from(
          stage.children,
          (frame) => getComputedStyle(frame).visibility,
        ),
      );
    });
    observer.observe(stage, { childList: true });

    await userEvent.click(detail.getByRole('button', { name: 'やり直す' }));

    await waitFor(async () => {
      await expect(before).not.toBeInTheDocument();
    });
    observer.disconnect();
    // 新しい結果の準備ができるまで、前の結果を見せておく
    await expect(seen).toStrictEqual([['visible', 'hidden'], ['visible']]);
    await expectResult(detail, demoDocument);
  },
});

export const RunsEditedHtml = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    const html = '<p>書き換えた</p>';
    await replaceCode(detail, userEvent, { lang: 'html', code: html });

    await expectResult(detail, toSrcdoc({ ...demo, html }));
    // 記事の js が探す要素を消したので、例の中で落ちる
    await expect(
      await detail.findByText(/^js 1 行目: TypeError/u),
    ).toBeVisible();
  },
});

export const ShowsBlockedResource = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await expectResult(detail, demoDocument);
    const frame = detail.getByTitle('message の結果');
    await replaceCode(detail, userEvent, {
      lang: 'css',
      code: "@import url('https://example.com/a.css');",
    });

    await expect(
      await detail.findByText(
        '外との通信や読み込みは、この欄ではできません（https://example.com/a.css）',
      ),
    ).toBeVisible();
    // css だけなら、例を読み直さない
    await expect(detail.getByTitle('message の結果')).toBe(frame);
  },
});

export const KeepsNoticeWhileTyping = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await expectResult(detail, demoDocument);
    await replaceCode(detail, userEvent, {
      lang: 'css',
      code: "@import 'https://example.com/a",
    });
    await detail.findByText(/example\.com\/a）$/u);
    const log = detail.getByRole('log');
    const field = detail.getByLabelText<HTMLTextAreaElement>('css のコード');

    // userEvent は打ったあとに待ち、その間に次の知らせが届くので、届く前を見られない
    field.setRangeText('b', field.value.length, field.value.length, 'end');
    field.dispatchEvent(new InputEvent('input', { bubbles: true }));
    const { childElementCount } = log;

    await expect(childElementCount).toBe(1);
    await expect(await detail.findByText(/example\.com\/ab）$/u)).toBeVisible();
    await expect(detail.getAllByRole('listitem')).toHaveLength(1);
  },
});

export const DropsNoticeOfRemovedCss = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    const html = `${demo.html}<img alt="" src="https://example.com/a.png">`;
    await replaceCode(detail, userEvent, { lang: 'html', code: html });
    await replaceCode(detail, userEvent, {
      lang: 'css',
      code: "@import 'https://example.com/a.css';",
    });
    await detail.findByText(/a\.png）$/u);
    await detail.findByText(/a\.css）$/u);

    await replaceCode(detail, userEvent, { lang: 'css', code: demo.css });

    await waitFor(async () => {
      await expect(detail.queryByText(/a\.css）$/u)).toBeNull();
    });
    // html は読み直していないので、html の分は届き直さない
    await expect(detail.getByText(/a\.png）$/u)).toBeVisible();
  },
});

export const RestoresOriginalCode = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    const reset = detail.getByRole('button', { name: '元のコードに戻す' });
    await expect(reset).toHaveAttribute('aria-disabled', 'true');
    await replaceCode(detail, userEvent, { lang: 'html', code: '<p>例</p>' });
    await detail.findByText(/^js 1 行目: TypeError/u);

    await userEvent.click(reset);

    await expect(detail.getByLabelText('html のコード')).toHaveValue(demo.html);
    await expectResult(detail, demoDocument);
    await expect(detail.queryByText(/^js 1 行目/u)).toBeNull();
    await expect(reset).toHaveAttribute('aria-disabled', 'true');
    await expect(reset).toHaveFocus();
  },
});

export const KeepsEditedCodeOnReopen = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    const html = '<p class="message">書き換えた</p>';
    await replaceCode(detail, userEvent, { lang: 'html', code: html });
    await userEvent.click(detail.getByRole('button', { name: '閉じる' }));

    const reopened = await openDetail(canvas, userEvent);

    await expect(reopened.getByLabelText('html のコード')).toHaveValue(html);
    await expectResult(reopened, toSrcdoc({ ...demo, html }));
  },
});

export const AddsMissingLanguage = meta.story({
  args: {
    src: toSrc({ ...demo, css: '', js: '' }),
    children: <CodeGroup>{renderBlock('html', demo.html)}</CodeGroup>,
  },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);

    await expect(
      detail.getAllByRole('tab').map((tab) => tab.textContent),
    ).toStrictEqual(['html', 'css']);
    await userEvent.click(detail.getByRole('tab', { name: 'css' }));
    await waitFor(async () => {
      await expect(
        detail.getByPlaceholderText('ここに css を書けます'),
      ).toBeVisible();
    });
    await expectResult(detail, toSrcdoc({ ...demo, css: '', js: '' }));
  },
});

export const KeepsBundledCodeReadOnly = meta.story({
  args: {
    children: (
      <CodeGroup>{renderBlock('tsx', 'export default App;')}</CodeGroup>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '広げて試す' }));

    const detail = within(
      await canvas.findByRole('dialog', { name: '動く例を広げて試す' }),
    );
    await waitFor(async () => {
      await expect(
        detail.getByText('この例のコードは書き換えられません。'),
      ).toBeVisible();
    });
    await expect(detail.queryByRole('textbox')).toBeNull();
  },
});

export const KeepsIndentOnEnter = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await replaceCode(detail, userEvent, { lang: 'css', code: '  p {' });

    await userEvent.keyboard('{Enter}');

    await expect(detail.getByLabelText('css のコード')).toHaveValue(
      '  p {\n    ',
    );
    await expectResult(detail, demoDocument);
  },
});

export const FollowsCaretMovedByKey = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await replaceCode(detail, userEvent, {
      lang: 'css',
      code: 'p {}\n'.repeat(60),
    });
    const box = detail
      .getByLabelText('css のコード')
      .closest('.code-editor')?.parentElement;

    await userEvent.keyboard('{End}');
    await expect(box?.scrollTop).toBeGreaterThan(1000);
    await userEvent.keyboard('{Home}');
    // 最初の行の頭まで戻る（1行は 28px）
    await expect(box?.scrollTop).toBeLessThan(28);

    await expectResult(detail, demoDocument);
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
