-- 新しいタグの追加（既存なら何もしない）
INSERT INTO tags (name) VALUES ('popover="hint"') ON CONFLICT (name) DO NOTHING;--> statement-breakpoint

-- タグ紐付け (popover: Baseline 2026, popover="hint")
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'popover'),
  (SELECT id FROM tags WHERE name = 'Baseline 2026')
) ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO blog_tag (blog_id, tag_id) VALUES (
  (SELECT id FROM blogs WHERE slug = 'popover'),
  (SELECT id FROM tags WHERE name = 'popover="hint"')
) ON CONFLICT DO NOTHING;
