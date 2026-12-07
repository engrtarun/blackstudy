-- Reader colour now follows the cover.
--
-- `cover_color` is the dominant colour extracted from the cover image (the
-- editor does it with a canvas, the generation script decodes a small thumb).
-- The two hex columns are the advanced override; `theme`/`accent` keep their
-- preset names, with `custom` pointing at these values.
ALTER TABLE `articles` ADD COLUMN `cover_color` text;
ALTER TABLE `articles` ADD COLUMN `theme_hex` text;
ALTER TABLE `articles` ADD COLUMN `accent_hex` text;
