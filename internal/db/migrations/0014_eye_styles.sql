CREATE TABLE eye_styles (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 60),
 shape TEXT NOT NULL CHECK(shape IN ('clasicos','almendrados','rimel','ojeras','dormidos','custom')),
 design TEXT NOT NULL DEFAULT '',
 builtin_key TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX eye_builtin ON eye_styles(builtin_key) WHERE builtin_key<>'';
INSERT INTO eye_styles(id,name,shape,builtin_key) VALUES
 (-1,'Clásicos','clasicos','clasicos'),
 (-2,'Almendrados','almendrados','almendrados'),
 (-3,'Rímel exagerado','rimel','rimel'),
 (-4,'Con ojeras','ojeras','ojeras'),
 (-5,'Dormidos','dormidos','dormidos');
ALTER TABLE user_appearance ADD COLUMN eye_item_id INTEGER REFERENCES eye_styles(id) ON DELETE SET NULL;
