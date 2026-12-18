import { parseHTML } from 'linkedom';

// linkedom が export する DOMParser は DOM の Element の型を返さないので、DOM の型が付く window のものを使う
const { DOMParser } = parseHTML('');

export type FeedEntry = {
  title: string | undefined;
  link: string | undefined;
  /** ISO 形式の日付。RSS の pubDate が読めないときは、その生の文字列が入る */
  publishedAt: string | undefined;
  text?: string;
};

const childElements = (parent: Element, name: string): Element[] =>
  [...parent.children].filter((child) => child.tagName === name);

const firstChild = (parent: Element, name: string): Element | undefined =>
  childElements(parent, name)[0];

const childText = (parent: Element, name: string): string | undefined =>
  firstChild(parent, name)?.textContent;

const toIsoDate = (value: string | undefined): string | undefined => {
  if (value === undefined) {
    return undefined;
  }
  const date = new Date(value.trim());
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

// XHTML の本文は子要素のまま入り、textContent では段落の境目が消えるので、マークアップを HTML として読む
const markup = (element: Element): string =>
  element.children.length > 0 ? element.innerHTML : element.textContent;

const NON_TEXT_ELEMENTS = 'noscript, script, style, template';
const BLOCK_ELEMENTS =
  'address, article, aside, blockquote, br, caption, dd, details, div, dl, dt, figcaption, figure, footer, h1, h2, h3, h4, h5, h6, header, hr, li, main, nav, ol, p, pre, section, summary, table, td, th, tr, ul';

const htmlToText = (html: string): string | undefined => {
  const { document } = parseHTML(
    `<!doctype html><html><body>${html}</body></html>`,
  );
  for (const element of document.body.querySelectorAll(NON_TEXT_ELEMENTS)) {
    element.remove();
  }
  // textContent はブロックの境目に区切りを入れず、linkedom の innerText も表のセルや pre では入れない。
  // 前後の語がつながらないよう、ブロック要素の前後に空白を足してから読む
  for (const element of document.body.querySelectorAll(BLOCK_ELEMENTS)) {
    element.before(' ');
    element.after(' ');
  }
  const text = document.body.textContent.replaceAll(/\s+/gu, ' ').trim();
  return text === '' ? undefined : text;
};

const withText = (entry: FeedEntry, html: string | undefined): FeedEntry => {
  const text = html === undefined ? undefined : htmlToText(html);
  return text === undefined ? entry : { ...entry, text };
};

const rssItem = (item: Element): FeedEntry => {
  const pubDate = childText(item, 'pubDate');
  const encoded = firstChild(item, 'content:encoded');
  const description = firstChild(item, 'description');
  const encodedMarkup = encoded === undefined ? '' : markup(encoded);
  return withText(
    {
      title: childText(item, 'title') ?? childText(item, 'dc:title'),
      link: childText(item, 'link'),
      publishedAt: toIsoDate(pubDate ?? childText(item, 'dc:date')) ?? pubDate,
    },
    encodedMarkup === '' && description !== undefined
      ? markup(description)
      : encodedMarkup,
  );
};

// href に書く決まりだが、中身に URL を書くフィードがある
const linkHref = (link: Element): string | undefined =>
  link.getAttribute('href') ?? (link.textContent.trim() || undefined);

const atomEntry = (entry: Element): FeedEntry => {
  const links = childElements(entry, 'link');
  const link =
    links.find((candidate) => candidate.getAttribute('rel') === 'alternate') ??
    links[0];
  const content = firstChild(entry, 'content');
  return withText(
    {
      title: childText(entry, 'title'),
      link: link === undefined ? undefined : linkHref(link),
      publishedAt:
        toIsoDate(childText(entry, 'published')) ??
        toIsoDate(childText(entry, 'updated')),
    },
    content === undefined ? undefined : markup(content),
  );
};

/** RSS 2.0 と Atom のフィードを読み、項目を書かれた順に返す */
export const parseFeed = (xml: string): FeedEntry[] => {
  const root = new DOMParser().parseFromString(xml, 'text/xml').documentElement;
  if (root.tagName === 'feed') {
    return childElements(root, 'entry').map(atomEntry);
  }
  const channel =
    root.tagName === 'rss' ? firstChild(root, 'channel') : undefined;
  if (channel === undefined) {
    throw new Error(
      `RSS 2.0 と Atom 以外のフィードは読めない: ${root.tagName}`,
    );
  }
  return childElements(channel, 'item').map(rssItem);
};
