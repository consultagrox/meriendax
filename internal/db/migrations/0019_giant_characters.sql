-- Los muñecos pueden ser gigantes: hasta cuatro veces la altura normal.
CREATE TABLE IF NOT EXISTS character_heights (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  height INTEGER NOT NULL CHECK(height BETWEEN 80 AND 200)
);
DROP TABLE IF EXISTS character_heights_new;
CREATE TABLE character_heights_new (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  height INTEGER NOT NULL CHECK(height BETWEEN 80 AND 400)
);
INSERT INTO character_heights_new(user_id,height) SELECT user_id,height FROM character_heights;
DROP TABLE character_heights;
ALTER TABLE character_heights_new RENAME TO character_heights;
