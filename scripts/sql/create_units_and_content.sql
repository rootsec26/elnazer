-- ------------------------------------------------------------
-- SQL script to create the new Units & Content system
-- ------------------------------------------------------------

-- 1. Drop old, broken tables if they exist.
--    These tables are no longer used in the new architecture.
DROP TABLE IF EXISTS quiz_questions;
DROP TABLE IF EXISTS quiz_display_settings;
DROP TABLE IF EXISTS old_units;
DROP TABLE IF EXISTS old_content_items;

-- 2. Create new tables

-- Table: units
CREATE TABLE units (
    id            SERIAL PRIMARY KEY,
    level_id      INTEGER NOT NULL,               -- reference to the level this unit belongs to
    title         VARCHAR(255) NOT NULL,
    description   TEXT,
    order_index   INTEGER NOT NULL DEFAULT 0,
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Table: content_items
CREATE TABLE content_items (
    id            SERIAL PRIMARY KEY,
    unit_id       INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    title         VARCHAR(255) NOT NULL,
    type          VARCHAR(20) NOT NULL CHECK (type IN ('video', 'file', 'quiz')),
    url           TEXT,                           -- for video/file URLs or embed codes
    embed_code    TEXT,                           -- optional embed HTML for videos
    order_index   INTEGER NOT NULL DEFAULT 0,
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Optional: Indexes for faster look‑ups
CREATE INDEX idx_units_level_id ON units(level_id);
CREATE INDEX idx_content_items_unit_id ON content_items(unit_id);
CREATE INDEX idx_content_items_type ON content_items(type);

-- ------------------------------------------------------------
-- End of script
-- ------------------------------------------------------------