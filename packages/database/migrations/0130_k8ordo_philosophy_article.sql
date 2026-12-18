-- タグ: id は書かない。既存なら何もしない
INSERT INTO tags (name) VALUES ('k8ordo') ON CONFLICT (name) DO NOTHING;--> statement-breakpoint

-- ブログ: slug が一意なので id は書かない
INSERT INTO blogs (slug, published, created_at)
VALUES ('k8ordo-philosophy', 1, '2026-12-18T00:00:00.000Z') ON CONFLICT (slug) DO NOTHING;--> statement-breakpoint

-- ビューカウント初期化（ブログは slug で引く）
INSERT INTO blog_views (blog_id, views)
VALUES ((SELECT id FROM blogs WHERE slug = 'k8ordo-philosophy'), 0)
ON CONFLICT (blog_id) DO NOTHING;--> statement-breakpoint

-- タグ紐付け (k8ordo, React, TypeScript)
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'k8ordo-philosophy'),
  (SELECT id FROM tags WHERE name = 'k8ordo')
) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'k8ordo-philosophy'),
  (SELECT id FROM tags WHERE name = 'React')
) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'k8ordo-philosophy'),
  (SELECT id FROM tags WHERE name = 'TypeScript')
) ON CONFLICT DO NOTHING;
