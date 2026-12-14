CREATE TABLE character_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK(kind IN ('hair','accessory')),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 60),
  shape TEXT NOT NULL,
  required_orders INTEGER NOT NULL CHECK(required_orders BETWEEN 0 AND 1000000)
);
CREATE TABLE character_grants (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id INTEGER NOT NULL REFERENCES character_items(id) ON DELETE CASCADE,
  PRIMARY KEY(user_id,item_id)
);
ALTER TABLE user_appearance ADD COLUMN hair_item_id INTEGER REFERENCES character_items(id) ON DELETE SET NULL;
ALTER TABLE user_appearance ADD COLUMN accessory_item_id INTEGER REFERENCES character_items(id) ON DELETE SET NULL;
