ALTER TABLE character_items ADD COLUMN design TEXT NOT NULL DEFAULT '';
CREATE TABLE user_accessories (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL CHECK(slot>=0),
  item_id INTEGER REFERENCES character_items(id) ON DELETE CASCADE,
  shape TEXT NOT NULL,
  color TEXT NOT NULL CHECK(length(color)=7 AND color GLOB '#[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]'),
  PRIMARY KEY(user_id,slot)
);
INSERT INTO user_accessories(user_id,slot,item_id,shape,color)
 SELECT user_id,0,accessory_item_id,accessory,accessory_color FROM user_appearance
 WHERE accessory<>'ninguno' OR accessory_item_id IS NOT NULL;
