import { Fragment, useState } from 'react';
import type { FC, InputEvent, SyntheticEvent } from 'react';

import { paintLines } from './paint-lines.ts';
import type { CodeLine } from './paint-lines.ts';

export type { CodeLine } from './paint-lines.ts';

// 改行はブラウザに任せ、字下げだけをあとから足す。改行ごと差し込むと、Chromium は欄の外に出たカーソルを追いかけない
const keepIndent = ({
  currentTarget: { value, selectionStart },
  nativeEvent: { inputType },
}: InputEvent<HTMLTextAreaElement>): void => {
  if (inputType !== 'insertLineBreak') return;
  const line = value.slice(0, selectionStart).split('\n').at(-2) ?? '';
  const indent = /^[ \t]*/u.exec(line)?.[0] ?? '';
  const deeper = /[{([]$/u.test(line.trimEnd()) ? '  ' : '';
  if (indent + deeper === '') return;
  // oxlint-disable-next-line typescript/no-deprecated -- 値を代入するとブラウザの Undo の履歴が消えるので、入力として差し込む
  document.execCommand('insertText', false, indent + deeper);
};

// Firefox は、いちばん下や上へ鍵で動かしたカーソルを textarea の中でしか追いかけず、欄を囲む箱を動かさない。
// マウスで動かしたカーソルは、もう見えている
const revealCaret = ({
  currentTarget: { value, selectionStart, selectionEnd, nextElementSibling },
  nativeEvent,
}: SyntheticEvent<HTMLTextAreaElement>): void => {
  if (nativeEvent instanceof MouseEvent || selectionStart !== selectionEnd) {
    return;
  }
  const row = value.slice(0, selectionStart).split('\n').length - 1;
  const lines = nextElementSibling?.querySelectorAll('.code-editor-line');
  lines?.[row]?.scrollIntoView({ block: 'nearest' });
};

type Props = {
  label: string;
  placeholder: string;
  code: string;
  // 書き換える前のコード。色と行の印はここから写す
  original: readonly CodeLine[];
  isReadOnly: boolean;
  onChange: (code: string) => void;
  // ⌘/Ctrl + Enter を押したとき
  onSubmit: () => void;
};

// 高さは、囲む箱（display: grid）いっぱいに伸びる。字の無い所を押しても入力できるように、箱の高さは使う側が決める。
// 長いコードでは箱より大きくなり、欄に付けた枠は縁が隠れるので、フォーカスの枠も使う側が箱に付ける
export const CodeEditor: FC<Props> = ({
  label,
  placeholder,
  code,
  original,
  isReadOnly,
  onChange,
  onSubmit,
}) => {
  const [isComposing, setIsComposing] = useState(false);
  return (
    <div className="code-editor" data-composing={isComposing ? '' : undefined}>
      <textarea
        aria-label={label}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        className="code-editor-input"
        onChange={(event) => {
          onChange(event.currentTarget.value);
        }}
        onCompositionEnd={() => {
          setIsComposing(false);
        }}
        // Android は英字でも変換のイベントを出すので、ASCII だけのときは切り替えない
        onCompositionUpdate={(event) => {
          setIsComposing(/\P{ASCII}/u.test(event.data));
        }}
        onInput={keepIndent}
        onKeyDown={(event) => {
          if (
            event.key !== 'Enter' ||
            !(event.metaKey || event.ctrlKey) ||
            event.nativeEvent.isComposing
          ) {
            return;
          }
          event.preventDefault();
          onSubmit();
        }}
        onSelect={revealCaret}
        placeholder={placeholder}
        readOnly={isReadOnly}
        spellCheck={false}
        value={code}
        wrap="off"
      />
      {/* ページの翻訳は textarea の字を替えないので、敷いた字だけが訳されると、下の字とずれる */}
      <pre className="code-editor-paint" inert translate="no">
        <code>
          {paintLines(code, original).map(({ className, tokens }, index) => (
            // oxlint-disable-next-line react/no-array-index-key -- 行には順番のほかの名前が無く、state も持たない
            <Fragment key={index}>
              <span
                className={['code-editor-line', className].join(' ').trimEnd()}
              >
                {tokens.map(({ content, style }, at) => (
                  // oxlint-disable-next-line react/no-array-index-key -- 断片にも順番のほかの名前が無い
                  <span key={at} style={style}>
                    {content}
                  </span>
                ))}
              </span>
              {'\n'}
            </Fragment>
          ))}
        </code>
      </pre>
    </div>
  );
};
