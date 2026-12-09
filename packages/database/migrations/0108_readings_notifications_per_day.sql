-- Readings の通知のキーを、送った日（UTC）から、通知した日（その前日）に移す。キーは一意なので、
-- 1 行ずつ書き換える途中でぶつからないよう、いったん別の頭に退かせてから戻す
UPDATE `push_logs` SET `dedupe_key` = 'readings-day:' || date(substr(`dedupe_key`, 10), '-1 day') WHERE `kind` = 'readings_updated' AND `dedupe_key` GLOB 'readings:[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]';--> statement-breakpoint
-- 記事の無い日は通知しないので、その日の通知の記録を消す
DELETE FROM `push_logs` WHERE `dedupe_key` GLOB 'readings-day:*' AND NOT EXISTS (SELECT 1 FROM `articles` WHERE date(`articles`.`published_at`, '+9 hours') = substr(`push_logs`.`dedupe_key`, 14));--> statement-breakpoint
-- その日のまとめ（無ければ記事の数）を本文にし、その日の段へ案内する
WITH `days` AS (
	SELECT `id`, substr(`dedupe_key`, 14) AS `day` FROM `push_logs` WHERE `dedupe_key` GLOB 'readings-day:*'
), `readings` AS (
	SELECT
		`days`.`id`,
		`days`.`day`,
		(SELECT count(*) FROM `articles` WHERE date(`articles`.`published_at`, '+9 hours') = `days`.`day`) AS `article_count`,
		(SELECT `overview` FROM `reading_digests` WHERE `reading_digests`.`date` = `days`.`day`) AS `overview`
	FROM `days`
)
UPDATE `push_logs` SET
	`dedupe_key` = 'readings:' || `readings`.`day`,
	`title` = CAST(strftime('%m', `readings`.`day`) AS integer) || '月' || CAST(strftime('%d', `readings`.`day`) AS integer) || '日(' || substr('日月火水木金土', CAST(strftime('%w', `readings`.`day`) AS integer) + 1, 1) || ')のReadings（' || `readings`.`article_count` || '本）',
	`body` = coalesce(`readings`.`overview`, `readings`.`article_count` || '本の記事を追加しました。'),
	`url` = 'https://k8o.me/reading-list#' || `readings`.`day`
FROM `readings`
WHERE `push_logs`.`id` = `readings`.`id`;