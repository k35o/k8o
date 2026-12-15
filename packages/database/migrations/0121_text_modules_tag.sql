-- 新しいタグの追加（既存なら何もしない）
INSERT INTO tags (name) VALUES ('text-modules') ON CONFLICT (name) DO NOTHING;--> statement-breakpoint

-- タグ紐付け (json-modules: Baseline 2026, text-modules)
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'json-modules'),
  (SELECT id FROM tags WHERE name = 'Baseline 2026')
) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'json-modules'),
  (SELECT id FROM tags WHERE name = 'text-modules')
) ON CONFLICT DO NOTHING;
