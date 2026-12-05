import 'server-only';
import type { OwnerApi } from '@repo/api/owner';
import { hc } from 'hono/client';
import type { InferRequestType, InferResponseType } from 'hono/client';

export type { UntrustedText } from '@repo/api/owner';

const ownerApiToken = (): string => {
  const token = process.env['OWNER_API_TOKEN'];
  if (!token) {
    throw new Error('OWNER_API_TOKEN が設定されていません');
  }
  // 改行などヘッダーに使えない文字があると、fetch が投げる TypeError の文にトークンが
  // まるごと入り、tool のエラー文として保存されるので、api を呼ぶ前に値を入れない文で弾く。
  // 形は RFC 6750 の b64token（base64・base64url・16進で作った値が通る）
  if (!/^[\w.~+/-]+=*$/u.test(token)) {
    throw new Error(
      'OWNER_API_TOKEN に Bearer のトークンに使えない文字（改行など）が入っています',
    );
  }
  return token;
};

const ownerApi = hc<OwnerApi>('https://api.k8o.me', {
  headers: () => ({ Authorization: `Bearer ${ownerApiToken()}` }),
});

export type OwnerBlog = InferResponseType<
  typeof ownerApi.owner.blogs.$get,
  200
>['blogs'][number];

export type OwnerOverview = InferResponseType<
  typeof ownerApi.owner.overview.$get,
  200
>;

type OwnerInquiryPage = InferResponseType<
  typeof ownerApi.owner.inquiries.$get,
  200
>;

type OwnerBlogStatsQuery = InferRequestType<
  (typeof ownerApi.owner)['blog-stats']['$get']
>['query'];

export type OwnerBlogStats = InferResponseType<
  (typeof ownerApi.owner)['blog-stats']['$get'],
  200
>;

type OwnerReportPage = InferResponseType<
  typeof ownerApi.owner.reports.$get,
  200
>;

const requestOptions = (
  signal: AbortSignal | undefined,
): { init: { signal: AbortSignal | null } } => ({
  init: { signal: signal ?? null },
});

// hc の型にはルートが返すステータスしか無く、認可の 401 や想定外の 500 は含まれないので、
// status を number に広げて比べる
function assertOk<Res extends { status: number }>(
  path: string,
  res: Res,
): asserts res is Extract<Res, { status: 200 }> {
  const status: number = res.status;
  if (status !== 200) {
    // tool の例外はモデルへの tool の結果になるだけでログに残らないので、ここで残す
    const message = `オーナー API の ${path} が ${status} を返しました`;
    console.error(message);
    throw new Error(message);
  }
}

export const fetchOwnerBlogs = async (
  signal: AbortSignal | undefined,
): Promise<OwnerBlog[]> => {
  const res = await ownerApi.owner.blogs.$get({}, requestOptions(signal));
  assertOk('/owner/blogs', res);
  return (await res.json()).blogs;
};

export const fetchOwnerBlogMarkdown = async (
  slug: string,
  signal: AbortSignal | undefined,
): Promise<string | null> => {
  const res = await ownerApi.owner.blogs[':slug'].$get(
    { param: { slug } },
    requestOptions(signal),
  );
  if (res.status === 404 || res.status === 400) {
    return null;
  }
  assertOk(`/owner/blogs/${slug}`, res);
  return (await res.json()).markdown;
};

export const fetchOwnerOverview = async (
  signal: AbortSignal | undefined,
): Promise<OwnerOverview> => {
  const res = await ownerApi.owner.overview.$get({}, requestOptions(signal));
  assertOk('/owner/overview', res);
  return res.json();
};

export const fetchOwnerInquiries = async (
  { page, pageSize }: { page: number; pageSize: number },
  signal: AbortSignal | undefined,
): Promise<OwnerInquiryPage> => {
  const res = await ownerApi.owner.inquiries.$get(
    { query: { page: String(page), pageSize: String(pageSize) } },
    requestOptions(signal),
  );
  assertOk('/owner/inquiries', res);
  return res.json();
};

export const fetchOwnerBlogStats = async (
  {
    status,
    sort,
    page,
    pageSize,
  }: Pick<OwnerBlogStatsQuery, 'status' | 'sort'> & {
    page: number;
    pageSize: number;
  },
  signal: AbortSignal | undefined,
): Promise<OwnerBlogStats> => {
  const res = await ownerApi.owner['blog-stats'].$get(
    {
      query: {
        status,
        sort,
        page: String(page),
        pageSize: String(pageSize),
      },
    },
    requestOptions(signal),
  );
  assertOk('/owner/blog-stats', res);
  return res.json();
};

export const fetchOwnerReports = async (
  {
    type,
    page,
    pageSize,
  }: { type: string | undefined; page: number; pageSize: number },
  signal: AbortSignal | undefined,
): Promise<OwnerReportPage> => {
  const res = await ownerApi.owner.reports.$get(
    {
      query: {
        type,
        page: String(page),
        pageSize: String(pageSize),
      },
    },
    requestOptions(signal),
  );
  assertOk('/owner/reports', res);
  return res.json();
};
