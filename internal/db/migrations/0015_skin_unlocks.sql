-- Se reconstruye el catálogo y se conservan sus referencias dentro de la transacción.
CREATE TEMP TABLE previous_appearance AS SELECT * FROM user_appearance;
CREATE TEMP TABLE previous_accessories AS SELECT * FROM user_accessories;
CREATE TEMP TABLE previous_grants AS SELECT * FROM character_grants;
CREATE TEMP TABLE previous_catalog_sequence AS SELECT seq FROM sqlite_sequence WHERE name='character_items';
DROP TABLE user_accessories;
DROP TABLE character_grants;
DROP TABLE user_appearance;
CREATE TABLE character_items_new (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 kind TEXT NOT NULL CHECK(kind IN ('hair','accessory','skin')),
 name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 60),
 shape TEXT NOT NULL,
 required_orders INTEGER NOT NULL CHECK(required_orders BETWEEN 0 AND 1000000),
 design TEXT NOT NULL DEFAULT '',
 obtainable INTEGER NOT NULL DEFAULT 1 CHECK(obtainable IN (0,1)),
 builtin_key TEXT NOT NULL DEFAULT ''
);
INSERT INTO character_items_new SELECT id,kind,name,shape,required_orders,design,obtainable,builtin_key FROM character_items;
DROP TABLE character_items;
ALTER TABLE character_items_new RENAME TO character_items;
UPDATE sqlite_sequence SET seq=MAX(seq,COALESCE((SELECT seq FROM previous_catalog_sequence),0)) WHERE name='character_items';
CREATE UNIQUE INDEX character_builtin ON character_items(kind,builtin_key) WHERE builtin_key<>'';
-- Apariencia elegida por cada persona. El tamaño sigue dependiendo de sus pedidos.
CREATE TABLE user_appearance (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  clothing_color TEXT NOT NULL CHECK(length(clothing_color)=7 AND clothing_color GLOB '#[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]'),
  hair_color TEXT NOT NULL CHECK(length(hair_color)=7 AND hair_color GLOB '#[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]'),
  accessory_color TEXT NOT NULL CHECK(length(accessory_color)=7 AND accessory_color GLOB '#[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]'),
  hair_style TEXT NOT NULL CHECK(hair_style IN ('corto','largo','rizado','cresta','rapado')),
  accessory TEXT NOT NULL CHECK(accessory IN ('ninguno','anteojos','gorro','moño','vincha'))
);

ALTER TABLE user_appearance ADD COLUMN hair_item_id INTEGER REFERENCES character_items(id) ON DELETE SET NULL;
ALTER TABLE user_appearance ADD COLUMN accessory_item_id INTEGER REFERENCES character_items(id) ON DELETE SET NULL;
ALTER TABLE user_appearance ADD COLUMN skin_color TEXT NOT NULL DEFAULT '#f6d2b3' CHECK(length(skin_color)=7 AND skin_color GLOB '#[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]');
ALTER TABLE user_appearance ADD COLUMN eye_style TEXT NOT NULL DEFAULT 'clasicos' CHECK(eye_style IN ('clasicos','almendrados','rimel','ojeras','dormidos'));

ALTER TABLE user_appearance ADD COLUMN eye_item_id INTEGER REFERENCES eye_styles(id) ON DELETE SET NULL;
ALTER TABLE user_appearance ADD COLUMN skin_item_id INTEGER REFERENCES character_items(id) ON DELETE SET NULL;
INSERT INTO user_appearance(user_id,clothing_color,hair_color,accessory_color,hair_style,accessory,hair_item_id,accessory_item_id,skin_color,eye_style,eye_item_id)
 SELECT user_id,clothing_color,hair_color,accessory_color,hair_style,accessory,hair_item_id,accessory_item_id,skin_color,eye_style,eye_item_id FROM previous_appearance;
CREATE TABLE user_accessories (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL CHECK(slot>=0),
  item_id INTEGER REFERENCES character_items(id) ON DELETE CASCADE,
  shape TEXT NOT NULL,
  color TEXT NOT NULL CHECK(length(color)=7 AND color GLOB '#[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]'),
  PRIMARY KEY(user_id,slot)
);

INSERT INTO user_accessories SELECT * FROM previous_accessories;
CREATE TABLE character_grants (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 item_id INTEGER NOT NULL REFERENCES character_items(id) ON DELETE CASCADE,
 PRIMARY KEY(user_id,item_id)
);
INSERT INTO character_grants SELECT * FROM previous_grants;
INSERT INTO character_items(id,kind,name,shape,required_orders,builtin_key) VALUES(-201,'skin','Original','#f6d2b3',0,'skin_default');
INSERT INTO character_items(kind,name,shape,required_orders,obtainable)
 SELECT 'skin','Tono '||lower(skin_color),lower(skin_color),0,0 FROM previous_appearance WHERE lower(skin_color)<>'#f6d2b3' GROUP BY lower(skin_color) ORDER BY lower(skin_color);
UPDATE user_appearance SET skin_item_id=(SELECT id FROM character_items WHERE kind='skin' AND shape=lower(user_appearance.skin_color));
INSERT INTO character_grants(user_id,item_id) SELECT a.user_id,a.skin_item_id FROM user_appearance a JOIN character_items i ON i.id=a.skin_item_id WHERE i.builtin_key='';
DROP TABLE previous_appearance;
DROP TABLE previous_accessories;
DROP TABLE previous_grants;
DROP TABLE previous_catalog_sequence;
