import { globSync, readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';

import type { Spec } from '@json-render/core';
import * as ui from '@k8ordo/ui';
import { catalog, isCatalogName } from '@k8ordo/ui/catalog';
import type { AnyCatalogEntry } from '@k8ordo/ui/catalog';
import { rendererOf } from '@k8ordo/ui/catalog/render';
import * as icons from '@k8ordo/ui/icons';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import {
  CARD_PADDING,
  CONVERTED_PROPS,
  EXCLUDED_PROPS,
  FORM_CONTROL_FIELDS,
  FORM_CONTROL_PROPS,
  iconComponentOf,
  specToTsx,
} from './spec-to-tsx';

type Rendered = ReactElement<Record<string, unknown>>;

// renderers の描画関数をそのまま呼び、実際に描かれる要素を取り出す。手書きの
// 対応表を renderers のソースの写しではなく描画結果と突き合わせるため。
const renderWidget = (
  type: string,
  props: Record<string, unknown>,
): Rendered => {
  if (!isCatalogName(type)) {
    throw new Error(`catalog に ${type} が無い`);
  }
  const entry: AnyCatalogEntry = catalog[type];
  const rendered = rendererOf(type)({
    props,
    children: [],
    value: entry.value?.initial(props),
    setValue: () => undefined,
  });
  if (typeof rendered !== 'object' || rendered === null) {
    throw new Error(`${type} が要素を描かなかった`);
  }
  // 描画の戻り値は ReactNode で、ここまでで要素に絞った
  return rendered as Rendered;
};

const exportedComponents: Record<string, unknown> = ui;
const exportedIcons: Record<string, unknown> = icons;

const renderedIconComponent = (iconName: string): unknown =>
  renderWidget('Icon', { name: iconName }).type;

// renderers の Card は children を padding つきの div で包む。その className は
// CSS Modules のハッシュなので、同梱の CSS から padding の --spacing 倍率を読み、
// CARD_PADDING の倍率と突き合わせる。dist の CSS は exports に無いため、
// ファイルとして読む
const renderedCardClassName = (size: string): string => {
  const inner = renderWidget('Card', { size }).props as {
    children: ReactElement<{ className: string }>;
  };
  return inner.children.props.className;
};

const uiDistDir = realpathSync(
  resolve(import.meta.dirname, '../../../../node_modules/@k8ordo/ui/dist'),
);
const uiCss = globSync('**/*.css', { cwd: uiDistDir })
  .map((file) => readFileSync(join(uiDistDir, file), 'utf8'))
  .join('\n');

const paddingSpacingOf = (className: string): number | null => {
  const match = new RegExp(
    `\\.${className}\\s*\\{[^}]*padding:\\s*calc\\(var\\(--spacing\\)\\s*\\*\\s*(\\d+)\\)`,
    'u',
  ).exec(uiCss);
  return match?.[1] === undefined ? null : Number(match[1]);
};

// catalog のコンポーネント名 → prop 名。手書きの対応表と突き合わせる正の側。
const CATALOG_PROP_KEYS: Record<string, readonly string[]> = Object.fromEntries(
  Object.entries(catalog).map(([name, entry]) => [
    name,
    Object.keys(entry.props.shape),
  ]),
);

const convertedProps: Record<string, readonly string[]> = CONVERTED_PROPS;
const excludedProps: Record<string, readonly string[]> = EXCLUDED_PROPS;
const formControlFields: Record<string, boolean> = FORM_CONTROL_FIELDS;

const convertedCases = Object.keys(convertedProps).map((name) => ({
  name,
  catalogKeys: CATALOG_PROP_KEYS[name] ?? [],
  converted: convertedProps[name] ?? [],
  declared: new Set([
    ...(convertedProps[name] ?? []),
    ...(excludedProps[name] ?? []),
  ]),
}));

const excludedCases = Object.keys(excludedProps).map((name) => ({
  name,
  catalogKeys: CATALOG_PROP_KEYS[name] ?? [],
  converted: convertedProps[name] ?? [],
  excluded: excludedProps[name] ?? [],
}));

const unknownConvertedComponents = Object.keys(convertedProps).filter(
  (name) => !(name in CATALOG_PROP_KEYS),
);

const orphanExcludedComponents = Object.keys(excludedProps).filter(
  (name) => !(name in convertedProps),
);

// 入力欄に書ける prop の値。defaultValue は描画が value に替えるので入れない
const FIELD_PROP_SAMPLES: Record<string, unknown> = {
  name: 'field',
  label: 'ラベル',
  helpText: '補足',
  disabled: true,
  placeholder: '例',
  invalid: true,
  readOnly: true,
  type: 'email',
  rows: 3,
  autoResize: true,
  min: 1,
  max: 9,
  step: 2,
  options: [{ value: 'a', label: 'A' }],
};

const fieldPropsOf = (name: string): Record<string, unknown> =>
  Object.fromEntries(
    (CATALOG_PROP_KEYS[name] ?? []).flatMap((key) =>
      key in FIELD_PROP_SAMPLES ? [[key, FIELD_PROP_SAMPLES[key]]] : [],
    ),
  );

const FIELD_WIRING = {
  id: 'field-id',
  'aria-describedby': undefined,
  'aria-labelledby': 'field-label',
  disabled: true,
  invalid: false,
  required: false,
};

const renderedInputOf = (control: Rendered): Rendered => {
  const { renderInput } = control.props as {
    renderInput: (wiring: typeof FIELD_WIRING) => Rendered;
  };
  return renderInput(FIELD_WIRING);
};

const isField = (name: string): boolean => {
  if (!isCatalogName(name)) {
    return false;
  }
  const entry: AnyCatalogEntry = catalog[name];
  return entry.value !== undefined;
};

const fieldCases = Object.keys(convertedProps)
  .filter(isField)
  .map((name) => ({ name, wrapped: name in formControlFields }));

// FormControl が renderInput に渡す束（FIELD_WIRING）にもある prop は、FormControl が受けたうえで入力欄にも届く
const reachesInput = (key: string): boolean =>
  !FORM_CONTROL_PROPS.has(key) || key in FIELD_WIRING;

const formControlCases = Object.entries(formControlFields).map(
  ([name, group]) => {
    const props = fieldPropsOf(name);
    const written = Object.keys(props);
    return {
      name,
      labelAs: group ? 'group' : 'label',
      props,
      written,
      controlKeys: written.filter((key) => FORM_CONTROL_PROPS.has(key)),
      inputKeys: written.filter(reachesInput).toSorted(),
    };
  },
);

describe('specToTsx', () => {
  describe('正常系', () => {
    it('Stack / Card / Heading / TextField / Button を実 API の TSX へ変換する', () => {
      const spec: Spec = {
        root: 'page',
        elements: {
          page: {
            type: 'Stack',
            props: { direction: 'column', gap: 'lg' },
            children: ['title', 'card'],
          },
          title: {
            type: 'Heading',
            props: { level: 'h2', label: 'お問い合わせ' },
          },
          card: {
            type: 'Card',
            props: { variant: 'shadow', size: 'lg' },
            children: ['name', 'submit'],
          },
          name: {
            type: 'TextField',
            props: { name: 'name', label: 'お名前', helpText: '本名で' },
          },
          submit: {
            type: 'Button',
            props: { label: '送信する', color: 'primary', variant: 'solid' },
          },
        },
      };
      const tsx = specToTsx(spec);
      expect(tsx)
        .toBe(`import { Button, Card, FormControl, Heading, Stack, TextField } from '@k8ordo/ui';

export default function Preview() {
  return (
    <Stack direction="column" gap="lg">
      <Heading level="h2">お問い合わせ</Heading>
      <Card variant="shadow">
        <div style={{ padding: 'calc(var(--spacing) * 8)' }}>
          <FormControl label="お名前" helpText="本名で"
            renderInput={(props) => (
              <TextField {...props} name="name" />
            )}
          />
          <Button color="primary" variant="solid">送信する</Button>
        </div>
      </Card>
    </Stack>
  );
}
`);
    });

    it('href 付き Button は href でリンクにする', () => {
      const spec: Spec = {
        root: 'b',
        elements: {
          b: {
            type: 'Button',
            props: { label: '詳細を見る', href: 'https://k8o.me' },
          },
        },
      };
      expect(specToTsx(spec)).toContain(
        '<Button href="https://k8o.me">詳細を見る</Button>',
      );
    });

    it('disabled の入力欄は、disabled を FormControl に書き、入力欄には書かない', () => {
      const spec: Spec = {
        root: 'f',
        elements: {
          f: {
            type: 'TextField',
            props: {
              name: 'email',
              label: 'メール',
              placeholder: 'you@example.com',
              disabled: true,
            },
          },
        },
      };

      expect(specToTsx(spec)).toContain(
        [
          '    <FormControl label="メール" disabled',
          '      renderInput={(props) => (',
          '        <TextField {...props} name="email" placeholder="you@example.com" />',
          '      )}',
          '    />',
        ].join('\n'),
      );
    });

    it('グループ入力は FormControl の labelAs="group" で見出しを付ける', () => {
      const spec: Spec = {
        root: 'g',
        elements: {
          g: {
            type: 'CheckboxGroup',
            props: {
              name: 'interests',
              label: '興味のある分野',
              options: [
                { value: 'css', label: 'CSS' },
                { value: 'a11y', label: 'アクセシビリティ' },
              ],
            },
          },
        },
      };
      const tsx = specToTsx(spec);
      expect(tsx).toContain(
        '<FormControl label="興味のある分野" labelAs="group"',
      );
      expect(tsx).toContain(
        '<CheckboxGroup {...props} name="interests" options={[{"value":"css","label":"CSS"},{"value":"a11y","label":"アクセシビリティ"}]} />',
      );
    });

    it('Icon は実在するアイコンコンポーネントへ対応させて import する', () => {
      const spec: Spec = {
        root: 'i',
        elements: {
          i: { type: 'Icon', props: { name: 'external-link', size: 'sm' } },
        },
      };
      const tsx = specToTsx(spec);
      expect(tsx).toContain('<ExternalLinkIcon size="sm" />');
      expect(tsx).toContain(
        "import { ExternalLinkIcon } from '@k8ordo/ui/icons';",
      );
    });

    it('IconButton のアイコンは、ボタンと同じ大きさで描く', () => {
      const spec: Spec = {
        root: 'b',
        elements: {
          b: {
            type: 'IconButton',
            props: { icon: 'x', label: '閉じる', size: 'sm', variant: 'solid' },
          },
        },
      };
      const tsx = specToTsx(spec);
      expect(tsx).toContain(
        '<IconButton label="閉じる" size="sm" variant="solid">',
      );
      expect(tsx).toContain('<XIcon size="sm" />');
    });

    it('Textarea は rows / autoResize も属性へ変換する', () => {
      const spec: Spec = {
        root: 't',
        elements: {
          t: {
            type: 'Textarea',
            props: { name: 'body', label: '本文', rows: 6, autoResize: true },
          },
        },
      };
      expect(specToTsx(spec)).toContain(
        '<Textarea {...props} name="body" rows={6} autoResize />',
      );
    });

    it('Switch は invalid / required も属性へ変換する', () => {
      const spec: Spec = {
        root: 's',
        elements: {
          s: {
            type: 'Switch',
            props: { name: 'agree', label: '同意する', required: true },
          },
        },
      };
      expect(specToTsx(spec)).toContain(
        '<Switch label="同意する" name="agree" required />',
      );
    });

    it('ListBox は label と options を持つ 1 つのタグにする', () => {
      const spec: Spec = {
        root: 'l',
        elements: {
          l: {
            type: 'ListBox',
            props: {
              name: 'fruit',
              label: '果物',
              options: [{ value: 'apple', label: 'りんご' }],
              defaultValue: 'apple',
            },
          },
        },
      };
      expect(specToTsx(spec)).toContain(
        '<ListBox label="果物" options={[{"value":"apple","label":"りんご"}]} defaultValue="apple" />',
      );
    });

    it('Form は子を包む', () => {
      const spec: Spec = {
        root: 'f',
        elements: {
          f: { type: 'Form', props: {}, children: ['b'] },
          b: { type: 'Button', props: { label: '送信' } },
        },
      };
      expect(specToTsx(spec)).toContain(`    <Form>
      <Button>送信</Button>
    </Form>`);
    });

    // 手書きの対応表は @k8ordo/ui のバージョンアップで黙って古びるため、
    // インストール済み catalog と機械的に照合して転記漏れを検知する。
    describe('catalogとのドリフト検知', () => {
      it.each(catalog.Icon.props.shape.name.options)(
        'アイコン %s の対応先が renderers の描画するコンポーネントと一致する',
        (iconName) => {
          expect(exportedIcons[String(iconComponentOf(iconName))]).toBe(
            renderedIconComponent(iconName),
          );
        },
      );

      it('CARD_PADDING のキーが catalog の Card.size と1対1で一致する', () => {
        const sizeOptions: readonly string[] =
          catalog.Card.props.shape.size.unwrap().options;
        expect(Object.keys(CARD_PADDING).toSorted()).toStrictEqual(
          [...sizeOptions].toSorted(),
        );
      });

      it.each(Object.entries(CARD_PADDING))(
        'Card の size %s のパディング（--spacing の %d 倍）が renderers の描画と一致する',
        (size, spacing) => {
          expect(paddingSpacingOf(renderedCardClassName(size))).toBe(spacing);
        },
      );

      it.each(fieldCases)(
        '$name を FormControl で包むかどうかが renderers の描画と一致する',
        ({ name, wrapped }) => {
          expect(
            renderWidget(name, fieldPropsOf(name)).type === ui.FormControl,
          ).toBe(wrapped);
        },
      );

      it.each(formControlCases)(
        '$name の labelAs が renderers の描画と一致する',
        ({ name, labelAs, props }) => {
          expect(renderWidget(name, props).props['labelAs']).toBe(labelAs);
        },
      );

      it.each(formControlCases)(
        '$name の renderInput の中身が、同じ名前の @k8ordo/ui の部品である',
        ({ name, props }) => {
          expect(renderedInputOf(renderWidget(name, props)).type).toBe(
            exportedComponents[name],
          );
        },
      );

      it.each(formControlCases)(
        '$name で FormControl に書く prop（FORM_CONTROL_PROPS）は、renderers が FormControl に渡す prop と一致する',
        ({ name, props, written, controlKeys, inputKeys }) => {
          const control = renderWidget(name, props);
          const input = renderedInputOf(control);
          expect(
            written.filter((key) => control.props[key] === props[key]),
          ).toStrictEqual(controlKeys);
          expect(
            written.filter((key) => input.props[key] === props[key]).toSorted(),
          ).toStrictEqual(inputKeys);
        },
      );

      it('CONVERTED_PROPS のキーが catalog に実在するコンポーネントである', () => {
        expect(unknownConvertedComponents).toStrictEqual([]);
      });

      it('EXCLUDED_PROPS のキーが変換対象のコンポーネントに閉じている', () => {
        expect(orphanExcludedComponents).toStrictEqual([]);
      });

      it.each(convertedCases)(
        '$name の変換対象 prop が catalog の prop に収まる（catalog に無い prop を出さない）',
        ({ converted, catalogKeys }) => {
          expect(
            converted.filter((prop) => !catalogKeys.includes(prop)),
          ).toStrictEqual([]);
        },
      );

      it.each(convertedCases)(
        '$name の catalog の prop が変換対象か除外リストのどちらかに載っている',
        ({ declared, catalogKeys }) => {
          expect(catalogKeys.filter((key) => !declared.has(key))).toStrictEqual(
            [],
          );
        },
      );

      it.each(excludedCases)(
        '$name の除外リストが catalog に実在する prop だけを挙げている',
        ({ excluded, catalogKeys }) => {
          expect(
            excluded.filter((prop) => !catalogKeys.includes(prop)),
          ).toStrictEqual([]);
        },
      );

      it.each(excludedCases)(
        '$name の除外リストが変換対象と重複しない',
        ({ excluded, converted }) => {
          expect(
            excluded.filter((prop) => converted.includes(prop)),
          ).toStrictEqual([]);
        },
      );
    });
  });

  describe('異常系', () => {
    it('動的値の href を持つ Button も NOTE を残す（黙って落とさない）', () => {
      const spec: Spec = {
        root: 'b',
        elements: {
          b: {
            type: 'Button',
            props: { label: '開く', href: { $state: '/url' } },
          },
        },
      };
      const tsx = specToTsx(spec);
      expect(tsx).toContain('// NOTE: href に動的値');
      expect(tsx).toContain('<Button>開く</Button>');
    });

    it('動的値（$state）の prop は省略して NOTE を残す', () => {
      const spec: Spec = {
        root: 'h',
        elements: {
          h: {
            type: 'Heading',
            props: { label: { $state: '/title' }, level: 'h3' },
          },
        },
      };
      const tsx = specToTsx(spec);
      expect(tsx).toContain('// NOTE:');
      expect(tsx).toContain('$state');
      expect(tsx).not.toContain('$state: ');
    });

    it('on で結んだ操作は TSX にせず NOTE を残す', () => {
      const spec: Spec = {
        root: 'b',
        elements: {
          b: {
            type: 'Button',
            props: { label: '保存' },
            on: {
              press: {
                action: 'setState',
                params: { statePath: '/saved', value: true },
              },
            },
          },
        },
      };
      const tsx = specToTsx(spec);
      expect(tsx).toContain('// NOTE: on を持つ要素があった');
      expect(tsx).toContain('<Button>保存</Button>');
    });

    it('catalog に無い PasswordInput の readOnly は属性へ出さない', () => {
      const spec: Spec = {
        root: 'p',
        elements: {
          p: {
            type: 'PasswordInput',
            props: { name: 'password', label: 'パスワード', readOnly: true },
          },
        },
      };
      const tsx = specToTsx(spec);
      expect(tsx).toContain('<PasswordInput {...props} name="password" />');
      expect(tsx).not.toContain('readOnly');
    });

    it('未対応の複合コンポーネントは TODO コメントにして props を残す', () => {
      const spec: Spec = {
        root: 't',
        elements: {
          t: {
            type: 'Table',
            props: { columns: ['a'], rows: [['1']] },
          },
        },
      };
      const tsx = specToTsx(spec);
      expect(tsx).toContain('{/* TODO: Table props=');
      expect(tsx).toContain('// NOTE: Table は手動で移植すること。');
    });

    it('部品の種類の名前に */ や改行があっても、TODO と NOTE のコメントを途中で閉じない', () => {
      const spec: Spec = {
        root: 't',
        elements: {
          t: { type: 'Fancy */ alert(1) /*\nalert(2)', props: {} },
        },
      };
      const tsx = specToTsx(spec);

      expect(tsx).toContain(
        String.raw`{/* TODO: Fancy *\/ alert(1) /*\nalert(2) props={} */}`,
      );
      expect(tsx).toContain(
        String.raw`// NOTE: Fancy *\/ alert(1) /*\nalert(2) は手動で移植すること。`,
      );
      expect(tsx).not.toMatch(/^\s*alert\(2\)/mu);
    });

    it('Icon と IconButton のアイコンの名前に */ や改行があっても、コメントを途中で閉じない', () => {
      const spec: Spec = {
        root: 'page',
        elements: {
          page: {
            type: 'Stack',
            props: {},
            children: ['icon', 'button'],
          },
          icon: { type: 'Icon', props: { name: 'star */ alert(1)' } },
          button: {
            type: 'IconButton',
            props: { label: '閉じる', icon: 'close\u2028alert(2)' },
          },
        },
      };
      const tsx = specToTsx(spec);

      expect(tsx).toContain(String.raw`{/* TODO: Icon(star *\/ alert(1)) */}`);
      expect(tsx).toContain(
        String.raw`// NOTE: 未知のアイコン名: star *\/ alert(1)`,
      );
      expect(tsx).toContain(
        String.raw`{/* TODO: Icon(close\u2028alert(2)) */}`,
      );
    });

    it('未対応の部品の props に */ があっても、TODO のコメントを途中で閉じない', () => {
      const spec: Spec = {
        root: 't',
        elements: {
          t: {
            type: 'Table',
            props: {
              columns: [{ label: '式' }],
              rows: [['a */ b', '*/}{alert(1)}{/*']],
            },
          },
        },
      };

      expect(specToTsx(spec)).toContain(
        String.raw`{/* TODO: Table props={"columns":[{"label":"式"}],"rows":[["a *\/ b","*\/}{alert(1)}{/*"]]} */}`,
      );
    });

    describe('catalogとのドリフト検知', () => {
      it('catalog に無いアイコン名には対応先を返さない', () => {
        expect(iconComponentOf('close')).toBeUndefined();
      });
    });
  });

  describe('エッジケース', () => {
    it('root が elements に無い場合も壊れず骨組みだけ出力する', () => {
      const spec: Spec = { root: 'missing', elements: {} };
      const tsx = specToTsx(spec);
      expect(tsx).toContain('export default function Preview()');
    });
  });
});
