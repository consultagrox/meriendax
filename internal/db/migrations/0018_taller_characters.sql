-- Los muñecos pueden ser más altos: hasta el doble de la altura normal.
CREATE TABLE IF NOT EXISTS character_heights (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  height INTEGER NOT NULL CHECK(height BETWEEN 80 AND 130)
);
DROP TABLE IF EXISTS character_heights_new;
CREATE TABLE character_heights_new (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  height INTEGER NOT NULL CHECK(height BETWEEN 80 AND 200)
);
INSERT INTO character_heights_new(user_id,height) SELECT user_id,height FROM character_heights;
DROP TABLE character_heights;
ALTER TABLE character_heights_new RENAME TO character_heights;
