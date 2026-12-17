-- Permiso para abrir recepciones sin ser administrador: quien lo tiene organiza y cobra
-- sus propias recepciones, sin tocar catálogo, personas ni recepciones de otros.
ALTER TABLE users ADD COLUMN can_organize INTEGER NOT NULL DEFAULT 0 CHECK(can_organize IN (0,1));
