-- VideoObject `duration` needs a runtime length. YouTube exposes it for every
-- video in the catalogue, but the resource row never stored it, so the JSON-LD
-- had no `duration` and the page could not show a length either.
ALTER TABLE `resources` ADD `duration_seconds` integer;
--> statement-breakpoint
-- Lengths read from each video's YouTube watch page (lengthSeconds) on
-- 2026-12-13. Seconds, not minutes, so sub-hour clips stay exact.
UPDATE `resources` SET `duration_seconds` = 15639 WHERE `youtube_id` = 'HXV3zeQKqGY';
--> statement-breakpoint
UPDATE `resources` SET `duration_seconds` = 28997 WHERE `youtube_id` = 'RBSGKlAvoiM';
--> statement-breakpoint
UPDATE `resources` SET `duration_seconds` = 16012 WHERE `youtube_id` = 'rfscVS0vtbw';
--> statement-breakpoint
UPDATE `resources` SET `duration_seconds` = 9048 WHERE `youtube_id` = 'eIrMbAQSU34';
--> statement-breakpoint
UPDATE `resources` SET `duration_seconds` = 33888 WHERE `youtube_id` = 'qiQR5rTSshw';
--> statement-breakpoint
UPDATE `resources` SET `duration_seconds` = 14274 WHERE `youtube_id` = 'yE6tIle64tU';
--> statement-breakpoint
UPDATE `resources` SET `duration_seconds` = 9183 WHERE `youtube_id` = 'YcF3rhW3b6o';
--> statement-breakpoint
UPDATE `resources` SET `duration_seconds` = 4149 WHERE `youtube_id` = 'M1dKYQ7GsTg';
--> statement-breakpoint
UPDATE `resources` SET `duration_seconds` = 9480 WHERE `youtube_id` = 'pdxN9SoGLas';
