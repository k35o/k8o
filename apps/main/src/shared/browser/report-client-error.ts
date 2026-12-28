import { publicApi } from '@/shared/api/public-api';

// api の /public/reports は body を JSON にして 8192 字を超えるレポートを捨てるので、
// 合わせてその内側に収める
const MAX_MESSAGE_LENGTH = 1024;
const MAX_STACK_LENGTH = 4096;

type ClientError = Error & { digest?: string };

/**
 * 描画のエラーを api に送る。`recovered` は、hydration のずれのように React が描き直して
 * 済ませ、読者には失敗が見えていないとき
 */
export const reportClientError = ({
  error,
  recovered,
}: {
  error: unknown;
  recovered: boolean;
}): void => {
  const clientError: ClientError =
    error instanceof Error ? error : new Error(String(error));
  const report = {
    type: 'client-error',
    age: 0,
    url: window.location.href,
    user_agent: window.navigator.userAgent,
    body: {
      name: clientError.name,
      message: clientError.message.slice(0, MAX_MESSAGE_LENGTH),
      digest: clientError.digest,
      recovered,
      stack: clientError.stack?.slice(0, MAX_STACK_LENGTH),
    },
  };

  // sendBeacon は資格情報付きで送るため、別オリジンの api のプリフライトに通らない。
  // 代わりにページを離れても送り切れる keepalive の fetch で送る
  void publicApi.public.reports
    .$post({ json: [report] }, { init: { keepalive: true } })
    .catch(() => {
      // 送信の失敗で新たなエラーを起こさないよう握りつぶす
    });
};
