CREATE TABLE IF NOT EXISTS buildings (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, district TEXT NOT NULL, data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS buildings_key ON buildings(district, lower(name));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS spaces (
  id TEXT PRIMARY KEY, building_id TEXT NOT NULL REFERENCES buildings(id), unit_key TEXT NOT NULL,
  data TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(building_id, unit_key)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS ratings (
  building_id TEXT PRIMARY KEY REFERENCES buildings(id), data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS rating_scores (
  building_id TEXT NOT NULL REFERENCES buildings(id), criterion TEXT NOT NULL,
  level INTEGER CHECK(level IN (0,25,50,75,100)), PRIMARY KEY(building_id,criterion)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS history (
  id TEXT PRIMARY KEY, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL,
  actor TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS history_entity ON history(entity_type, entity_id, created_at);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS market_reports (
  id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS evidence (
  id TEXT PRIMARY KEY, building_id TEXT NOT NULL REFERENCES buildings(id),
  name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL,
  content TEXT NOT NULL, public_photo INTEGER NOT NULL DEFAULT 0 CHECK(public_photo IN (0,1))
);
