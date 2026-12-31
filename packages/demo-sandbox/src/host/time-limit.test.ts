import { runInNewContext } from 'node:vm';

import { describe, expect, it, vi } from 'vitest';

import { addTimeLimit } from './time-limit.ts';

// 要素や字が count 個ある文書の代わり
const documentOf = (
  count: number,
): {
  documentElement: { style: { display?: string } };
  createTreeWalker: () => { nextNode: () => boolean };
} => {
  let left = count;
  return {
    documentElement: { style: {} },
    createTreeWalker: () => ({ nextNode: () => (left -= 1) >= 0 }),
  };
};

// 時計は、見るたびに0.5ミリ秒進み、work(ms) を呼ぶと ms だけ進む。見張りが効かなければ、timeout が止める。timeout は、続きの
// microtask には効かないので、そこで回すループには、見張りが無くても終わる回数を付ける
const run = (code: string, globals: object = {}): unknown => {
  let now = 1000;
  return runInNewContext(
    addTimeLimit(code),
    {
      performance: { now: () => (now += 0.5) },
      work: (ms: number): void => {
        now += ms;
      },
      parent: { postMessage: () => {} },
      document: documentOf(0),
      setTimeout,
      Error,
      ...globals,
    },
    { timeout: 1000 },
  );
};

// 関数を levels 段呼んでから、task を呼ぶ
const nested = <T>(levels: number, task: () => T): (() => T) =>
  Array.from({ length: levels }).reduce<() => T>(
    (inner) => () => inner(),
    task,
  );

const nextTask = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve);
  });

// 溜まった処理まで動かし、埋め込む側へ届いた知らせを返す
const runAndListen = async (
  code: string,
  globals: object = {},
): Promise<{ told: object[]; isSettled: boolean }> => {
  const told: object[] = [];
  let isSettled = false;
  const parent = {
    // 本物と同じように、スタックの残りが少なければあふれる。vm の中で作られた知らせを写し取り、こちらの Object に
    // そろえてから比べる
    postMessage: (message: object): void => {
      nested(200, () => told.push({ ...message }))();
    },
  };
  const start = async (): Promise<void> => {
    await run(code, { parent, ...globals });
  };
  void start()
    .catch(() => undefined)
    .finally(() => {
      isSettled = true;
    });
  await nextTask();
  return { told, isSettled };
};

const stoppedAt = (line: number): object => ({
  type: 'k8o-demo:error',
  message:
    '1秒たっても終わらないので、JS を止めました。もう一度実行するまで動きません。',
  line,
});

// 渡された関数を1500回呼び、投げたか返したかを results へ積む
const callInto =
  (results: unknown[]) =>
  (task: () => unknown): void => {
    for (let i = 0; i < 1500; i += 1) {
      try {
        results.push(task());
      } catch {
        results.push('投げた');
      }
    }
  };

// 見張りのほうが先にあふれるように、時計を見るのに関数を100段呼ぶ。時計は、あふれたときだけ0.1秒進む
const deepClock = (): { now: () => number } => {
  let now = 1000;
  const read = nested(100, () => now);
  return {
    now: () => {
      try {
        return read();
      } catch (error) {
        now += 100;
        throw error;
      }
    },
  };
};

describe('addTimeLimit', () => {
  describe('正常系', () => {
    it.each([
      'while (true) {}',
      'while (true);',
      'for (;;) {}',
      'do {} while (true)',
      "for (const a of 'a'.repeat(100)) work(100);",
      "for (const a in 'a'.repeat(100)) work(100);",
      'for (;;) for (;;);',
      'if (true) { while (true) {} }',
      'class A { a() { for (;;); } } new A().a()',
    ])('終わらないループ（%s）を1秒で止める', (code) => {
      expect(() => run(code)).toThrow(/1秒/u);
    });

    it.each([
      'function f(n) { if (n > 0) { f(n - 1); f(n - 1); } } f(60);',
      'const f = function (n) { if (n > 0) { f(n - 1); f(n - 1); } }; f(60);',
      'const f = (n) => { if (n > 0) { f(n - 1); f(n - 1); } }; f(60);',
      'const f = (n) => n < 1 || (f(n - 1) && f(n - 1)); f(60);',
      'class A { a(n) { if (n > 0) { this.a(n - 1); this.a(n - 1); } } } new A().a(60);',
      'class A { constructor(n) { if (n > 0) { new A(n - 1); new A(n - 1); } } } new A(60);',
    ])('終わらない再帰（%s）を1秒で止める', (code) => {
      expect(() => run(code)).toThrow(/1秒/u);
    });

    it('組み込みの処理が何度も呼ぶ関数は、合わせて1.1秒で止める', () => {
      expect(
        run(
          'let n = 0; try { Array.from({ length: 100 }, () => { work(100); n += 1; }); } catch {} n',
        ),
      ).toBe(11);
    });

    it('await だけで回り、ほかの処理に譲らないループも止める', async () => {
      await expect(
        runAndListen(
          '(async () => { for (let i = 0; i < 100000; i++) await 0; })()',
        ),
      ).resolves.toMatchObject({ told: [stoppedAt(1)] });
    });

    it.each([
      'while (true) { work(100); n += 1; }',
      '(() => { while (true) { work(100); n += 1; } })();',
      'for (let i = 0; i < 2000; i++); while (true) { work(100); n += 1; }',
    ])('1周に0.1秒かかるループ（%s）も、1秒で止める', (code) => {
      expect(run(`let n = 0; try { ${code} } catch {} n`)).toBe(10);
    });

    it('終わるループは、同じ結果のまま動く', () => {
      expect(run('let n = 0; for (let i = 0; i < 10; i++) n += i; n')).toBe(45);
    });

    it.each([
      ['(() => ({ a: 1 }))().a', 1],
      ['(() => (1, 2))()', 2],
      ['((a) => (b) => a + b)(1)(2)', 3],
      ['((a, b = () => a) => b())(4)', 4],
      ['const f = () => 5 // 6\nf()', 5],
      ['let f; for (const a of [5, 6]) f = () => a\nf()', 6],
      ['[...(function* () { yield 0; yield 0; })()].length', 2],
      [
        'class A { a = 3; } class B extends A { constructor() { super(); this.b = 5; } get c() { return this.a + this.b; } } new B().c',
        8,
      ],
    ])('終わる関数（%s）は、同じ結果のまま動く', (code, result) => {
      expect(run(code)).toBe(result);
    });

    it.each([
      ['const a = 1\n  await 0\n  return a', 1],
      ['return (async () => await 2)()', 2],
      ['return await await 3', 3],
      ['return -await 4 + (await [5])[0]', 1],
      ['const [a, { b }] = await [1, { b: 6 }]; return b', 6],
      [
        'const a = []; for (const b of [1, 2]) await a.push(b); return a.length',
        2,
      ],
      [
        'const a = []; for (const b of [1]) a.push(b);await 0; return a.length',
        1,
      ],
    ])('await で待つ処理（%j）は、同じ結果のまま動く', async (code, result) => {
      await expect(run(`(async () => { ${code} })()`)).resolves.toBe(result);
    });

    it('軽いループが遅くならないように、時計を見る回を少しずつ減らし、32周に1回にする', () => {
      const now = vi.fn(() => 5000);
      run('for (let i = 0; i <= 496 + 32 * 100; i++);', {
        performance: { now },
      });

      expect(now).toHaveBeenCalledTimes(32 + 100);
    });

    it.each([
      ['1周ごとに倍の重さになる', 'work(ms); spent += ms; ms *= 2;'],
      [
        '4周目から1周に0.2秒かかる',
        'ms += 1; if (ms > 4) { work(200); spent += 200; }',
      ],
    ])('%sループも、返事を待つ3秒より先に止める', (_, body) => {
      expect(
        run(
          `let ms = 1e-5; let spent = 0; try { while (true) { ${body} } } catch {} spent`,
        ),
      ).toBeLessThan(2000);
    });

    it.each([
      [
        '続けて予約した',
        `new Promise((done, fail) => {
  const next = (left) => {
    try {
      for (let i = 0; i < 2; i++) work(400);
    } catch (error) {
      fail(error);
    }
    if (left === 0) done('終わった');
    else setTimeout(next, 0, left - 1);
  };
  next(5);
})`,
      ],
      [
        '一度に予約した',
        `Promise.all(Array.from({ length: 5 }, async () => {
  await new Promise((done) => setTimeout(done));
  for (let i = 0; i < 2; i++) work(400);
})).then(() => '終わった')`,
      ],
    ])(
      '%s処理は、どれも1秒より短ければ、合わせて1秒を超えても止めない',
      async (_, code) => {
        await expect(run(code)).resolves.toBe('終わった');
      },
    );

    it.each([
      '0;\n0;\nwhile (true) {}',
      '0;\n0;\nwhile (true);',
      '0;\n0;\nwhile (true)\n  0;',
      '0;\n0;\nwhile (\n  true\n) {}',
      '0;\n0;\nconst f = (n) => n < 1 || (f(n - 1) && f(n - 1));\nf(60);',
      '0;\n0;\nconst f = (\n  n,\n) => n < 1 || (f(n - 1) && f(n - 1));\nf(60);',
    ])(
      '止めた理由を、ループや関数の始まりの行と一緒に知らせる（%j）',
      async (code) => {
        await expect(runAndListen(code)).resolves.toMatchObject({
          told: [stoppedAt(3)],
        });
      },
    );

    it.each([
      ['エラーを受ける', '0;\ntry { while (true); } catch {}'],
      [
        'エラーを受けて、関数を呼び続ける',
        '0;\ntry { while (true); } catch {}\ncall(() => {});',
      ],
      [
        '並べた Promise のエラーを受けて、関数を呼び続ける',
        `for (let i = 0; i < 1500; i++) Promise.resolve().then(() => {
  for (let j = 0; j < 1000; j++) work(10);
}).finally(() => {}).catch(() => {});`,
      ],
    ])(
      'js が%sときも、最初に止めた理由と行を、1回だけ知らせる',
      async (_, code) => {
        await expect(
          runAndListen(code, { call: callInto([]) }),
        ).resolves.toMatchObject({ told: [stoppedAt(2)] });
      },
    );

    it('止めた理由は、ループの中で溜めた処理より先に知らせる', async () => {
      const order: string[] = [];
      // 組み込みの関数は、止めたあとも動く
      const settled = order.push.bind(order);
      run(
        "try { while (true) Promise.resolve('溜めた処理').then(settled); } catch {}",
        { settled, parent: { postMessage: () => order.push('知らせ') } },
      );
      await nextTask();

      expect(order.slice(0, 2)).toStrictEqual(['知らせ', '溜めた処理']);
    });

    it.each([
      ['まだ動いていないループ', '', 'while (true) n += 1;'],
      ['まだ動いていない関数', '', '(() => { n += 1; })();'],
      [
        '何度も動いた関数',
        'const f = () => { n += 1; }; for (let i = 0; i < 100; i++) f();',
        'f();',
      ],
    ])('一度止めたら、%sも動かさずに止める', (_, before, after) => {
      expect(
        run(
          `let n; ${before} try { while (true); } catch {} n = 0; try { ${after} } catch {} n`,
        ),
      ).toBe(0);
    });

    it.each([
      ['1万個までなら、止まったところまでの結果を残す', 10_000, undefined],
      ['1万個を超えたら、描くのに何十秒も固まるので、隠す', 10_001, 'none'],
    ])('js が足した要素や字が%s', async (_, count, display) => {
      const document = documentOf(count);
      const { told } = await runAndListen('while (true);', { document });

      expect(document.documentElement.style.display).toBe(display);
      expect(told).toStrictEqual([stoppedAt(1)]);
    });

    it('一度止めたら、関数が投げるのは1000回までにし、そのあとは動かさずに返す', () => {
      const results: unknown[] = [];
      run("try { while (true); } catch {} call(() => '動いた');", {
        call: callInto(results),
      });

      expect(new Set(results.slice(0, 1000))).toStrictEqual(
        new Set(['投げた']),
      );
      expect(new Set(results.slice(1000))).toStrictEqual(new Set([undefined]));
    });

    it('一度止めたら、関数が投げなくなったあとも、ループは動かさずに止める', () => {
      expect(() =>
        run(
          'try { while (true); } catch {} call(() => {}); for (const a of [1]);',
          { call: callInto([]) },
        ),
      ).toThrow(/1秒/u);
    });

    it.each([
      [
        '関数',
        'const load = async (i = 0) => { await work(1); if (i < 1e5) await load(i + 1); };',
      ],
      [
        '関数の中のループ',
        'const load = async () => { for (let i = 0; i < 1e5; i++) await work(1); };',
      ],
    ])(
      'async の%sは、止めたら、呼んだ側に戻らずに待ち続ける',
      async (_, load) => {
        await expect(
          runAndListen(`0;\n${load}\nload();`),
        ).resolves.toStrictEqual({ told: [stoppedAt(2)], isSettled: false });
      },
    );

    it.each([
      ['続き', 'await 0; step();'],
      ['for await のループ', 'for await (const a of [1, 2]) step();'],
    ])(
      '一度止めたら、async の関数の中で待っていた%sも、動かさずに待ち続ける',
      async (_, body) => {
        const step = vi.fn();
        const { told } = await runAndListen(
          `for (let i = 0; i < 100; i++) (async () => { ${body} })();
try { while (true) work(10); } catch {}`,
          { step },
        );

        expect(told).toStrictEqual([stoppedAt(2)]);
        expect(step).not.toHaveBeenCalled();
      },
    );

    it('ループも関数の呼び出しも無く、await の続きだけで1秒を超える処理も止めて、待っていた行を知らせる', async () => {
      const step = vi.fn();
      const { told } = await runAndListen(
        '(async () => {\n  await work(600);\n  await work(600);\n  step();\n})();',
        { step },
      );

      expect(told).toStrictEqual([stoppedAt(3)]);
      expect(step).not.toHaveBeenCalled();
    });

    it('前の処理が終わって時計を戻したあとも、次の処理の終わらないループを1秒で止める', async () => {
      await expect(
        runAndListen(`(async () => {
  for (let i = 0; i < 2; i++);
  await new Promise((done) => setTimeout(done));
  for (let i = 0; i < 100; i++) work(100);
})()`),
      ).resolves.toMatchObject({ told: [stoppedAt(4)] });
    });

    it('待った値を並べられないときも、エラーの行は、並べた行になる', async () => {
      await expect(
        run('0;\n0;\n(async () => { [...await 5]; })();'),
      ).rejects.toThrow(
        expect.objectContaining({ stack: expect.stringMatching(/:3:\d+/u) }),
      );
    });

    it('深いかっこの中に同じ名前の組を並べた2万字の正規表現も、すぐに読む', () => {
      const code = `/${'(?:'.repeat(400)}${'(?<a>)|'.repeat(2600)}${')'.repeat(400)}/;`;
      const start = performance.now();
      addTimeLimit(code);

      expect(performance.now() - start).toBeLessThan(1000);
    });

    it('最上位の await も読む', () => {
      expect(() => addTimeLimit('await 0;')).not.toThrow();
    });

    it('行の番号をずらさない', () => {
      expect(
        addTimeLimit('a;\nfor (;;) {\n}\nconst b = () =>\n  c;').split('\n'),
      ).toHaveLength(5);
    });
  });

  describe('異常系', () => {
    it('終わらないループが関数を呼んでいても、知らせる行は、関数ではなくループの行になる', async () => {
      await expect(
        runAndListen(
          'const f = () => work(10);\nwhile (true) [1, 2, 3].forEach(f);',
        ),
      ).resolves.toMatchObject({ told: [stoppedAt(2)] });
    });

    it('無限の再帰が見張りの中であふれても、エラーの種類は変わらず、行は再帰する関数の行になる', () => {
      expect(() =>
        run('0;\n0;\nconst f = (n) => f(n + 1) + 1;\nf(0);', {
          performance: deepClock(),
        }),
      ).toThrow(
        expect.objectContaining({
          name: 'RangeError',
          message: 'Maximum call stack size exceeded',
          // 投げ直した所の行は、stack の頭に別に付く
          stack: expect.stringMatching(/exceeded\n +at [^\n]*:3:/u),
        }),
      );
    });

    it('見張りの中であふれても、あふれを捕まえて続ける再帰を1秒で止めて知らせる', async () => {
      await expect(
        runAndListen('const f = () => { try { f(); } catch {} f(); }; f();', {
          performance: deepClock(),
        }),
      ).resolves.toStrictEqual({ told: [stoppedAt(1)], isSettled: true });
    });

    it('読めない構文は、見張れないまま動かさずに投げる', () => {
      expect(() => addTimeLimit('const = 1;')).toThrow(SyntaxError);
    });
  });

  describe('エッジケース', () => {
    it('時計を見る回を減らしていても、async の関数を25段たどって待つ終わらないループを止める', async () => {
      let now = 1000;
      const chain = Array.from(
        { length: 25 },
        (_, i) => `const f${i + 1} = async () => { await f${i}(); };`,
      ).join(' ');

      await expect(
        runAndListen(
          `const f0 = async () => {}; ${chain} (async () => { for (let i = 0; i < 1000; i++) { await f25(); if (i === 600) wait(); } })()`,
          {
            performance: { now: () => (now += 0.01) },
            wait: () => {
              now += 2000;
            },
          },
        ),
      ).resolves.toMatchObject({ told: [stoppedAt(1)] });
    });

    it.each([
      ['static ブロック', 'class A { static { while (true); } }'],
      ['async ではない関数', '(() => { while (true); })();'],
    ])(
      'async の関数の中にあっても、await を書けない所（%s）のループは投げる',
      async (_, code) => {
        await expect(run(`(async () => { ${code} })()`)).rejects.toThrow(
          /1秒/u,
        );
      },
    );

    it('例の js が performance.now を差し替えても、終わるループの結果は変わらない', () => {
      expect(
        run(
          'const { now } = performance; performance.now = () => now() * 2; let n = 0; for (; n < 10; n++); n',
        ),
      ).toBe(10);
    });

    it('例の js が performance.now を進まない時計に差し替えても、終わらないループを止める', () => {
      expect(() => run('performance.now = () => 0; while (true);')).toThrow(
        /1秒/u,
      );
    });

    it('例の js が配列の fill を自分で書いても、終わらないループを止めて知らせる', async () => {
      await expect(
        runAndListen(
          'Array.prototype.fill = function () { for (const a of this); };\nwhile (true);',
        ),
      ).resolves.toMatchObject({ told: [stoppedAt(2)] });
    });

    it('例の js が、見張りの使う名前を最上位に作っても、終わるループの結果は変わらない', () => {
      expect(
        run(
          'let n = 0; for (; n < 10; n++); const performance = 1, parent = 1, document = 1, Error = 1; n',
        ),
      ).toBe(10);
    });

    it.each([
      ['while (true);', true],
      ['(async () => { for (let i = 0; i < 100000; i++) await 0; })();', false],
    ])(
      '例の js が、見張りの使う名前を最上位に作っても、終わらない処理（%s）を止めて知らせる',
      async (code, isSettled) => {
        await expect(
          runAndListen(
            `${code} const performance = 1, parent = 1, document = 1, Error = 1, Promise = 1;`,
          ),
        ).resolves.toStrictEqual({ told: [stoppedAt(1)], isSettled });
      },
    );
  });
});
