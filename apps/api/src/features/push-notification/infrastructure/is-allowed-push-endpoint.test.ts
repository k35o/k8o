import { describe, expect, it } from 'vitest';

import { isAllowedPushEndpoint } from './is-allowed-push-endpoint.ts';

describe('isAllowedPushEndpoint', () => {
  describe('正常系', () => {
    it('FCM(Chrome/Edge)のendpointを許可する', () => {
      expect(
        isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/abc123'),
      ).toBe(true);
    });

    it('Mozilla(Firefox)のendpointを許可する', () => {
      expect(
        isAllowedPushEndpoint(
          'https://updates.push.services.mozilla.com/wpush/v2/abc',
        ),
      ).toBe(true);
    });

    it('Apple(Safari)のサブドメインendpointを許可する', () => {
      expect(isAllowedPushEndpoint('https://web.push.apple.com/QABC123')).toBe(
        true,
      );
    });

    it('WNS(Windows)のサブドメインendpointを許可する', () => {
      expect(
        isAllowedPushEndpoint('https://db5p.notify.windows.com/w/?token=abc'),
      ).toBe(true);
    });
  });

  describe('異常系', () => {
    it('httpスキームは拒否する', () => {
      expect(
        isAllowedPushEndpoint('http://fcm.googleapis.com/fcm/send/abc'),
      ).toBe(false);
    });

    it('内部IP(クラウドメタデータ)は拒否する', () => {
      expect(
        isAllowedPushEndpoint('http://169.254.169.254/latest/meta-data/'),
      ).toBe(false);
    });

    it('localhostは拒否する', () => {
      expect(isAllowedPushEndpoint('https://localhost:8787/push')).toBe(false);
    });

    it('未知のホストは拒否する', () => {
      expect(isAllowedPushEndpoint('https://evil.example.com/push')).toBe(
        false,
      );
    });

    it('allowlistホストを偽装したサブドメイン境界外は拒否する', () => {
      expect(
        isAllowedPushEndpoint('https://web.push.apple.com.attacker.com/x'),
      ).toBe(false);
    });

    it('URLとして不正な文字列は拒否する', () => {
      expect(isAllowedPushEndpoint('not-a-url')).toBe(false);
    });

    it('空文字は拒否する', () => {
      expect(isAllowedPushEndpoint('')).toBe(false);
    });

    it('userinfo(user:pass@)でホストを偽装したURLは拒否する', () => {
      expect(
        isAllowedPushEndpoint(
          'https://fcm.googleapis.com@attacker.com/fcm/send/abc',
        ),
      ).toBe(false);
    });

    it('標準ポート以外を指定したURLは拒否する', () => {
      expect(
        isAllowedPushEndpoint('https://fcm.googleapis.com:8443/fcm/send/abc'),
      ).toBe(false);
    });
  });

  describe('エッジケース', () => {
    it('長さ上限を超えるendpointは拒否する', () => {
      const longEndpoint = `https://fcm.googleapis.com/fcm/send/${'a'.repeat(2048)}`;
      expect(isAllowedPushEndpoint(longEndpoint)).toBe(false);
    });

    it('ホスト名の大文字小文字を区別しない', () => {
      expect(
        isAllowedPushEndpoint('https://FCM.googleapis.com/fcm/send/abc'),
      ).toBe(true);
    });
  });
});
