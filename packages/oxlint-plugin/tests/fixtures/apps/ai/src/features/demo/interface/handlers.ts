import { getAllowedSession } from '@/shared/auth/allowed-session';

export async function handleDemo(): Promise<Response> {
  return new Response('demo');
}

export async function handleGated(): Promise<Response> {
  const session = await getAllowedSession();
  return new Response(String(session));
}

export const formatDemo = (value: string): string => value;
