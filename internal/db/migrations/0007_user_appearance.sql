-- Apariencia elegida por cada persona. El tamaño sigue dependiendo de sus pedidos.
CREATE TABLE user_appearance (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  clothing_color TEXT NOT NULL CHECK(length(clothing_color)=7 AND clothing_color GLOB '#[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]'),
  hair_color TEXT NOT NULL CHECK(length(hair_color)=7 AND hair_color GLOB '#[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]'),
  accessory_color TEXT NOT NULL CHECK(length(accessory_color)=7 AND accessory_color GLOB '#[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]'),
  hair_style TEXT NOT NULL CHECK(hair_style IN ('corto','largo','rizado','cresta','rapado')),
  accessory TEXT NOT NULL CHECK(accessory IN ('ninguno','anteojos','gorro','moño','vincha'))
);
