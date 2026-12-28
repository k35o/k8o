import { BlockList, isIP } from 'node:net';

const MAX_URL_LENGTH = 2048;

// 公開のインターネットの先に無い範囲（IANA の特別な用途の一覧から）。IPv4-mapped IPv6 は、
// BlockList が IPv4 の範囲で見る
const NON_PUBLIC_ADDRESSES = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  // CGNAT
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  // リンクローカル。クラウドのメタデータの 169.254.169.254 を含む
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  // 機器の性能試験
  ['198.18.0.0', 15],
  // マルチキャストと予約
  ['224.0.0.0', 3],
] as const) {
  NON_PUBLIC_ADDRESSES.addSubnet(network, prefix, 'ipv4');
}
for (const [network, prefix] of [
  // 未指定（::）・ループバック（::1）と、廃止された IPv4 互換アドレス
  ['::', 96],
  // NAT64 と 6to4。IPv4 のアドレスを中に含むので、内部の IPv4 を指せる
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['2002::', 16],
  // ULA
  ['fc00::', 7],
  // リンクローカル
  ['fe80::', 10],
  // マルチキャスト
  ['ff00::', 8],
] as const) {
  NON_PUBLIC_ADDRESSES.addSubnet(network, prefix, 'ipv6');
}

/**
 * 外から来た URL を取りに行く前に、公開されている https の URL かを確かめる（SSRF 対策）。
 * userinfo でホストを偽装したもの、標準でないポート、localhost と点の無いホスト名、
 * 公開されていない IP アドレスを断る。
 *
 * DNS は引かないので、公開のホスト名が内部の IP アドレスを指すとき（DNS リバインディング）は防げない。
 * リダイレクト先は safeFetch がそのつど確かめる
 */
export const isPublicHttpsUrl = (value: string): boolean => {
  const url = value.length > MAX_URL_LENGTH ? null : URL.parse(value);
  if (
    url?.protocol !== 'https:' ||
    url.username !== '' ||
    url.password !== '' ||
    // 標準の 443 は、URL が空にする
    url.port !== ''
  ) {
    return false;
  }

  // 末尾の点は、点の無いホスト名と同じ所を指す
  const host = url.hostname.replace(/^\[(.*)\]$/u, '$1').replace(/\.$/u, '');
  const version = isIP(host);
  if (version !== 0) {
    return !NON_PUBLIC_ADDRESSES.check(host, version === 6 ? 'ipv6' : 'ipv4');
  }
  return host.includes('.') && !host.endsWith('.localhost');
};

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest;

  describe('isPublicHttpsUrl', () => {
    describe('正常系', () => {
      it('公開 https URL を許可する', () => {
        expect(isPublicHttpsUrl('https://example.com/articles/1')).toBe(true);
        expect(isPublicHttpsUrl('https://web.dev/feed.xml')).toBe(true);
        expect(isPublicHttpsUrl('https://example.com:443/x')).toBe(true);
      });

      it('公開 IPv4 リテラルは許可する', () => {
        expect(isPublicHttpsUrl('https://8.8.8.8/')).toBe(true);
      });

      it('公開 IPv6 リテラルは許可する', () => {
        expect(isPublicHttpsUrl('https://[2606:4700:4700::1111]/')).toBe(true);
        expect(isPublicHttpsUrl('https://[::ffff:8.8.8.8]/')).toBe(true);
      });

      it('範囲のすぐ外の IPv4 は許可する', () => {
        expect(isPublicHttpsUrl('https://100.128.0.1/')).toBe(true);
        expect(isPublicHttpsUrl('https://172.32.0.1/')).toBe(true);
        expect(isPublicHttpsUrl('https://198.20.0.1/')).toBe(true);
        expect(isPublicHttpsUrl('https://223.255.255.255/')).toBe(true);
      });
    });

    describe('異常系', () => {
      it('http スキームは拒否する', () => {
        expect(isPublicHttpsUrl('http://example.com/')).toBe(false);
      });

      it('localhost を拒否する', () => {
        expect(isPublicHttpsUrl('https://localhost/')).toBe(false);
        expect(isPublicHttpsUrl('https://app.localhost/')).toBe(false);
      });

      it('末尾に点の付いた localhost を拒否する', () => {
        expect(isPublicHttpsUrl('https://localhost./')).toBe(false);
        expect(isPublicHttpsUrl('https://app.localhost./')).toBe(false);
      });

      it('クラウドメタデータ IP(169.254.169.254)を拒否する', () => {
        expect(isPublicHttpsUrl('https://169.254.169.254/latest/')).toBe(false);
      });

      it('プライベート IPv4 を拒否する', () => {
        expect(isPublicHttpsUrl('https://10.0.0.1/')).toBe(false);
        expect(isPublicHttpsUrl('https://192.168.1.1/')).toBe(false);
        expect(isPublicHttpsUrl('https://172.16.0.1/')).toBe(false);
        expect(isPublicHttpsUrl('https://127.0.0.1/')).toBe(false);
      });

      it('予約された IPv4 を拒否する', () => {
        expect(isPublicHttpsUrl('https://0.0.0.0/')).toBe(false);
        expect(isPublicHttpsUrl('https://100.64.0.1/')).toBe(false);
        expect(isPublicHttpsUrl('https://192.0.0.1/')).toBe(false);
        expect(isPublicHttpsUrl('https://198.19.0.1/')).toBe(false);
        expect(isPublicHttpsUrl('https://224.0.0.1/')).toBe(false);
        expect(isPublicHttpsUrl('https://255.255.255.255/')).toBe(false);
      });

      it('整数表記でループバックを指定しても正規化して拒否する', () => {
        expect(isPublicHttpsUrl('https://2130706433/')).toBe(false);
      });

      it('プライベート / ループバック IPv6 を拒否する', () => {
        expect(isPublicHttpsUrl('https://[::1]/')).toBe(false);
        expect(isPublicHttpsUrl('https://[fc00::1]/')).toBe(false);
        expect(isPublicHttpsUrl('https://[fe80::1]/')).toBe(false);
        expect(isPublicHttpsUrl('https://[::ffff:127.0.0.1]/')).toBe(false);
      });

      it('IPv4 を中に含む IPv6 を拒否する', () => {
        expect(isPublicHttpsUrl('https://[::127.0.0.1]/')).toBe(false);
        expect(isPublicHttpsUrl('https://[64:ff9b::10.0.0.1]/')).toBe(false);
        expect(isPublicHttpsUrl('https://[2002:a00:1::]/')).toBe(false);
      });

      it('userinfo でホストを偽装した URL を拒否する', () => {
        expect(isPublicHttpsUrl('https://example.com@169.254.169.254/')).toBe(
          false,
        );
      });

      it('非標準ポートを拒否する', () => {
        expect(isPublicHttpsUrl('https://example.com:8443/')).toBe(false);
      });

      it('単一ラベルのイントラネット名を拒否する', () => {
        expect(isPublicHttpsUrl('https://intranet/')).toBe(false);
      });

      it('URL として不正な文字列を拒否する', () => {
        expect(isPublicHttpsUrl('not a url')).toBe(false);
        expect(isPublicHttpsUrl('')).toBe(false);
      });

      it('長すぎる URL を拒否する', () => {
        expect(
          isPublicHttpsUrl(`https://example.com/${'a'.repeat(2048)}`),
        ).toBe(false);
      });
    });
  });
}
