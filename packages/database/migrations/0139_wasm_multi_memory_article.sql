-- wasm-multi-memory
-- 新しいタグの追加（既存なら何もしない）
INSERT INTO tags (name) VALUES ('Multi-memory') ON CONFLICT (name) DO NOTHING;--> statement-breakpoint

-- ブログレコードの追加（slug が一意なので id は書かない）
INSERT INTO blogs (slug, published, created_at)
VALUES ('wasm-multi-memory', 1, '2026-12-23T00:00:00.000Z') ON CONFLICT (slug) DO NOTHING;--> statement-breakpoint

-- ビューカウント初期化
INSERT INTO blog_views (blog_id, views)
VALUES ((SELECT id FROM blogs WHERE slug = 'wasm-multi-memory'), 0)
ON CONFLICT (blog_id) DO NOTHING;--> statement-breakpoint

-- タグ紐付け (WebAssembly, Baseline 2026, Multi-memory)
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'wasm-multi-memory'),
  (SELECT id FROM tags WHERE name = 'WebAssembly')
) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'wasm-multi-memory'),
  (SELECT id FROM tags WHERE name = 'Baseline 2026')
) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'wasm-multi-memory'),
  (SELECT id FROM tags WHERE name = 'Multi-memory')
) ON CONFLICT DO NOTHING;
