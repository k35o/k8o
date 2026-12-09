CREATE TABLE `browser_support_alerts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`dedupe_key` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `browser_support_alerts_dedupe_key_idx` ON `browser_support_alerts` (`dedupe_key`);--> statement-breakpoint
CREATE INDEX `browser_support_alerts_created_at_idx` ON `browser_support_alerts` (`created_at`);--> statement-breakpoint
-- 警報は購読者に送らず、持ち主向けの表に移す
INSERT INTO `browser_support_alerts`(`title`, `body`, `dedupe_key`, `created_at`) SELECT `title`, `body`, `dedupe_key`, `sent_at` FROM `push_logs` WHERE `kind` = 'browser_support_alert' ORDER BY `id`;--> statement-breakpoint
DELETE FROM `push_logs` WHERE `kind` = 'browser_support_alert';--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_push_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`url` text,
	`dedupe_key` text NOT NULL,
	`succeeded` integer DEFAULT 0 NOT NULL,
	`failed` integer DEFAULT 0 NOT NULL,
	`sent_at` text NOT NULL,
	CONSTRAINT "push_logs_kind_check" CHECK("__new_push_logs"."kind" IN ('readings_updated', 'browser_support_updated'))
);
--> statement-breakpoint
INSERT INTO `__new_push_logs`("id", "kind", "title", "body", "url", "dedupe_key", "succeeded", "failed", "sent_at") SELECT "id", "kind", "title", "body", "url", "dedupe_key", "succeeded", "failed", "sent_at" FROM `push_logs`;--> statement-breakpoint
DROP TABLE `push_logs`;--> statement-breakpoint
ALTER TABLE `__new_push_logs` RENAME TO `push_logs`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `push_logs_dedupe_key_idx` ON `push_logs` (`dedupe_key`);--> statement-breakpoint
CREATE INDEX `push_logs_sent_at_idx` ON `push_logs` (`sent_at`);