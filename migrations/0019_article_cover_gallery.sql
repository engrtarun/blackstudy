-- Up to 3 adjusted covers per article (url, credit, focal point X/Y, zoom, fit).
ALTER TABLE `articles` ADD COLUMN `cover_gallery_json` text;
