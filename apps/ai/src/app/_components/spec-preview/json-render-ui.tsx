'use client';

import type { Spec } from '@json-render/core';
import {
  defineRegistry,
  JSONUIProvider,
  Renderer,
  useBoundProp,
} from '@json-render/react';
import type { BaseComponentProps } from '@json-render/react';
import { catalogNames, catalog as uiCatalog } from '@k8ordo/ui/catalog';
import type { AnyCatalogEntry, CatalogName } from '@k8ordo/ui/catalog';
import { rendererOf } from '@k8ordo/ui/catalog/render';
import { Children, useState } from 'react';
import type { FC, ReactNode } from 'react';

import {
  catalog,
  parseCatalogProps,
} from '@/features/generation/interface/json-render-catalog';

type ComponentFn = (context: BaseComponentProps) => ReactNode;

const childrenOf = (children: ReactNode): ReactNode[] =>
  // oxlint-disable-next-line react/no-react-children -- json-render は子を 1 つの ReactNode で渡す。catalog の描画は子を 1 つずつ受け取るので、分けて key を付ける
  Children.toArray(children);

const handlersOf = (
  events: readonly string[],
  on: BaseComponentProps['on'],
): Record<string, () => void> =>
  Object.fromEntries(
    events.flatMap((event) => {
      const handle = on(event);
      return handle.bound ? [[event, handle.emit]] : [];
    }),
  );

const componentOf = (name: CatalogName): ComponentFn => {
  const render = rendererOf(name);
  const { value, events = {} }: AnyCatalogEntry = uiCatalog[name];
  const eventNames = Object.keys(events);
  if (value === undefined) {
    const Element: ComponentFn = ({ props, children, on }) => {
      const parsed = parseCatalogProps(name, props);
      return parsed === null
        ? null
        : render({
            props: parsed,
            children: childrenOf(children),
            on: handlersOf(eventNames, on),
          });
    };
    return Element;
  }
  const Field: FC<{
    own: Record<string, unknown>;
    path: string | undefined;
    written: unknown;
    children: ReactNode;
    on: BaseComponentProps['on'];
  }> = ({ own, path, written, children, on }) => {
    const [bound, setBound] = useBoundProp<unknown>(written, path);
    const [local, setLocal] = useState(() => value.initial(own));
    return render({
      props: own,
      children: childrenOf(children),
      value: path === undefined ? local : (bound ?? value.initial(own)),
      setValue: path === undefined ? setLocal : setBound,
      on: handlersOf(eventNames, on),
    });
  };
  const FieldElement: ComponentFn = ({ props, children, bindings, on }) => {
    const binding = bindings?.[value.prop];
    const path = binding === '' ? undefined : binding;
    const parsed = parseCatalogProps(
      name,
      props,
      path === undefined ? undefined : value.prop,
    );
    return parsed === null ? null : (
      <Field on={on} own={parsed} path={path} written={props[value.prop]}>
        {children}
      </Field>
    );
  };
  return FieldElement;
};

// fromEntries は catalog の名前をキーの型に保てない
const { registry } = defineRegistry(catalog, {
  components: Object.fromEntries(
    catalogNames.map((name) => [name, componentOf(name)]),
  ) as Record<CatalogName, ComponentFn>,
});

export const JsonRenderUI: FC<{ spec: Spec | null; loading?: boolean }> = ({
  spec,
  loading = false,
}) => (
  <JSONUIProvider initialState={spec?.state ?? {}} registry={registry}>
    <Renderer loading={loading} registry={registry} spec={spec} />
  </JSONUIProvider>
);
