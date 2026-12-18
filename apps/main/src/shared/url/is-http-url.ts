// 多層防御: api の値に不正なスキームの URL が混入しても javascript: 等をリンク化しない
export const isHttpUrl = (value: string): boolean => {
  if (!URL.canParse(value)) {
    return false;
  }
  const { protocol } = new URL(value);
  return protocol === 'https:' || protocol === 'http:';
};
