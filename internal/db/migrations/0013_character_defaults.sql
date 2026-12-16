ALTER TABLE character_items ADD COLUMN builtin_key TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX character_builtin ON character_items(kind,builtin_key) WHERE builtin_key<>'';

INSERT INTO character_items(id,kind,name,shape,required_orders,builtin_key) VALUES
(-1,'hair','Corto','corto',0,'corto'),
(-2,'hair','Largo','largo',0,'largo'),
(-3,'hair','Rizado','rizado',0,'rizado'),
(-4,'hair','Cresta','cresta',0,'cresta'),
(-5,'hair','Sin cabello','rapado',0,'rapado'),
(-6,'hair','Cola','cola',0,'cola'),
(-7,'hair','Trenzas','trenzas',0,'trenzas'),
(-8,'hair','Afro','afro',0,'afro'),
(-101,'accessory','Anteojos','anteojos',0,'anteojos'),
(-102,'accessory','Gorro','gorro',0,'gorro'),
(-103,'accessory','Moño','moño',0,'moño'),
(-104,'accessory','Vincha','vincha',0,'vincha'),
(-105,'accessory','Corona','corona',0,'corona'),
(-106,'accessory','Auriculares','auriculares',0,'auriculares'),
(-107,'accessory','Estrella','estrella',0,'estrella');
