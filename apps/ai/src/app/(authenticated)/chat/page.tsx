import type { Metadata } from 'next';
import { Suspense } from 'react';
import type { ReactNode } from 'react';

import { verifySession } from '@/shared/auth/verify-session';

import { ChatScreen } from './_components/chat-screen';
import { NewChatPlaceholder } from './_components/new-chat-placeholder';

export const metadata: Metadata = {
  title: 'チャット',
};

const NewChat = async ({
  searchParams,
}: {
  searchParams: PageProps<'/chat'>['searchParams'];
}) => {
  await verifySession();
  // useChat の id にするので、行より先にここで決める。verifySession が connection() を
  // 呼んだあとなので、要求のたびに新しい値になる
  const threadId = crypto.randomUUID();
  // ?draft= はだれでも作れる URL なので、入力欄に入れるだけで送らない
  const { draft } = await searchParams;
  return (
    <ChatScreen
      initialDraft={typeof draft === 'string' ? draft : ''}
      initialMessages={[]}
      initialRunning={false}
      key={threadId}
      thread={{ id: threadId, title: null, model: null }}
    />
  );
};

export default function Page({ searchParams }: PageProps<'/chat'>): ReactNode {
  return (
    <Suspense fallback={<NewChatPlaceholder />}>
      <NewChat searchParams={searchParams} />
    </Suspense>
  );
}
