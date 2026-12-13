-- 新しいタグの追加（既存なら何もしない）
INSERT INTO tags (name) VALUES ('<link rel="expect">') ON CONFLICT (name) DO NOTHING;--> statement-breakpoint

-- タグ紐付け (blocking-render, cross-document-view-transitions)
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'blocking-render'),
  (SELECT id FROM tags WHERE name = '<link rel="expect">')
) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'cross-document-view-transitions'),
  (SELECT id FROM tags WHERE name = '<link rel="expect">')
) ON CONFLICT DO NOTHING;
