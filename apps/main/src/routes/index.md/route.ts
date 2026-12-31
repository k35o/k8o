import { generateLlmsContent } from '@/features/home/interface/llms-content';

export async function GET(): Promise<Response> {
  return new Response(await generateLlmsContent(), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
}
