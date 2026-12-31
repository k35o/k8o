import { MaximizeIcon, RefreshIcon, XIcon } from '@k8ordo/ui/icons';
import { runnerPage } from '@repo/demo-sandbox/runner-page';
import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { expect, fireEvent, fn, spyOn, waitFor, within } from 'storybook/test';
import type { queries, UserEventObject } from 'storybook/test';

import { CodeBlock } from '@/components/code-block/code-block';
import { CodeGroup } from '@/components/code-block/code-group';
import { buildDemoDocument } from '@/features/blog/application/demo-document';
import { ToggleTheme } from '@/layout/toggle-theme/toggle-theme';
import { cn } from '@/shared/class-name/cn';

import preview from '../../../../../.storybook/preview';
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

// Storybook には例の route が無いので、例の js も文書も data: の URL から読む
const SCRIPT_URL = 'https://k8o-demo-origin.invalid/script.js';
const toDocument = ({ js, ...source }: typeof demo): string =>
  buildDemoDocument({
    ...source,
    scriptPath: js === '' ? undefined : new URL(SCRIPT_URL).pathname,
  })
    .replace(`'unsafe-inline' ${SCRIPT_URL}`, "'unsafe-inline' data:")
    .replace(
      SCRIPT_URL,
      `data:text/javascript;charset=utf-8,${encodeURIComponent(js)}`,
    );
const toSrc = (source: typeof demo): string =>
  `data:text/plain;charset=utf-8,${encodeURIComponent(toDocument(source))}`;
// 記事は、読んだ文書の CSP の origin の置き場を自分の origin にして描く
const toSrcdoc = (source: typeof demo): string =>
  toDocument(source).replaceAll(
    'https://k8o-demo-origin.invalid',
    window.location.origin,
  );
const demoDocument = toSrcdoc(demo);

// data: の文書は origin を持たないので、応答の頭の sandbox が効いた実行ページと同じ相手になる
const toRunnerUrl = (html: string): string =>
  `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;

const tokenStyle = { color: '#7c3aed', '--shiki-dark': '#a78bfa' };

// 行に付ける注釈の印と、最初に見せるタブか
type BlockOptions = { mark?: string; isSelected?: boolean };

// rehype が出力する形に合わせ、data-label を持つ div で pre を包み、行ごとに色の付いた字を並べる
const renderBlock = (
  lang: string,
  code: string,
  { mark, isSelected = false }: BlockOptions = {},
): ReactNode => (
  <div
    className="code-annotate-block"
    data-annotated={mark === undefined ? undefined : ''}
    data-label={lang}
    data-selected={isSelected ? '' : undefined}
    key={lang}
  >
    <CodeBlock className="shiki" data-lang={lang}>
      <code>
        {code.split('\n').map((line, index) => (
          <Fragment key={line}>
            {index > 0 && '\n'}
            <span className={cn('line', mark)}>
              <span style={tokenStyle}>{line}</span>
            </span>
          </Fragment>
        ))}
      </code>
    </CodeBlock>
  </div>
);

type Canvas = ReturnType<typeof within<typeof queries>>;

const frameOf = (canvas: Canvas): HTMLIFrameElement =>
  canvas.getByTitle<HTMLIFrameElement>('message の結果');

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

// 書き換えられない例を広げる
const openReadOnlyDetail = async (
  canvas: Canvas,
  user: UserEventObject,
): Promise<Canvas> => {
  await user.click(canvas.getByRole('button', { name: '広げて試す' }));
  const detail = within(
    await canvas.findByRole('dialog', { name: '動く例を広げて試す' }),
  );
  await waitFor(async () => {
    await expect(
      detail.getByText('この例のコードは書き換えられません。'),
    ).toBeVisible();
  });
  await expect(detail.queryByRole('textbox')).toBeNull();
  return detail;
};

const replaceCode = async (
  detail: Canvas,
  user: UserEventObject,
  { lang, code }: { lang: 'html' | 'css' | 'js'; code: string },
): Promise<void> => {
  await user.click(detail.getByRole('tab', { name: lang }));
  await user.clear(detail.getByLabelText(`${lang} のコード`));
  await user.paste(code);
};

const runScript = async (
  detail: Canvas,
  user: UserEventObject,
  js: string,
): Promise<void> => {
  await replaceCode(detail, user, { lang: 'js', code: js });
  await user.click(detail.getByRole('button', { name: /^実行/u }));
};

// toBeVisible は、ほかの要素の下に隠れていても通る
const expectOnTop = async (button: HTMLElement): Promise<void> => {
  await waitFor(async () => {
    const { left, top, width, height } = button.getBoundingClientRect();
    await expect(
      document
        .elementFromPoint(left + width / 2, top + height / 2)
        ?.closest('button'),
    ).toBe(button);
  });
};

const closeDetail = async (
  canvas: Canvas,
  detail: Canvas,
  user: UserEventObject,
): Promise<void> => {
  await user.click(detail.getByRole('button', { name: '閉じる' }));
  await waitFor(async () => {
    await expect(canvas.queryByRole('dialog')).toBeNull();
  });
};

const SCRIPT_TAG = /<script type="module" src="[^"]*"><\/script>/u;

// 書き換える画面の文書は、実行のたびに変わる nonce を持ち、js を読む script の場所も違うので、そろえて比べる
const comparable = (srcdoc: string | null): string => {
  const text = (srcdoc ?? '')
    .replace(/script-src [^;]*/u, '')
    .replaceAll(/ nonce="[^"]*"/gu, '');
  const [script = ''] = SCRIPT_TAG.exec(text) ?? [];
  return script + text.replace(SCRIPT_TAG, '').replaceAll(/\n+/gu, '\n');
};

// 新しい結果は、準備ができるまで隠れている。撮った画面が揺れないように、見えるまで待つ
const expectResult = async (detail: Canvas, srcdoc: string): Promise<void> => {
  await waitFor(async () => {
    const frame = frameOf(detail);
    await expect(frame).toBeVisible();
    await expect(comparable(frame.getAttribute('srcdoc'))).toBe(
      comparable(srcdoc),
    );
  });
};

const meta = preview.meta({
  title: 'app/blog/code-demo',
  component: CodeDemoView,
  args: {
    name: demo.name,
    src: toSrc(demo),
    runnerUrl: toRunnerUrl(runnerPage(window.location.origin).html),
    icons: {
      close: <XIcon size="sm" />,
      expand: <MaximizeIcon size="sm" />,
      replay: <RefreshIcon size="sm" />,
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
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole('tab').map((tab) => tab.textContent),
    ).toStrictEqual(['html', 'css', 'js']);
    await expect(canvas.getByText('結果')).toBeVisible();
    const frame = frameOf(canvas);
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
  args: {
    // 動き始めたあとに縮む例
    src: toSrc({
      ...demo,
      css: 'body { padding: 0; } .message { block-size: 240px; margin: 0; }',
      js: "setTimeout(() => { document.querySelector('.message').style.blockSize = '100px'; }, 100);",
    }),
  },
  play: async ({ canvas }) => {
    await waitFor(async () => {
      await expect(frameOf(canvas).style.blockSize).toBe('100px');
    });
  },
});

export const WaitsUntilNear = meta.story({
  parameters: { vrt: { skip: true } },
  beforeEach: () => {
    spyOn(window, 'fetch');
  },
  render: (args) => (
    <>
      <div style={{ blockSize: '400vh' }} />
      <CodeDemoView {...args} />
    </>
  ),
  play: async ({ canvas }) => {
    // 近づいたかの1回目の知らせは、次のフレームで届く
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    await expect(window.fetch).not.toHaveBeenCalled();

    frameOf(canvas).scrollIntoView();

    await expectResult(canvas, demoDocument);
  },
});

export const ReloadsOnReplay = meta.story({
  play: async ({ canvas, userEvent }) => {
    const before = frameOf(canvas);
    await waitFor(async () => {
      await expect(before.style.blockSize).toMatch(/^\d+px$/u);
    });
    const { blockSize } = before.style;
    const seen: string[] = [];
    const observer = new MutationObserver(() => {
      seen.push(frameOf(canvas).style.blockSize);
    });
    observer.observe(before.parentElement as HTMLElement, { childList: true });

    await userEvent.click(canvas.getByRole('button', { name: 'やり直す' }));

    await waitFor(async () => {
      await expect(frameOf(canvas)).not.toBe(before);
    });
    observer.disconnect();
    await expect(before).not.toBeInTheDocument();
    // 次の高さが届くまで、前の高さを保つ
    await expect(seen).toStrictEqual([blockSize]);
    // 作り直した iframe にも、読んだ文書を入れ直す
    await expect(frameOf(canvas)).toHaveAttribute('srcdoc', demoDocument);
  },
});

// 読めなかったことは、受け手の無い Promise の失敗として届く。そのままだと、vitest がテストを落とす
const failed = fn((event: PromiseRejectionEvent) => {
  event.preventDefault();
});

export const ReloadsMissingDocumentOnReplay = meta.story({
  parameters: { vrt: { skip: true } },
  beforeEach: () => {
    window.addEventListener('unhandledrejection', failed);
    spyOn(window, 'fetch').mockResolvedValueOnce(
      new Response('<p>404</p>', { status: 404 }),
    );
    return () => {
      window.removeEventListener('unhandledrejection', failed);
    };
  },
  play: async ({ canvas, userEvent }) => {
    await waitFor(async () => {
      await expect(failed).toHaveBeenCalledOnce();
    });
    await expect(frameOf(canvas)).not.toHaveAttribute('srcdoc');

    await userEvent.click(canvas.getByRole('button', { name: 'やり直す' }));

    await expectResult(canvas, demoDocument);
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
  play: async ({ canvas, userEvent }) => {
    const allowed = 'clipboard-read; clipboard-write; screen-wake-lock *';
    await expect(frameOf(canvas)).toHaveAttribute('allow', allowed);

    const detail = await openReadOnlyDetail(canvas, userEvent);

    await expectResult(detail, demoDocument);
    await expect(frameOf(detail)).toHaveAttribute('allow', allowed);
  },
});

export const OpensDetail = meta.story({
  play: async ({ canvas, userEvent }) => {
    // 多くの読者は、記事の中で動いた例を見てから広げる
    await expectResult(canvas, demoDocument);
    const detail = await openDetail(canvas, userEvent);

    for (const lang of ['html', 'css', 'js'] as const) {
      await expect(detail.getByLabelText(`${lang} のコード`)).toHaveValue(
        demo[lang],
      );
    }
    // 欄に重ねた字には、記事のコードと同じ色が付く
    await expect(detail.getByText(demo.html, { selector: 'span' })).toHaveStyle(
      { color: LIGHT_COLOR },
    );
    await expect(detail.getByRole('button', { name: '閉じる' })).toHaveFocus();
    await expectResult(detail, demoDocument);
    const frame = frameOf(detail);
    await expect(frame).toHaveAttribute('sandbox', 'allow-scripts allow-forms');
    await expect(frame).not.toHaveAttribute('allow');
    await expect(frame.contentDocument).toBeNull();
  },
});

export const OpensDetailInDark = meta.story({
  parameters: { theme: 'dark' },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await expectResult(detail, demoDocument);

    await expect(detail.getByText(demo.html, { selector: 'span' })).toHaveStyle(
      { color: DARK_COLOR },
    );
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
    ).toStrictEqual(['css', 'html', 'js']);
    await expect(detail.getByRole('tab', { name: 'css' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expectResult(detail, toSrcdoc({ ...demo, js: '' }));
  },
});

export const OpensSelectedLanguage = meta.story({
  args: {
    children: (
      <CodeGroup>
        {renderBlock('html', demo.html)}
        {renderBlock('css', demo.css, { isSelected: true })}
      </CodeGroup>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await expectResult(detail, demoDocument);

    await expect(detail.getByRole('tab', { name: 'css' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  },
});

export const ShowsCodeWhileLoading = meta.story({
  parameters: { vrt: { skip: true } },
  beforeEach: () => {
    // 例の文書が、いつまでも届かない
    spyOn(window, 'fetch').mockReturnValue(new Promise(() => {}));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '広げて試す' }));

    const detail = within(await canvas.findByRole('dialog'));
    await waitFor(async () => {
      await expect(detail.getByText(demo.html)).toBeVisible();
    });
    await expect(detail.queryByRole('textbox')).toBeNull();
  },
});

export const ShowsNoticeWithoutEditor = meta.story({
  // 例の文書として切り分けられない
  args: { src: 'data:text/plain,<p>other</p>' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '広げて試す' }));

    const detail = within(await canvas.findByRole('dialog'));
    await waitFor(async () => {
      await expect(
        detail.getByText('ページを読み直すと、コードを書き換えて試せます。'),
      ).toBeVisible();
    });
    await expect(detail.getByText(demo.html)).toBeVisible();
    await expect(detail.queryByRole('textbox')).toBeNull();
  },
});

export const ReloadsDetailOnReplay = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    const html = '<p class="message">書き換えた</p>';
    const edited = toSrcdoc({ ...demo, html });
    await replaceCode(detail, userEvent, { lang: 'html', code: html });
    await expectResult(detail, edited);
    const before = frameOf(detail);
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
    await expectResult(detail, edited);
  },
});

export const RunsEditedHtml = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    const html = '<p>書き換えた</p>';
    await replaceCode(detail, userEvent, { lang: 'html', code: '<p>書き' });
    await new Promise((resolve) => {
      setTimeout(resolve, 200);
    });
    const typedAt = performance.now();
    await replaceCode(detail, userEvent, { lang: 'html', code: html });

    await expectResult(detail, toSrcdoc({ ...demo, html }));
    // 打ち終えて0.5秒たつまでは、動かし直さない
    await expect(performance.now() - typedAt).toBeGreaterThanOrEqual(500);
    // 記事の js が探す要素を消したので、例の中で落ちる
    await expect(
      await detail.findByText(/^js 1 行目: TypeError/u),
    ).toBeVisible();
  },
});

export const KeepsNoticeWhileTyping = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await expectResult(detail, demoDocument);
    // 読み上げられるように、知らせの欄は、知らせが届く前から置いてある
    const log = detail.getByRole('log');
    await replaceCode(detail, userEvent, {
      lang: 'css',
      code: "@import 'https://example.com/a",
    });
    await within(log).findByText(/example\.com\/a）$/u);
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
  args: {
    src: toSrc({
      ...demo,
      js: `alert('例');
fetch('https://example.com/c.json').catch(() => {});
fetch(['https://example.com', 'd.json'].join('/')).catch(() => {});`,
    }),
  },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    const html = `${demo.html}<img alt="" src="https://example.com/a.png">`;
    await replaceCode(detail, userEvent, { lang: 'html', code: html });
    await detail.findByText(/a\.png）$/u);
    await replaceCode(detail, userEvent, {
      lang: 'css',
      code: `@import '/b.css'; @import 'https://example.com/a.css';
p { background: url('https://example.com/a.png'), url('https://example.com/c.json'); }`,
    });
    await detail.findByText(/a\.css）$/u);
    // 相対の URL は、書いた字と違う字で知らせに載る
    await detail.findByText(/\/b\.css）$/u);
    await detail.findByText(/^js: alert\(\)/u);
    await detail.findByText(/c\.json）$/u);
    // js で組み立てた URL は、コードのどこにも書いていない
    await detail.findByText(/d\.json）$/u);
    const frame = frameOf(detail);

    await replaceCode(detail, userEvent, { lang: 'css', code: demo.css });

    await waitFor(async () => {
      await expect(detail.queryByText(/a\.css）$/u)).toBeNull();
    });
    await expect(detail.queryByText(/\/b\.css）$/u)).toBeNull();
    // 例は読み直さないので、html と js の分は届き直さない。同じ URL を css にも書いていても残す
    await expect(frameOf(detail)).toBe(frame);
    await expect(detail.getByText(/a\.png）$/u)).toBeVisible();
    await expect(detail.getByText(/^js: alert\(\)/u)).toBeVisible();
    await expect(detail.getByText(/c\.json）$/u)).toBeVisible();
    await expect(detail.getByText(/d\.json）$/u)).toBeVisible();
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

export const ClosesOnPressOutside = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    const target = canvas.getByRole('dialog');
    const coords = { clientX: 0, clientY: 0 };

    await userEvent.pointer([
      { keys: '[MouseLeft>]', target, coords },
      { keys: '[/MouseLeft]', target, coords },
    ]);

    // 閉じたことを受け取らないと Dialog はすぐ開き直すので、中身が消えたことを見る
    await waitFor(async () => {
      await expect(detail.queryByRole('tablist')).toBeNull();
    });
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
    ).toStrictEqual(['html', 'css', 'js']);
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
    const detail = await openReadOnlyDetail(canvas, userEvent);

    await expect(detail.getByText('export default App;')).toBeVisible();
    await expectResult(detail, demoDocument);
  },
});

// pre の中で動くと、横のスクロールバーがコードの最後の行の下にしか出ない
export const ScrollsLongLineWithWholeCode = meta.story({
  globals: { viewport: { value: 'desktop' } },
  parameters: { vrt: { skip: true } },
  args: {
    // 記事の幅には収まり、結果と並べた半分の幅からはみ出す長さ
    children: (
      <CodeGroup>{renderBlock('tsx', `// ${'a'.repeat(100)}`)}</CodeGroup>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    const detail = await openReadOnlyDetail(canvas, userEvent);
    const line = detail.getByText(/^\/\/ a+$/u);

    line.scrollIntoView({ inline: 'end' });

    await expect(
      line.closest('.code-annotate-detail')?.scrollLeft,
    ).toBeGreaterThan(0);
  },
});

export const KeepsCopyButtonAboveTabs = meta.story({
  parameters: { vrt: { skip: true } },
  args: {
    children: (
      <CodeGroup>
        {renderBlock(
          'tsx',
          Array.from({ length: 40 }, (_, row) => `// ${row.toString()}`).join(
            '\n',
          ),
        )}
      </CodeGroup>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '広げて試す' }));
    const detail = within(
      await canvas.findByRole('dialog', { name: '動く例を広げて試す' }),
    );
    const copy = detail.getByRole('button', { name: 'コードをコピー' });

    await expectOnTop(copy);
    detail.getByText('// 39').scrollIntoView({ block: 'nearest' });
    await expectOnTop(copy);
  },
});

export const AlignsEditorButtonsWithTabs = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    const middleOf = (element: HTMLElement): number => {
      const { top, bottom } = element.getBoundingClientRect();
      return (top + bottom) / 2;
    };

    for (const tab of detail.getAllByRole('tab')) {
      await userEvent.click(tab);
      const panel = within(detail.getByRole('tabpanel'));
      for (const button of panel.getAllByRole('button')) {
        await expectOnTop(button);
        await expect(Math.abs(middleOf(button) - middleOf(tab))).toBeLessThan(
          1,
        );
      }
    }
  },
});

export const KeepsIndentOnEnter = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await replaceCode(detail, userEvent, { lang: 'css', code: '  p {' });

    await userEvent.keyboard('{Enter}');

    const field = detail.getByLabelText('css のコード');
    await expect(field).toHaveValue('  p {\n    ');
    // oxlint-disable-next-line typescript/no-deprecated -- userEvent のキー操作では、ブラウザの Undo が動かない
    document.execCommand('undo');
    await expect(field).toHaveValue('  p {\n');
    // 字下げを足すのは、改行したときだけ
    await userEvent.keyboard('a');
    await expect(field).toHaveValue('  p {\na');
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
    const box = detail.getByLabelText('css のコード').closest('.code-editor');

    await userEvent.keyboard('{End}');
    await expect(box?.scrollTop).toBeGreaterThan(1000);
    // 範囲を選んでいるあいだは、選び始めの行へ引き戻さない
    await userEvent.keyboard('{Control>}a{/Control}');
    await expect(box?.scrollTop).toBeGreaterThan(1000);
    await userEvent.keyboard('{Home}');
    // 最初の行の頭まで戻る（1行は 28px）
    await expect(box?.scrollTop).toBeLessThan(28);
    // 見えている行へ動かしても、欄は動かさない（1行は、改行を入れて5字）
    const top = box?.scrollTop;
    await userEvent.keyboard('{ArrowRight>75/}');
    await expect(box?.scrollTop).toBe(top);

    await expectResult(detail, demoDocument);
  },
});

export const PutsCaretOnPressedCode = meta.story({
  parameters: { vrt: { skip: true } },
  args: {
    children: (
      <CodeGroup>
        {renderBlock('css', demo.css, { mark: 'code-annotate-highlight' })}
      </CodeGroup>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await expectResult(detail, demoDocument);
    const field = detail.getByLabelText<HTMLTextAreaElement>('css のコード');
    const box = field.closest('.code-editor') as HTMLElement;
    // 字の無い所を押しても、欄に届く
    await waitFor(async () => {
      const { right, bottom } = box.getBoundingClientRect();
      await expect(document.elementFromPoint(right - 40, bottom - 40)).toBe(
        field,
      );
    });
    // 欄の字は透明でも、カーソルはまわりの字と同じ色で見せる
    await expect(getComputedStyle(field).caretColor).toBe(
      getComputedStyle(box).caretColor,
    );
    // 1.25rem の余白のあとに、注釈の印の幅（1.2em）を空ける
    await expect(field).toHaveStyle({ paddingInlineStart: '39.2px' });

    const marked = '  color: light-dark(#7c3aed, #a78bfa);';
    const added = `p { ${'color: red; '.repeat(8)}}`;
    const { length } = field.value;
    field.setRangeText(`\n${added}`.repeat(40), length, length);
    // 重ねた行が描き直される前に、欄が自分で広がる
    await expect(field.scrollHeight).toBe(field.clientHeight);
    field.dispatchEvent(new InputEvent('input', { bubbles: true }));

    // 欄の字は透明で、重ねた字とずれても画面に写らない。字の幅の差は行の終わりで、行の高さの差は下の行で大きくなる
    for (const text of [marked, added]) {
      const painted = (
        await detail.findAllByText(text.trim(), { selector: 'span' })
      ).at(-1) as HTMLElement;
      painted.scrollIntoView({ inline: 'end' });
      const last = new Range();
      last.setStart(painted.firstChild as Text, text.length - 1);
      last.setEnd(painted.firstChild as Text, text.length);
      await waitFor(async () => {
        const { left, top, height } = last.getBoundingClientRect();
        const caret = document.caretPositionFromPoint(
          left + 1,
          top + height / 2,
        );
        await expect(caret?.offsetNode).toBe(field);
        await expect(caret?.offset).toBe(
          field.value.lastIndexOf(text) + text.length - 1,
        );
      });
    }
    await expect(
      detail.getByText(marked.trim(), { selector: 'span' }).parentElement,
    ).toHaveClass('code-annotate-highlight');
  },
});

export const ShowsTypedTextWhileComposing = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await expectResult(detail, demoDocument);
    const field = detail.getByLabelText('html のコード');
    const painted = detail.getByText(demo.html, { selector: 'span' });

    await fireEvent.compositionUpdate(field, { data: 'に' });
    await expect(painted).not.toBeVisible();
    await expect(getComputedStyle(field).color).not.toBe('rgba(0, 0, 0, 0)');
    await fireEvent.compositionEnd(field);
    await expect(painted).toBeVisible();
    // Android は、英字でも変換のイベントを出す
    await fireEvent.compositionUpdate(field, { data: 'ab' });
    await expect(painted).toBeVisible();
  },
});

export const RunsEditedScriptOnRunnerPage = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await expectResult(detail, demoDocument);
    await replaceCode(detail, userEvent, {
      lang: 'js',
      code: "alert();\nthrow new Error('a');",
    });
    // html なら動かし直すまで待っても、書き換えただけでは動かさない
    await new Promise((resolve) => {
      setTimeout(resolve, 700);
    });
    await expectResult(detail, demoDocument);

    await userEvent.click(detail.getByRole('button', { name: /^実行/u }));

    await expect(await detail.findByText('js 2 行目: Error: a')).toBeVisible();
    await expect(
      detail.getByText('js: alert() は、この欄では使えません'),
    ).toBeVisible();
    await waitFor(async () => {
      const runner = frameOf(detail);
      await expect(runner).toBeVisible();
      await expect(runner).not.toHaveAttribute('srcdoc');
      await expect(runner).toHaveAttribute(
        'sandbox',
        'allow-scripts allow-forms allow-same-origin',
      );
      await expect(runner).not.toHaveAttribute('allow');
    });

    // 欄の字だけを戻しても、動いているのは書き換えた js のまま
    await replaceCode(detail, userEvent, { lang: 'js', code: demo.js });
    await userEvent.click(
      detail.getByRole('button', { name: '元のコードに戻す' }),
    );
    await expectResult(detail, demoDocument);
    await expect(detail.queryByText('js 2 行目: Error: a')).toBeNull();
  },
});

export const RunsEditedScriptByKey = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await expectResult(detail, demoDocument);
    const code = "throw new Error('あ');";
    await replaceCode(detail, userEvent, { lang: 'js', code });
    const press = (init: KeyboardEventInit): Promise<boolean> =>
      fireEvent.keyDown(detail.getByLabelText('js のコード'), {
        key: 'Enter',
        ...init,
      });

    // 改行のキーと、変換を確定するキーは、ブラウザに任せる
    await expect(await press({})).toBe(true);
    await expect(await press({ ctrlKey: true, isComposing: true })).toBe(true);
    await expectResult(detail, demoDocument);
    await expect(await press({ ctrlKey: true })).toBe(false);
    await expect(await detail.findByText('js 1 行目: Error: あ')).toBeVisible();

    await replaceCode(detail, userEvent, {
      lang: 'js',
      code: "throw new Error('い');",
    });
    await expect(await press({ metaKey: true })).toBe(false);
    await expect(await detail.findByText('js 1 行目: Error: い')).toBeVisible();
  },
});

const UNREADABLE =
  /^書き換えた JS に読めない所があるので、動かしていません。js 1 行目: SyntaxError/u;

export const KeepsResultOnUnreadableScript = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await expectResult(detail, demoDocument);
    const frame = frameOf(detail);

    await runScript(detail, userEvent, 'const = 1;');

    await expect(await detail.findByText(UNREADABLE)).toBeVisible();
    // 見えていた例を、最初から動かし直さない
    await expect(frameOf(detail)).toBe(frame);
    await replaceCode(detail, userEvent, {
      lang: 'css',
      code: "@import 'https://example.com/a.css';",
    });
    await expect(await detail.findByText(/a\.css）$/u)).toBeVisible();
    await userEvent.click(detail.getByRole('button', { name: 'やり直す' }));
    await waitFor(async () => {
      await expect(frame).not.toBeInTheDocument();
    });

    // html を直すと、元の js で動かし直す。欄の js の行とは書き分ける
    await replaceCode(detail, userEvent, { lang: 'html', code: '<p>次</p>' });
    await expect(
      await detail.findByText(/^今の結果の js 1 行目: TypeError/u),
    ).toBeVisible();
    // 書き換えた js が動いていない理由は残す
    await expect(detail.getByText(UNREADABLE)).toBeVisible();
  },
});

// 新しい結果に替わる前の操作を試せるように、用意ができた知らせを遅らせる
const slowArgs = {
  runnerUrl: toRunnerUrl(
    runnerPage(window.location.origin).html.replace(
      "tell({ type: 'k8o-runner:ready' });",
      "setTimeout(() => tell({ type: 'k8o-runner:ready' }), 1000);",
    ),
  ),
};

const expectSlowRunner = async (runnerUrl: string): Promise<void> => {
  // 実行ページの書き方が変わると、上の置き換えは何もせずに通ってしまう
  await expect(runnerUrl).not.toBe(
    toRunnerUrl(runnerPage(window.location.origin).html),
  );
};

export const RunsEditedHtmlOnUnreadableScript = meta.story({
  args: slowArgs,
  parameters: { vrt: { skip: true } },
  play: async ({ args, canvas, userEvent }) => {
    await expectSlowRunner(args.runnerUrl);
    const detail = await openDetail(canvas, userEvent);
    await runScript(
      detail,
      userEvent,
      "throw new Error(document.querySelector('p').textContent);",
    );
    await detail.findByText('js 1 行目: Error: HTML のまま', undefined, {
      timeout: 5000,
    });
    await replaceCode(detail, userEvent, { lang: 'js', code: 'const = 1;' });
    await replaceCode(detail, userEvent, { lang: 'html', code: '<p>次</p>' });
    await waitFor(async () => {
      await expect(detail.getAllByTitle('message の結果')).toHaveLength(2);
    });

    // 新しい html の結果が見える前に、html の欄から実行する
    await userEvent.keyboard('{Control>}{Enter}{/Control}');

    // 新しい html は、最後に動いた js で動かす
    await expect(
      await detail.findByText('今の結果の js 1 行目: Error: 次', undefined, {
        timeout: 5000,
      }),
    ).toBeVisible();
    await expect(detail.getByText(UNREADABLE)).toBeVisible();
  },
});

export const IgnoresLateNoticeOfRemovedCss = meta.story({
  parameters: { vrt: { skip: true } },
  args: slowArgs,
  play: async ({ args, canvas, userEvent }) => {
    await expectSlowRunner(args.runnerUrl);
    const detail = await openDetail(canvas, userEvent);
    await expectResult(detail, demoDocument);
    await replaceCode(detail, userEvent, {
      lang: 'css',
      code: "@import 'https://example.com/a.css';",
    });
    await detail.findByText(/a\.css）$/u);
    await runScript(
      detail,
      userEvent,
      "setTimeout(() => { throw new Error('動いた'); }, 100);",
    );
    await replaceCode(detail, userEvent, { lang: 'css', code: demo.css });
    // 一度出ても、次の知らせが届くと消えるので、出た字をすべて見る
    const log = detail.getByRole('log');
    const shown: string[] = [];
    const observer = new MutationObserver(() => {
      shown.push(log.textContent);
    });
    observer.observe(log, { childList: true, subtree: true });

    await detail.findByText('js 1 行目: Error: 動いた', undefined, {
      timeout: 5000,
    });

    observer.disconnect();
    await expect(shown.join('\n')).not.toContain('a.css');
  },
});

export const KeepsRunningScriptWhileEditing = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    await runScript(
      detail,
      userEvent,
      "throw new Error(document.querySelector('p').textContent);",
    );
    await detail.findByText('js 1 行目: Error: HTML のまま');
    await runScript(detail, userEvent, 'const = 1;');
    await detail.findByText(UNREADABLE);
    await replaceCode(detail, userEvent, {
      lang: 'js',
      code: "throw new Error('実行していない');",
    });

    // html の書き換えも、やり直しも、最後に動いた js で動かす
    await replaceCode(detail, userEvent, { lang: 'html', code: '<p>次</p>' });
    const error = '今の結果の js 1 行目: Error: 次';
    await expect(await detail.findByText(error)).toBeVisible();
    await userEvent.click(detail.getByRole('button', { name: 'やり直す' }));
    await waitFor(async () => {
      await expect(detail.queryByText(error)).toBeNull();
    });
    await expect(await detail.findByText(error)).toBeVisible();
    await expect(detail.getByText(UNREADABLE)).toBeVisible();

    await runScript(detail, userEvent, "throw new Error('直した');");
    await expect(
      await detail.findByText('js 1 行目: Error: 直した'),
    ).toBeVisible();
    await expect(detail.queryByText(UNREADABLE)).toBeNull();
  },
});

export const DropsNoticeOnRestoredScript = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    const running = "throw new Error('a');";
    await runScript(detail, userEvent, running);
    await detail.findByText('js 1 行目: Error: a');

    await runScript(detail, userEvent, 'const = 1;');
    await detail.findByText(UNREADABLE);
    await replaceCode(detail, userEvent, { lang: 'js', code: running });
    await expect(detail.queryByText(UNREADABLE)).toBeNull();

    await runScript(detail, userEvent, 'const = 1;');
    await detail.findByText(UNREADABLE);
    await replaceCode(detail, userEvent, { lang: 'js', code: demo.js });
    await expect(detail.queryByText(UNREADABLE)).toBeNull();
    // 元の字に戻してから書き始めたコードに、前の案内を出さない
    await userEvent.keyboard(' ');
    await expect(detail.queryByText(UNREADABLE)).toBeNull();
  },
});

export const DoesNotRunEditedScriptOnReopen = meta.story({
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    const js = "throw new Error('a');";
    await runScript(detail, userEvent, js);
    await detail.findByText('js 1 行目: Error: a');
    await closeDetail(canvas, detail, userEvent);

    const reopened = await openDetail(canvas, userEvent);

    await expect(reopened.getByLabelText('js のコード')).toHaveValue(js);
    await expectResult(reopened, demoDocument);
    const guide =
      '今の結果は、書き換えた JS を使っていません。js の欄の「実行」を押すと動かします。';
    await expect(reopened.getByText(guide)).toBeVisible();

    await runScript(reopened, userEvent, js);

    await expect(reopened.queryByText(guide)).toBeNull();
    await expect(
      await reopened.findByText('js 1 行目: Error: a'),
    ).toBeVisible();
  },
});

export const StopsEndlessScript = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);

    await runScript(
      detail,
      userEvent,
      'setTimeout(() => { while (true) {} });',
    );

    await expect(
      await detail.findByText(
        'js 1 行目: 1秒たっても終わらないので、JS を止めました。もう一度実行するまで動きません。',
        undefined,
        { timeout: 5000 },
      ),
    ).toBeVisible();
  },
});

export const SwitchesTabsWithoutViewTransition = meta.story({
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole('tab', { name: 'css' });

    await userEvent.click(tab);

    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(document.activeViewTransition).toBeNull();
  },
});

// view transition が動く間は dialog が描かれず、下の記事が見える
export const CopiesWithoutViewTransition = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    spyOn(navigator.clipboard, 'write').mockResolvedValue();
    const start = spyOn(document, 'startViewTransition');

    await userEvent.click(
      detail.getByRole('button', { name: 'コードをコピー' }),
    );

    await expect(await detail.findByText('コピーしました')).toBeInTheDocument();
    await expect(start).not.toHaveBeenCalled();
  },
});

// 「固まる」と書いた js が届くと、返事をしない実行ページ
const stuckArgs = {
  runnerUrl: toRunnerUrl(`<script>
addEventListener('message', ({ data }) => {
  if (data.document?.includes('${encodeURIComponent('固まる')}') === false) {
    parent.postMessage({ type: 'k8o-demo:ready' }, '*');
  }
});
parent.postMessage({ type: 'k8o-runner:ready' }, '*');
</script>`),
};

// 失敗したあとの待ち（11秒）は、時計に任せず、Story が終わらせる
const rest = { end: (): void => {} };

const holdRest = (): void => {
  const schedule = window.setTimeout.bind(window);
  const hold = (
    handler: () => void,
    ms?: number,
    ...args: unknown[]
  ): number => {
    if (ms !== 11_000) return schedule(handler, ms, ...args);
    rest.end = handler;
    return 0;
  };
  spyOn(window, 'setTimeout').mockImplementation(
    hold as typeof window.setTimeout,
  );
};

export const RemovesStuckRunnerPage = meta.story({
  args: stuckArgs,
  beforeEach: holdRest,
  play: async ({ canvas, userEvent }) => {
    const detail = await openDetail(canvas, userEvent);
    const html = '<p class="message">書き換えた</p>';
    await replaceCode(detail, userEvent, { lang: 'html', code: html });
    const regions = detail.getAllByRole('status');
    const js = "'固まる';";
    await runScript(detail, userEvent, js);

    const reason = await detail.findByText(
      /^JS から返事が無いので/u,
      undefined,
      { timeout: 5000 },
    );
    const guide = detail.getByText('10秒ほど待つと、また実行できます。');
    await expect(reason).toBeVisible();
    await expect(guide).toBeVisible();
    // 読み上げられるように、先に置いてあった欄に出す。待ちが終わっても、理由は読み直させない
    await expect(regions).toContain(reason.parentElement);
    await expect(regions).toContain(guide.parentElement);
    await expect(guide.parentElement).not.toBe(reason.parentElement);
    await expect(
      detail.getByRole('button', { name: /^実行/u }),
    ).toHaveAttribute('aria-disabled', 'true');
    const field = detail.getByLabelText('js のコード');
    await expect(field).toHaveValue(js);
    const edited = toSrcdoc({ ...demo, html });
    await expectResult(detail, edited);
    // 待ちのあいだは、キーでも実行しない
    await fireEvent.keyDown(field, { key: 'Enter', ctrlKey: true });
    await expectResult(detail, edited);
  },
});

export const RunsAgainAfterRest = meta.story({
  args: stuckArgs,
  parameters: { vrt: { skip: true } },
  beforeEach: holdRest,
  play: async ({ canvas, userEvent }) => {
    const first = await openDetail(canvas, userEvent);
    await runScript(first, userEvent, "'固まる';");
    await first.findByText(/^JS から返事が無いので/u, undefined, {
      timeout: 5000,
    });
    await userEvent.click(
      first.getByRole('button', { name: '元のコードに戻す' }),
    );
    await expect(first.queryByText(/^JS から返事が無いので/u)).toBeNull();
    await closeDetail(canvas, first, userEvent);

    // 固まったページは、広げた画面を閉じても残るので、広げ直しても待たせる
    const detail = await openDetail(canvas, userEvent);
    await replaceCode(detail, userEvent, { lang: 'js', code: "'直した';" });
    const guide = '10秒ほど待つと、また実行できます。';
    await expect(detail.getByText(guide)).toBeVisible();
    const button = detail.getByRole('button', { name: /^実行/u });
    await expect(button).toHaveAttribute('aria-disabled', 'true');

    rest.end();

    await waitFor(async () => {
      await expect(detail.queryByText(guide)).toBeNull();
    });
    await userEvent.click(button);
    await waitFor(async () => {
      const runner = frameOf(detail);
      await expect(runner).toBeVisible();
      await expect(runner).not.toHaveAttribute('srcdoc');
    });
  },
});
