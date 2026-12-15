-- 新しいタグの追加（既存なら何もしない）
INSERT INTO tags (name) VALUES ('highlightsFromPoint()') ON CONFLICT (name) DO NOTHING;--> statement-breakpoint

-- タグ紐付け (highlight: highlightsFromPoint())
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'highlight'),
  (SELECT id FROM tags WHERE name = 'highlightsFromPoint()')
) ON CONFLICT DO NOTHING;
