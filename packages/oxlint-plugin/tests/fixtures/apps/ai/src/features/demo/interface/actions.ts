'use server';

import { getAllowedSession } from '@/shared/auth/allowed-session';

export async function publish(): Promise<void> {
  await getAllowedSession();
}
