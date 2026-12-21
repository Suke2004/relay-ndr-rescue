CREATE TABLE `calls` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant` text NOT NULL,
	`at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `window_idx` ON `calls` (`tenant`,`at`);--> statement-breakpoint
CREATE TABLE `carrier` (
	`case_id` text PRIMARY KEY NOT NULL,
	`operation` text NOT NULL,
	`outcome` text NOT NULL,
	`at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `cases` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant` text NOT NULL,
	`awb` text NOT NULL,
	`revision` integer NOT NULL,
	`payload` text NOT NULL,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tenant_shipment` ON `cases` (`tenant`,`awb`);--> statement-breakpoint
CREATE TABLE `workspaces` (
	`id` text PRIMARY KEY NOT NULL,
	`policies` text NOT NULL,
	`created` integer NOT NULL
);
