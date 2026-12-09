-- Quote commentary support for X-style Repost vs Quote on article reposts.
ALTER TABLE `article_reposts` ADD COLUMN `quote_note` text;
