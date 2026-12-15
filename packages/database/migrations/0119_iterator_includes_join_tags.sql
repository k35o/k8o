-- 新しいタグの追加（既存なら何もしない）
INSERT INTO tags (name) VALUES ('Iterator includes()') ON CONFLICT (name) DO NOTHING;--> statement-breakpoint
INSERT INTO tags (name) VALUES ('Iterator join()') ON CONFLICT (name) DO NOTHING;--> statement-breakpoint

-- タグ紐付け (iterator-methods: Baseline 2026, Iterator includes(), Iterator join())
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'iterator-methods'),
  (SELECT id FROM tags WHERE name = 'Baseline 2026')
) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'iterator-methods'),
  (SELECT id FROM tags WHERE name = 'Iterator includes()')
) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'iterator-methods'),
  (SELECT id FROM tags WHERE name = 'Iterator join()')
) ON CONFLICT DO NOTHING;
