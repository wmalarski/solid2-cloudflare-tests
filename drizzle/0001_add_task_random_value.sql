ALTER TABLE `task` ADD `random_value` real DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE `task` SET `random_value` = abs(random() % 1000000000) / 1000000000.0;
