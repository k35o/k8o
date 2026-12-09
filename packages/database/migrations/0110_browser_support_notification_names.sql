-- Browser Support の更新の通知を、その版で変わった機能の数と名前にする。強制の再同期で同じ版を
-- 2 回残していることがあるので、版ごとに最後の同期の分だけを使う
WITH `batches` AS (
	SELECT `upstream_version`, max(`changed_at`) AS `changed_at` FROM `browser_support_feature_changes` GROUP BY `upstream_version`
), `ranked` AS (
	SELECT
		`changes`.`upstream_version`,
		`changes`.`status`,
		`changes`.`feature_name`,
		row_number() OVER (PARTITION BY `changes`.`upstream_version`, `changes`.`status` ORDER BY `changes`.`id`) AS `position`
	FROM `browser_support_feature_changes` AS `changes`
	JOIN `batches` ON `batches`.`upstream_version` = `changes`.`upstream_version` AND `batches`.`changed_at` = `changes`.`changed_at`
), `by_status` AS (
	SELECT
		`upstream_version`,
		`status`,
		count(*) AS `total`,
		(SELECT group_concat(`shown`.`feature_name`, '、') FROM (SELECT `feature_name` FROM `ranked` AS `inner` WHERE `inner`.`upstream_version` = `ranked`.`upstream_version` AND `inner`.`status` = `ranked`.`status` AND `inner`.`position` <= 5 ORDER BY `inner`.`position`) AS `shown`) AS `names`
	FROM `ranked`
	GROUP BY `upstream_version`, `status`
), `versions` AS (
	SELECT
		`upstream_version`,
		sum(CASE WHEN `status` = 'newly' THEN `total` ELSE 0 END) AS `newly`,
		sum(CASE WHEN `status` = 'widely' THEN `total` ELSE 0 END) AS `widely`,
		max(CASE WHEN `status` = 'newly' THEN `names` || CASE WHEN `total` > 5 THEN 'ほか' || (`total` - 5) || '件' ELSE '' END END) AS `newly_names`,
		max(CASE WHEN `status` = 'widely' THEN `names` || CASE WHEN `total` > 5 THEN 'ほか' || (`total` - 5) || '件' ELSE '' END END) AS `widely_names`
	FROM `by_status`
	GROUP BY `upstream_version`
)
UPDATE `push_logs` SET
	`title` = CASE
		WHEN `versions`.`newly` > 0 AND `versions`.`widely` > 0 THEN `versions`.`newly` || '件の機能がBaseline Newly available、' || `versions`.`widely` || '件がWidely availableになりました'
		WHEN `versions`.`newly` > 0 THEN `versions`.`newly` || '件の機能がBaseline Newly availableになりました'
		ELSE `versions`.`widely` || '件の機能がBaseline Widely availableになりました' END,
	`body` = CASE
		WHEN `versions`.`newly` > 0 AND `versions`.`widely` > 0 THEN 'Newly available: ' || `versions`.`newly_names` || ' / Widely available: ' || `versions`.`widely_names`
		WHEN `versions`.`newly` > 0 THEN 'Newly available: ' || `versions`.`newly_names`
		ELSE 'Widely available: ' || `versions`.`widely_names` END
FROM `versions`
WHERE `push_logs`.`kind` = 'browser_support_updated' AND `versions`.`upstream_version` = substr(`push_logs`.`dedupe_key`, 18);