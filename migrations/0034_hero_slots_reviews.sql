-- Fill the two spare default slots: 8 becomes the latest approved student
-- review, 9 becomes a second subject spotlight. Both stay editable/deletable
-- from /admin/feed like every other slot.
UPDATE `hero_slots`
SET `source` = 'auto', `auto_key` = 'review', `enabled` = 1, `updated_at` = datetime('now')
WHERE `position` = 8;
--> statement-breakpoint
UPDATE `hero_slots`
SET `source` = 'auto', `auto_key` = 'subjectNext', `enabled` = 1, `updated_at` = datetime('now')
WHERE `position` = 9;
