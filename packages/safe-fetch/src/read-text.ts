/**
 * 応答の本文を、受け取った大きさを数えながら読む。`maxBytes` を超えたら受け取るのをやめ、
 * `overflow` が `throw` なら投げ、`truncate` ならそれまでに受け取った分を返す。
 *
 * 大きさは content-length ではなく、受け取った分で見る。content-length は付かないことも、
 * 実際より小さいこともある
 */
export const readText = async (
  response: Response,
  { maxBytes, overflow }: { maxBytes: number; overflow: 'throw' | 'truncate' },
): Promise<string> => {
  const decoder = new TextDecoder();
  let text = '';
  let received = 0;
  // 途中で抜けると、for await が残りの受け取りを止める
  for await (const chunk of response.body ?? []) {
    received += chunk.byteLength;
    if (received > maxBytes && overflow === 'throw') {
      throw new Error(`本文が上限（${maxBytes} バイト）を超えた`);
    }
    text += decoder.decode(chunk, { stream: true });
    if (received >= maxBytes && overflow === 'truncate') {
      break;
    }
  }
  return text + decoder.decode();
};

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest;

  const streamOf = (chunks: Array<Uint8Array<ArrayBuffer>>) => {
    const rest = [...chunks];
    let canceled = false;
    const body = new ReadableStream<Uint8Array<ArrayBuffer>>(
      {
        pull(controller) {
          const chunk = rest.shift();
          if (chunk === undefined) {
            controller.close();
          } else {
            controller.enqueue(chunk);
          }
        },
        cancel() {
          canceled = true;
        },
      },
      { highWaterMark: 0 },
    );
    return { response: new Response(body), isCanceled: () => canceled };
  };

  describe('readText', () => {
    describe('正常系', () => {
      it('上限までの本文を、分かれて届いた文字もつないで返す', async () => {
        const bytes = new TextEncoder().encode('あいう');
        const { response } = streamOf([bytes.slice(0, 4), bytes.slice(4)]);

        await expect(
          readText(response, { maxBytes: 9, overflow: 'throw' }),
        ).resolves.toBe('あいう');
      });

      it('本文の無い応答は、空の文字列を返す', async () => {
        await expect(
          readText(new Response(null), { maxBytes: 1, overflow: 'throw' }),
        ).resolves.toBe('');
      });
    });

    describe('上限を超えたとき', () => {
      const chunks = ['aa', 'bb', 'cc', 'dd'].map((text) =>
        new TextEncoder().encode(text),
      );

      it('throw なら投げ、残りを受け取らない', async () => {
        const { response, isCanceled } = streamOf(chunks);

        await expect(
          readText(response, { maxBytes: 3, overflow: 'throw' }),
        ).rejects.toThrow('本文が上限（3 バイト）を超えた');
        expect(isCanceled()).toBe(true);
      });

      it('truncate ならそれまでの本文を返し、残りを受け取らない', async () => {
        const { response, isCanceled } = streamOf(chunks);

        await expect(
          readText(response, { maxBytes: 3, overflow: 'truncate' }),
        ).resolves.toBe('aabb');
        expect(isCanceled()).toBe(true);
      });
    });
  });
}
