ALTER TABLE users ADD COLUMN nickname TEXT NOT NULL DEFAULT '' CHECK(length(nickname)<=80);
ALTER TABLE users ADD COLUMN payment_alias TEXT NOT NULL DEFAULT '' CHECK(length(payment_alias)<=120);
