CREATE TABLE IF NOT EXISTS `audit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_email` text NOT NULL,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text,
	`old_value` text,
	`new_value` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `features` (
	`id` text PRIMARY KEY NOT NULL,
	`map_id` text DEFAULT 'auja' NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`category` text,
	`subtype` text,
	`risk_type` text,
	`likelihood` integer,
	`impact` integer,
	`risk_score` integer,
	`risk_level` text,
	`status` text,
	`verification_status` text DEFAULT 'يحتاج تحقق' NOT NULL,
	`source` text,
	`notes` text,
	`geometry` text NOT NULL,
 `extra_data` text,
 `metadata` text NOT NULL DEFAULT '{}',
 `revision` integer NOT NULL DEFAULT 1,
	`visible` integer DEFAULT 1 NOT NULL,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`deleted_by` text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `layers` (
	`id` text PRIMARY KEY NOT NULL,
	`map_id` text NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`visible` integer DEFAULT 1 NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `maps` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`region` text NOT NULL,
	`visible` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `users` (
	`email` text PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`role` text DEFAULT 'viewer' NOT NULL,
	`active` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`password_hash` text,
 `map_scope` text NOT NULL DEFAULT '[]',
 `last_login_at` text
);

CREATE TABLE IF NOT EXISTS `backups` (
	`id` text PRIMARY KEY NOT NULL,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL,
	`item_count` integer NOT NULL,
	`map_id` text NOT NULL DEFAULT 'auja',
 `payload` text NOT NULL
);


CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, email TEXT NOT NULL REFERENCES users(email), expires_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS features_map ON features(map_id,visible,deleted_at);
CREATE INDEX IF NOT EXISTS sessions_email ON sessions(email);

CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS incidents (
 id TEXT PRIMARY KEY NOT NULL,
 map_id TEXT NOT NULL REFERENCES maps(id),
 payload TEXT NOT NULL,
 created_by TEXT NOT NULL,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS incidents_map ON incidents(map_id,updated_at);

CREATE TABLE IF NOT EXISTS schema_migrations(version TEXT PRIMARY KEY,applied_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS field_context(id TEXT PRIMARY KEY,map_id TEXT NOT NULL REFERENCES maps(id),name TEXT NOT NULL,geometry TEXT NOT NULL,payload TEXT NOT NULL,metadata TEXT NOT NULL,visible INTEGER NOT NULL DEFAULT 1,created_by TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,deleted_at TEXT);
CREATE INDEX IF NOT EXISTS field_context_map ON field_context(map_id,deleted_at);
