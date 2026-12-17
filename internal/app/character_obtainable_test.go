package app

import (
	"encoding/json"

	"net/url"
	"strings"
	"testing"
)

func TestManualOnlyItemsAndBattlePassVisibility(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	person := a.login("Ana", false)
	id := a.opsUserID("Ana")
	menu := func(want bool) {
		t.Helper()
		if got := strings.Contains(person.get("/").Body, `href="/pase-de-batallax"`); got != want {
			t.Fatalf("menú del pase: %v, esperado %v", got, want)
		}
	}
	menu(false)
	create := func(kind, name, shape string, obtainable string) int64 {
		t.Helper()
		form := url.Values{"kind": {kind}, "name": {name}, "shape": {shape}, "required_orders": {"0"}}
		if obtainable != "" {
			form.Set("obtainable", obtainable)
		}
		admin.get(configurationPath)
		mustContain(t, admin.follow(admin.post(configurationPath+"/elementos", form)).Body, "Elemento guardado.")
		var item int64
		if err := a.S.DB.Get(&item, "SELECT id FROM character_items WHERE name=?", name); err != nil {
			t.Fatal(err)
		}
		return item
	}
	hair := create("hair", "Cola exclusiva", "cola", "0")
	accessory := create("accessory", "Corona exclusiva", "corona", "0")
	menu(false)
	choice := func() url.Values {
		f := appearanceForm()
		f.Set("hair_style", "item:"+itoa(hair))
		f.Set("accessory", "item:"+itoa(accessory))
		return f
	}
	person.get("/cuenta/contrasena")
	mustContain(t, person.follow(person.post("/cuenta/personaje", choice())).Body, "Elegí un peinado y un accesorio desbloqueados")
	for _, item := range []int64{hair, accessory} {
		admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(id)}, "item_id": {itoa(item)}})
	}
	person.get("/cuenta/contrasena")
	mustContain(t, person.follow(person.post("/cuenta/personaje", choice())).Body, "Personaje guardado.")
	var pass battlePassData
	if err := json.Unmarshal([]byte(person.get(battlePassPath+"/datos").Body), &pass); err != nil {
		t.Fatal(err)
	}
	if len(pass.Rewards) != 0 || pass.Person.HairStyle != "cola" || len(pass.Person.Accessories) != 1 || pass.Person.Accessories[0].Shape != "corona" {
		t.Fatalf("asignación exclusiva incorrecta: %+v", pass)
	}
	menu(false)
	// Removing the grant cannot fall back to the goal, even when that goal is zero.
	for _, item := range []int64{hair, accessory} {
		admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(id)}, "item_id": {itoa(item)}, "action": {"revoke"}})
	}
	if err := json.Unmarshal([]byte(person.get(battlePassPath+"/datos").Body), &pass); err != nil {
		t.Fatal(err)
	}
	if pass.Person.HairStyle == "cola" || len(pass.Person.Accessories) != 0 {
		t.Fatal("se obtiene un elemento exclusivo por cumplir la meta")
	}
	form := url.Values{"id": {itoa(hair)}, "kind": {"hair"}, "name": {"Cola exclusiva"}, "shape": {"cola"}, "required_orders": {"0"}}
	admin.post(configurationPath+"/elementos", form) // Older clients preserve the flag.
	var flag bool
	a.S.DB.Get(&flag, "SELECT obtainable FROM character_items WHERE id=?", hair)
	if flag {
		t.Fatal("editar sin indicador volvió obtenible el elemento")
	}
	form.Set("obtainable", "1")
	admin.post(configurationPath+"/elementos", form)
	menu(true)
	if err := json.Unmarshal([]byte(person.get(battlePassPath+"/datos").Body), &pass); err != nil || len(pass.Rewards) != 1 || !pass.Rewards[0].Available {
		t.Fatal("activar Obtenible no habilitó el pase", err)
	}
	form.Set("obtainable", "0")
	admin.post(configurationPath+"/elementos", form)
	menu(false)
	normal := create("accessory", "Regalo normal", "estrella", "")
	a.S.DB.Get(&flag, "SELECT obtainable FROM character_items WHERE id=?", normal)
	if !flag {
		t.Fatal("el valor por defecto no es Sí")
	}
	menu(true)
	admin.post(configurationPath+"/elementos", url.Values{"id": {itoa(normal)}, "action": {"delete"}})
	menu(false)
}

func TestDeleteCharacterItemDetachesBeforeDeleteAndRollsBack(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	ana := a.login("Ana", false)
	beto := a.login("Beto", false)
	a.S.DB.MustExec("INSERT INTO character_items(id,kind,name,shape,required_orders,obtainable) VALUES(1,'hair','Pelo','afro',0,0),(2,'accessory','Premio','corona',0,0)")
	for _, name := range []string{"Ana", "Beto"} {
		id := a.opsUserID(name)
		a.S.DB.MustExec("INSERT INTO character_grants(user_id,item_id) VALUES(?,1),(?,2)", id, id)
	}
	for _, c := range []*client{ana, beto} {
		c.get("/cuenta/contrasena")
		form := appearanceForm()
		form.Set("hair_style", "item:1")
		form.Set("accessory", "item:2")
		form.Set("accessories", `[{"value":"item:2","color":"#111111"},{"value":"anteojos","color":"#222222"},{"value":"item:2","color":"#333333"}]`)
		mustContain(t, c.follow(c.post("/cuenta/personaje", form)).Body, "Personaje guardado.")
	}
	a.S.DB.MustExec(`CREATE TRIGGER require_unassigned BEFORE DELETE ON character_items BEGIN
	 SELECT CASE WHEN EXISTS(SELECT 1 FROM character_grants WHERE item_id=OLD.id)
	 OR EXISTS(SELECT 1 FROM user_accessories WHERE item_id=OLD.id)
	 OR EXISTS(SELECT 1 FROM user_appearance WHERE hair_item_id=OLD.id OR accessory_item_id=OLD.id)
	 THEN RAISE(ABORT,'still assigned') END; END`)
	a.S.DB.MustExec(`CREATE TRIGGER reject_deletion BEFORE DELETE ON character_items WHEN OLD.id=2 BEGIN SELECT RAISE(ABORT,'forced failure'); END`)
	admin.get(configurationPath)
	response := admin.post(configurationPath+"/elementos", url.Values{"id": {"2"}, "action": {"delete"}})
	if response.Location != "" && strings.Contains(admin.follow(response).Body, "Elemento eliminado.") {
		t.Fatal("se informó éxito pese al rechazo del borrado")
	}
	var count int
	a.S.DB.Get(&count, "SELECT COUNT(*) FROM character_grants WHERE item_id=2")
	if count != 2 {
		t.Fatal("se perdieron asignaciones tras fallar la eliminación")
	}
	a.S.DB.Get(&count, "SELECT COUNT(*) FROM user_accessories WHERE item_id=2")
	if count != 4 {
		t.Fatal("se perdieron instancias equipadas tras fallar la eliminación")
	}
	a.S.DB.Get(&count, "SELECT COUNT(*) FROM user_appearance WHERE accessory_item_id=2")
	if count != 2 {
		t.Fatal("se perdió la apariencia anterior al fallar")
	}
	a.S.DB.MustExec("DROP TRIGGER reject_deletion")
	for _, item := range []string{"1", "2"} {
		mustContain(t, admin.follow(admin.post(configurationPath+"/elementos", url.Values{"id": {item}, "action": {"delete"}})).Body, "Elemento eliminado.")
	}
	a.S.DB.Get(&count, "SELECT COUNT(*) FROM character_grants")
	if count != 0 {
		t.Fatal("quedaron asignaciones del elemento eliminado")
	}
	a.S.DB.Get(&count, "SELECT COUNT(*) FROM user_accessories")
	if count != 2 {
		t.Fatal("se quitaron accesorios ajenos al elemento eliminado")
	}
	a.S.DB.Get(&count, "SELECT COUNT(*) FROM user_appearance WHERE hair_item_id IS NULL AND accessory_item_id IS NULL AND hair_style='corto' AND accessory='ninguno' AND clothing_color='#123abc'")
	if count != 2 {
		t.Fatal("se alteraron colores o quedaron referencias al elemento eliminado")
	}
}

func TestObtainableMigrationAndValidation(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	admin.get(configurationPath)
	for _, values := range [][]string{{"yes"}, {""}, {"0", "1"}} {
		form := url.Values{"name": {"Invalido"}, "kind": {"hair"}, "shape": {"cola"}, "required_orders": {"0"}, "obtainable": values}
		mustContain(t, admin.follow(admin.post(configurationPath+"/elementos", form)).Body, "Elegí Sí o No en Obtenible.")
	}
	a.S.DB.MustExec("INSERT INTO character_items(kind,name,shape,required_orders,obtainable) VALUES('hair','Legado','cola',0,0)")
	data := exportBytes(t, admin)
	for _, old := range []bool{false, true} {
		copy := data
		if old {
			copy = withCopy(t, data, "ALTER TABLE character_items DROP COLUMN obtainable", "ALTER TABLE user_appearance DROP COLUMN skin_color", "ALTER TABLE user_appearance DROP COLUMN eye_style", "DELETE FROM character_items WHERE builtin_key<>''", "DROP INDEX character_builtin", "ALTER TABLE character_items DROP COLUMN builtin_key", "ALTER TABLE user_appearance DROP COLUMN eye_item_id", "DROP TABLE eye_styles", "ALTER TABLE user_appearance DROP COLUMN skin_item_id", "DELETE FROM character_items WHERE kind='skin'", "DROP TABLE eye_grants", "PRAGMA user_version=10")
		}
		dst := newTestApp(t)
		other := dst.login("Otro", true)
		if res := importFile(other, "claveSegura1", copy); res.Location != "/ingresar" {
			t.Fatal("no se importó la copia", res.Body)
		}
		var flag bool
		if err := dst.S.DB.Get(&flag, "SELECT obtainable FROM character_items WHERE name='Legado'"); err != nil || flag != old {
			t.Fatalf("indicador tras migrar/importar: %v %v", flag, err)
		}
	}
}
