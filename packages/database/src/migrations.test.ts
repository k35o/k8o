import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, describe, expect, it } from 'vitest';

const migrationsFolder = join(import.meta.dirname, '../migrations');

const sqlFiles = readdirSync(migrationsFolder).filter((name) =>
  name.endsWith('.sql'),
);

type JournalEntry = { idx: number; tag: string };

const journalEntries: JournalEntry[] = JSON.parse(
  readFileSync(join(migrationsFolder, 'meta/_journal.json'), 'utf8'),
).entries;

// 0050 までの seed は id を書いて入れていて、本番の行もその id で入っているので、検査は 0051 から当てる
const FIRST_SEED_WITHOUT_LITERAL_IDS = 51;

const seedStatements = (tag: string): string[] =>
  readFileSync(join(migrationsFolder, `${tag}.sql`), 'utf8')
    .split(/;|--> statement-breakpoint/u)
    .filter((statement) =>
      /INSERT\s+INTO\s+[`"]?(?!__new_)\w+[`"]?\s*\([^)]*\)\s*VALUES/iu.test(
        statement,
      ),
    );

const workDir = mkdtempSync(join(tmpdir(), 'k8o-migrations-'));

afterAll(() => {
  rmSync(workDir, { recursive: true, force: true });
});

describe('マイグレーション', () => {
  describe('正常系', () => {
    it('空の DB にすべて当てられる（名前で引いたタグやブログが無ければ NOT NULL で落ちる）', async () => {
      const client = createClient({ url: `file:${join(workDir, 'k8o.db')}` });
      await expect(
        migrate(drizzle({ client }), { migrationsFolder }),
      ).resolves.toBeUndefined();
      client.close();
    });

    it('SQL のファイルは、すべて journal に載っている（載っていないファイルは migrate が読まない）', () => {
      const journaled = new Set(
        journalEntries.map((entry) => `${entry.tag}.sql`),
      );
      expect(sqlFiles.filter((name) => !journaled.has(name))).toStrictEqual([]);
    });

    it.each(journalEntries)(
      '$tag は statement-breakpoint の区切りごとに1文だけ書く（2文目は migrate が黙って飛ばす）',
      ({ tag }) => {
        expect(
          readFileSync(join(migrationsFolder, `${tag}.sql`), 'utf8')
            .split('--> statement-breakpoint')
            .map((chunk) =>
              chunk
                .replaceAll(/'(?:[^']|'')*'/gu, "''")
                .replaceAll(/--[^\n]*/gu, '')
                .split(';')
                .filter((statement) => statement.trim() !== ''),
            )
            .filter((statements) => statements.length > 1),
        ).toStrictEqual([]);
      },
    );

    it.each(
      journalEntries.filter(
        (entry) => entry.idx >= FIRST_SEED_WITHOUT_LITERAL_IDS,
      ),
    )(
      '$tag の seed は id を書かず、ON CONFLICT で入れ直しても落ちない',
      ({ tag }) => {
        expect(
          seedStatements(tag).filter(
            (statement) =>
              /\(\s*[`"]?id[`"]?\s*,/iu.test(statement) ||
              !/ON\s+CONFLICT/iu.test(statement),
          ),
        ).toStrictEqual([]);
      },
    );
  });
});
