import type { Spec, UIElement } from '@json-render/core';
import { catalog } from '@k8ordo/ui/catalog';

// spec を @k8ordo/ui の実 API に沿った TSX へ機械変換する。壁打ちの成果物を
// 実プロジェクトへ持ち出すためのスキャフォールドで、対応表は
// @k8ordo/ui/catalog/render の描画（renderers）を正とする。
// フォーム値の state 配線・動的値（$state 等）・操作（on）は移植先で行う前提。

const ICON_NAMES: ReadonlySet<string> = new Set(
  catalog.Icon.props.shape.name.options,
);

// catalog の Icon.name → @k8ordo/ui/icons のコンポーネント名。名前は kebab-case から
// 機械的に決まる（eye-closed は EyeClosedIcon）。catalog に無い名前には返さない
export const iconComponentOf = (name: string): string | undefined =>
  ICON_NAMES.has(name)
    ? `${name
        .split('-')
        .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
        .join('')}Icon`
    : undefined;

// Card の size → 内側パディングの --spacing 倍率（renderers の CARD_PADDING_CLASS と同じ対応）。
export const CARD_PADDING: Record<string, number> = {
  sm: 4,
  md: 6,
  lg: 8,
};

// 移植先に Tailwind を仮定せず、renderers が CSS Modules で当てているのと同じ
// 見た目を @k8ordo/ui のトークンで書いた inline style にする。
const cardPaddingStyle = (spacing: number): string =>
  `{{ padding: 'calc(var(--spacing) * ${spacing.toString()})' }}`;

// renderers が FormControl に渡す prop（drawField と同じ対応）。残りは renderInput の中の入力欄に渡す
export const FORM_CONTROL_PROPS: ReadonlySet<string> = new Set([
  'label',
  'helpText',
  'disabled',
  'required',
]);

// renderers が FormControl の renderInput で描く入力欄。値はその入力欄が自分でグループになるか
// （labelAs="group" で見出しを描くか）
export const FORM_CONTROL_FIELDS = {
  TextField: false,
  Textarea: false,
  PasswordInput: false,
  NumberField: false,
  Slider: false,
  Select: false,
  Radio: true,
  RadioCard: true,
  CheckboxCard: true,
  CheckboxGroup: true,
} as const;

const TEXT_INPUT_PROPS = [
  'label',
  'helpText',
  'disabled',
  'name',
  'placeholder',
  'defaultValue',
  'invalid',
  'required',
] as const;
const NUMBER_INPUT_PROPS = [
  'label',
  'helpText',
  'disabled',
  'name',
  'defaultValue',
  'min',
  'max',
  'step',
  'invalid',
] as const;
const OPTION_INPUT_PROPS = [
  'label',
  'helpText',
  'disabled',
  'name',
  'options',
  'defaultValue',
  'invalid',
  'required',
] as const;

// emitElement が attrs() でそのまま JSX 属性へ変換する prop。
// catalog に無い prop の混入は spec-to-tsx.test.ts のドリフト検知テストが照合する。
export const CONVERTED_PROPS = {
  Stack: ['direction', 'gap', 'padding', 'align', 'justify'],
  Grid: ['cols', 'minItemSize', 'gap'],
  Card: ['variant', 'width', 'href'],
  Button: ['color', 'variant', 'size', 'width', 'href'],
  Heading: ['level', 'lineClamp'],
  Badge: ['label', 'tone', 'variant', 'size'],
  Alert: ['tone', 'message'],
  Spinner: ['label', 'size'],
  Separator: ['orientation', 'color'],
  Skeleton: ['shape', 'size', 'animate'],
  Progress: ['value', 'max', 'min', 'label'],
  Avatar: ['name', 'src', 'alt', 'fallback', 'size'],
  Anchor: ['href', 'openInNewTab'],
  Code: ['previewColors'],
  Icon: ['size'],
  IconButton: ['label', 'color', 'size', 'variant'],
  TextField: [...TEXT_INPUT_PROPS, 'readOnly', 'type'],
  Textarea: [...TEXT_INPUT_PROPS, 'readOnly', 'rows', 'autoResize'],
  PasswordInput: TEXT_INPUT_PROPS,
  NumberField: [...NUMBER_INPUT_PROPS, 'required'],
  Slider: NUMBER_INPUT_PROPS,
  Checkbox: [
    'label',
    'name',
    'defaultChecked',
    'disabled',
    'helpText',
    'required',
  ],
  Switch: [
    'label',
    'name',
    'defaultChecked',
    'disabled',
    'invalid',
    'required',
    'helpText',
  ],
  Radio: [
    'label',
    'helpText',
    'disabled',
    'name',
    'options',
    'defaultValue',
    'required',
  ],
  RadioCard: OPTION_INPUT_PROPS,
  CheckboxCard: OPTION_INPUT_PROPS,
  CheckboxGroup: [
    'label',
    'helpText',
    'name',
    'options',
    'defaultValue',
    'required',
  ],
  Select: [...OPTION_INPUT_PROPS, 'placeholder'],
  Form: [],
} as const satisfies Record<string, readonly string[]>;

// catalog にはあるが attrs() では出さない prop。JSX 属性以外の形へ変換するもの。
// CONVERTED_PROPS との和が catalog の prop 全体を覆うことをテストが照合するので、
// @k8ordo/ui が prop を増やしたらどちらかに足すまでテストが赤くなる。
export const EXCLUDED_PROPS = {
  // 内側 div の padding へ
  Card: ['size'],
  // 子テキストへ
  Button: ['label'],
  // 子テキストへ
  Heading: ['label'],
  Anchor: ['label'],
  Code: ['code'],
  // アイコンコンポーネント名へ（iconComponentOf）
  Icon: ['name'],
  IconButton: ['icon'],
} as const satisfies Partial<
  Record<keyof typeof CONVERTED_PROPS, readonly string[]>
>;

type Ctx = {
  spec: Spec;
  imports: Set<string>;
  iconImports: Set<string>;
  notes: Set<string>;
};

// $state / $cond / $template / $bindState / $item 等の動的値か。
const isDynamicValue = (value: unknown): boolean =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.keys(value).some((key) => key.startsWith('$'));

const dynamicValueNote = (name: string): string =>
  `${name} に動的値（$state 等）が使われていたため省略した。移植先で配線すること。`;

// コメントには、モデルが書いた部品やアイコンの名前と props がそのまま入る。*/ はブロックのコメントを、改行は
// 行のコメントを閉じて残りをコードにするので、どちらも文字の並びとしては残さない（JSON の値は変わらない）
const commentText = (text: string): string =>
  text
    .replaceAll('*/', String.raw`*\/`)
    .replaceAll('\n', String.raw`\n`)
    .replaceAll('\r', String.raw`\r`)
    .replaceAll('\u2028', String.raw`\u2028`)
    .replaceAll('\u2029', String.raw`\u2029`);

const todoComment = (text: string): string =>
  `{/* TODO: ${commentText(text)} */}`;

const escapeText = (text: string): string =>
  /[<>{}]/u.test(text) ? `{${JSON.stringify(text)}}` : text;

const escapeAttrString = (text: string): string =>
  text.includes('"') ? `{${JSON.stringify(text)}}` : `"${text}"`;

// 1 属性ぶんの文字列を作る。undefined と動的値は null（=属性を出さない）。
const attr = (name: string, value: unknown, ctx: Ctx): string | null => {
  if (value === undefined) {
    return null;
  }
  if (isDynamicValue(value)) {
    ctx.notes.add(dynamicValueNote(name));
    return null;
  }
  if (value === true) {
    return name;
  }
  if (typeof value === 'string') {
    return `${name}=${escapeAttrString(value)}`;
  }
  return `${name}={${JSON.stringify(value)}}`;
};

const attrs = (
  el: UIElement,
  names: readonly string[],
  ctx: Ctx,
  overrides: Record<string, unknown> = {},
): string => {
  const parts: string[] = [];
  for (const name of names) {
    const rendered = attr(name, overrides[name] ?? el.props[name], ctx);
    if (rendered !== null) {
      parts.push(rendered);
    }
  }
  return parts.length === 0 ? '' : ` ${parts.join(' ')}`;
};

const indentLines = (lines: string[], depth: number): string[] =>
  lines.map((line) => (line === '' ? line : `${'  '.repeat(depth)}${line}`));

// テキストとして JSX の子に埋め込む prop。動的値なら省略して NOTE を残す。
const textProp = (el: UIElement, name: string, ctx: Ctx): string => {
  const value = el.props[name];
  if (typeof value === 'string') {
    return value;
  }
  if (isDynamicValue(value)) {
    ctx.notes.add(dynamicValueNote(name));
  }
  return '';
};

// 子要素キー列を TSX 行へ。存在しないキーは無視する。
const emitChildren = (el: UIElement, ctx: Ctx): string[] => {
  const lines: string[] = [];
  for (const key of el.children ?? []) {
    const child = ctx.spec.elements[key];
    if (child !== undefined) {
      lines.push(...emitElement(child, ctx));
    }
  }
  return lines;
};

const wrap = (open: string, children: string[], close: string): string[] =>
  children.length === 0
    ? [open.replace(/>$/u, ' />')]
    : [open, ...indentLines(children, 1), close];

type FormControlField = keyof typeof FORM_CONTROL_FIELDS;

const isFormControlField = (type: string): type is FormControlField =>
  type in FORM_CONTROL_FIELDS;

// renderers の drawField と同じく、label・helpText・disabled を FormControl に、残りを renderInput の中の
// 入力欄に渡す。入力欄の名前は、FormControl が renderInput に渡す id や aria-labelledby で付く
const emitFormControlField = (
  el: UIElement,
  component: FormControlField,
  ctx: Ctx,
): string[] => {
  ctx.imports.add('FormControl');
  ctx.imports.add(component);
  const names: readonly string[] = CONVERTED_PROPS[component];
  const controlAttrs = attrs(
    el,
    names.filter((name) => FORM_CONTROL_PROPS.has(name)),
    ctx,
  );
  const inputAttrs = attrs(
    el,
    names.filter((name) => !FORM_CONTROL_PROPS.has(name)),
    ctx,
  );
  const labelAs = FORM_CONTROL_FIELDS[component] ? ' labelAs="group"' : '';
  return [
    `<FormControl${controlAttrs}${labelAs}`,
    '  renderInput={(props) => (',
    `    <${component} {...props}${inputAttrs} />`,
    '  )}',
    '/>',
  ];
};

const emitElement = (el: UIElement, ctx: Ctx): string[] => {
  // 表示条件・繰り返し・操作は TSX へ機械変換しない（挙動の移植は手動）。
  if (el.visible !== undefined || el.repeat !== undefined) {
    ctx.notes.add(
      'visible / repeat を持つ要素があった。条件表示・繰り返しは移植先で実装すること。',
    );
  }
  if (el.on !== undefined) {
    ctx.notes.add(
      'on を持つ要素があった。押したときの動きは移植先で実装すること。',
    );
  }
  if (isFormControlField(el.type)) {
    return emitFormControlField(el, el.type, ctx);
  }
  switch (el.type) {
    case 'Stack':
    case 'Grid':
    case 'Form': {
      ctx.imports.add(el.type);
      return wrap(
        `<${el.type}${attrs(el, CONVERTED_PROPS[el.type], ctx)}>`,
        emitChildren(el, ctx),
        `</${el.type}>`,
      );
    }
    case 'Card': {
      ctx.imports.add('Card');
      const size =
        typeof el.props['size'] === 'string' ? el.props['size'] : 'md';
      const padding = CARD_PADDING[size] ?? 6;
      return wrap(
        `<Card${attrs(el, CONVERTED_PROPS.Card, ctx)}>`,
        wrap(
          `<div style=${cardPaddingStyle(padding)}>`,
          emitChildren(el, ctx),
          '</div>',
        ),
        '</Card>',
      );
    }
    case 'Button': {
      ctx.imports.add('Button');
      return [
        `<Button${attrs(el, CONVERTED_PROPS.Button, ctx)}>${escapeText(textProp(el, 'label', ctx))}</Button>`,
      ];
    }
    case 'Heading': {
      ctx.imports.add('Heading');
      const level =
        typeof el.props['level'] === 'string' ? el.props['level'] : 'h2';
      return [
        `<Heading${attrs(el, CONVERTED_PROPS.Heading, ctx, { level })}>${escapeText(textProp(el, 'label', ctx))}</Heading>`,
      ];
    }
    case 'Badge':
    case 'Alert':
    case 'Spinner':
    case 'Separator':
    case 'Skeleton':
    case 'Progress':
    case 'Avatar':
    case 'Checkbox':
    case 'Switch': {
      ctx.imports.add(el.type);
      return [`<${el.type}${attrs(el, CONVERTED_PROPS[el.type], ctx)} />`];
    }
    case 'Anchor': {
      ctx.imports.add('Anchor');
      return [
        `<Anchor${attrs(el, CONVERTED_PROPS.Anchor, ctx)}>${escapeText(textProp(el, 'label', ctx))}</Anchor>`,
      ];
    }
    case 'Code': {
      ctx.imports.add('Code');
      return [
        `<Code${attrs(el, CONVERTED_PROPS.Code, ctx)}>{${JSON.stringify(textProp(el, 'code', ctx))}}</Code>`,
      ];
    }
    case 'Icon': {
      const name = textProp(el, 'name', ctx);
      const component = iconComponentOf(name);
      if (component === undefined) {
        ctx.notes.add(`未知のアイコン名: ${name}`);
        return [todoComment(`Icon(${name})`)];
      }
      ctx.iconImports.add(component);
      return [`<${component}${attrs(el, CONVERTED_PROPS.Icon, ctx)} />`];
    }
    case 'IconButton': {
      const icon = textProp(el, 'icon', ctx);
      const component = iconComponentOf(icon);
      ctx.imports.add('IconButton');
      const iconSize = attr('size', el.props['size'] ?? 'md', ctx);
      const iconJsx =
        component === undefined
          ? todoComment(`Icon(${icon})`)
          : `<${[component, iconSize].filter((part) => part !== null).join(' ')} />`;
      if (component !== undefined) {
        ctx.iconImports.add(component);
      }
      return wrap(
        `<IconButton${attrs(el, CONVERTED_PROPS.IconButton, ctx)}>`,
        [iconJsx],
        '</IconButton>',
      );
    }
    default: {
      // 複合コンポーネント（Tabs / Table / Dialog 等）は API の組み立てが必要なため
      // 機械変換しない。props を残して手動移植の手がかりにする。
      ctx.notes.add(`${el.type} は手動で移植すること。`);
      return [
        todoComment(`${el.type} props=${JSON.stringify(el.props)}`),
        ...emitChildren(el, ctx),
      ];
    }
  }
};

export const specToTsx = (spec: Spec): string => {
  const ctx: Ctx = {
    spec,
    imports: new Set(),
    iconImports: new Set(),
    notes: new Set(),
  };
  const root = spec.elements[spec.root];
  const body = root === undefined ? [] : emitElement(root, ctx);
  const sorted = (names: ReadonlySet<string>): string[] =>
    [...names].toSorted((a, b) => a.localeCompare(b));
  const importNames = sorted(ctx.imports);
  const iconImportNames = sorted(ctx.iconImports);

  const lines: string[] = [];
  if (ctx.notes.size > 0) {
    lines.push(
      ...[...ctx.notes].map((note) => `// NOTE: ${commentText(note)}`),
      '',
    );
  }
  if (importNames.length > 0) {
    lines.push(`import { ${importNames.join(', ')} } from '@k8ordo/ui';`);
  }
  if (iconImportNames.length > 0) {
    lines.push(
      `import { ${iconImportNames.join(', ')} } from '@k8ordo/ui/icons';`,
    );
  }
  if (importNames.length + iconImportNames.length > 0) {
    lines.push('');
  }
  lines.push(
    'export default function Preview() {',
    '  return (',
    ...indentLines(body, 2),
    '  );',
    '}',
  );
  return `${lines.join('\n')}\n`;
};
