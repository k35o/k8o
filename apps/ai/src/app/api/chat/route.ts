import { handleChat } from '@/features/agent/interface/chat';

export const maxDuration = 300;

export function POST(req: Request): Promise<Response> {
  return handleChat(req);
}
