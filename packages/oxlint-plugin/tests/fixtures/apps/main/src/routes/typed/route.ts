export function GET(found: boolean): Response {
  if (!found) {
    return new Response('Not Found', { status: 404 });
  }
  return new Response('demo', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
