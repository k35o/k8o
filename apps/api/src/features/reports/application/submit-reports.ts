import { daysBefore } from '../../../shared/time/days-before.ts';
import { toTimestamp } from '../../../shared/time/to-timestamp.ts';
import {
  countReportsSince,
  insertReports,
} from '../infrastructure/report-repository.ts';

// だれでも送れるので、上限が無いと、続けて送られただけで DB の書き込みの枠を使い切る
export const MAX_REPORTS_PER_DAY = 1000;
const MAX_REPORTS_PER_REQUEST = 50;
const MAX_TYPE_LENGTH = 64;
const MAX_URL_LENGTH = 2048;
const MAX_USER_AGENT_LENGTH = 512;
const MAX_BODY_JSON_LENGTH = 8192;

type ReceivedReport = {
  type: string;
  url: string;
  user_agent: string;
  body: Record<string, unknown>;
};

const isWithinLimits = (report: ReceivedReport): boolean =>
  report.type.length <= MAX_TYPE_LENGTH &&
  report.url.length <= MAX_URL_LENGTH &&
  report.user_agent.length <= MAX_USER_AGENT_LENGTH &&
  JSON.stringify(report.body).length <= MAX_BODY_JSON_LENGTH;

// 上限を超えたレポートは、要求を拒まずにそれだけを捨てる。ブラウザは 2xx 以外を
// 送り直し、410 では送り先を消すため
export const submitReports = async (
  reports: ReceivedReport[],
): Promise<void> => {
  const accepted = reports
    .filter((report) => isWithinLimits(report))
    .slice(0, MAX_REPORTS_PER_REQUEST)
    .map(({ type, url, body }) => ({ type, url, body }));
  if (accepted.length === 0) {
    return;
  }

  const stored = await countReportsSince(
    toTimestamp(daysBefore(Temporal.Now.instant(), 1)),
  );
  if (stored >= MAX_REPORTS_PER_DAY) {
    return;
  }
  await insertReports(accepted);
};
