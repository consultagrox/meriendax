ALTER TABLE character_items ADD COLUMN obtainable INTEGER NOT NULL DEFAULT 1 CHECK(obtainable IN (0,1));
