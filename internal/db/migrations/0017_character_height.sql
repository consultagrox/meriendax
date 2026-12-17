-- Altura del muñeco de cada persona, en porcentaje de la normal; la elige un administrador.
-- Sin fila, el muñeco tiene la altura normal (100).
CREATE TABLE IF NOT EXISTS character_heights (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  height INTEGER NOT NULL CHECK(height BETWEEN 80 AND 130)
);
