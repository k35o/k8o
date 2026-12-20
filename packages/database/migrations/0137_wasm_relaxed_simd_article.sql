-- wasm-relaxed-simd
-- 新しいタグの追加（既存なら何もしない）
INSERT INTO tags (name) VALUES ('Relaxed SIMD') ON CONFLICT (name) DO NOTHING;--> statement-breakpoint

-- ブログレコードの追加（slug が一意なので id は書かない）
INSERT INTO blogs (slug, published, created_at)
VALUES ('wasm-relaxed-simd', 1, '2026-12-20T00:00:00.000Z') ON CONFLICT (slug) DO NOTHING;--> statement-breakpoint

-- ビューカウント初期化
INSERT INTO blog_views (blog_id, views)
VALUES ((SELECT id FROM blogs WHERE slug = 'wasm-relaxed-simd'), 0)
ON CONFLICT (blog_id) DO NOTHING;--> statement-breakpoint

-- タグ紐付け (WebAssembly, Baseline 2026, Relaxed SIMD)
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'wasm-relaxed-simd'),
  (SELECT id FROM tags WHERE name = 'WebAssembly')
) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'wasm-relaxed-simd'),
  (SELECT id FROM tags WHERE name = 'Baseline 2026')
) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'wasm-relaxed-simd'),
  (SELECT id FROM tags WHERE name = 'Relaxed SIMD')
) ON CONFLICT DO NOTHING;
