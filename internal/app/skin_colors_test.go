package app

import (
	"encoding/json"
	"net/url"
	"strings"
	"testing"
)

func addTestSkin(a *testApp, color string) int64 {
	a.t.Helper()
	res, err := a.S.DB.Exec("INSERT INTO character_items(kind,name,shape,required_orders) VALUES('skin',?,?,0)", "Tono de prueba "+color, strings.ToLower(color))
	if err != nil {
		a.t.Fatal(err)
	}
	id, _ := res.LastInsertId()
	return id
}

func TestSkinUnlocksGrantsAndValidation(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	person := a.login("Ana", false)
	uid := a.opsUserID("Ana")
	create := func(name, color, goal, obtainable string) int64 {
		t.Helper()
		admin.get(configurationPath)
		mustContain(t, admin.follow(admin.post(configurationPath+"/elementos", url.Values{"kind": {"skin"}, "name": {name}, "shape": {color}, "required_orders": {goal}, "obtainable": {obtainable}})).Body, "Elemento guardado.")
		var id int64
		if err := a.S.DB.Get(&id, "SELECT id FROM character_items WHERE name=?", name); err != nil {
			t.Fatal(err)
		}
		return id
	}
	locked := create("Dorado", "#C68642", "2", "1")
	manual := create("Azul especial", "#2255cc", "0", "0")
	free := create("Moreno", "#8d5524", "0", "1")
	read := func() battlePassData {
		t.Helper()
		var data battlePassData
		if err := json.Unmarshal([]byte(person.get(battlePassPath+"/datos").Body), &data); err != nil {
			t.Fatal(err)
		}
		return data
	}
	save := func(id int64) response {
		t.Helper()
		f := appearanceForm()
		f.Set("skin_item", "item:"+itoa(id))
		f.Set("skin_color", "#ffffff")
		return person.follow(person.post("/cuenta/personaje", f))
	}
	mustContain(t, save(locked).Body, "Elegí un tono de piel desbloqueado.")
	mustContain(t, save(manual).Body, "Elegí un tono de piel desbloqueado.")
	mustContain(t, save(-101).Body, "Elegí un tono de piel desbloqueado.")
	f := appearanceForm()
	f.Set("skin_color", "#abcdef")
	mustContain(t, person.follow(person.post("/cuenta/personaje", f)).Body, "Elegí un tono de piel desbloqueado.")
	mustContain(t, save(free).Body, "Personaje guardado.")
	if p := read().Person; p.SkinItemID != free || p.SkinColor != "#8d5524" {
		t.Fatal("se aceptó un color libre o se perdió la elección", p)
	}
	for n := 1; n <= 2; n++ {
		round := a.opsRound(a.opsUserID("Admin"), "closed")
		a.opsOrder(round, uid, "", "active", 0, opsItem{1, "Chipa", 3000, 100})
		available := false
		for _, reward := range read().Rewards {
			if reward.ID == locked {
				available = reward.Available
			}
			if reward.ID == manual {
				t.Fatal("el tono manual aparece en el pase")
			}
		}
		if available != (n == 2) {
			t.Fatal("se contaron cantidades en lugar de pedidos", n)
		}
	}
	mustContain(t, save(locked).Body, "Personaje guardado.")
	admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(uid)}, "item_id": {itoa(manual)}})
	mustContain(t, save(manual).Body, "Personaje guardado.")
	if p := read().Person; p.SkinColor != "#2255cc" {
		t.Fatal("no se aplicó el tono otorgado", p)
	}
	admin.post(configurationPath+"/elementos", url.Values{"id": {itoa(manual)}, "kind": {"skin"}, "name": {"Azul actualizado"}, "shape": {"#3366dd"}, "required_orders": {"0"}, "obtainable": {"0"}})
	if read().Person.SkinColor != "#3366dd" {
		t.Fatal("editar un tono no actualizó al usuario equipado")
	}
	admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(uid)}, "item_id": {itoa(manual)}, "action": {"revoke"}})
	if p := read().Person; p.SkinColor != defaultSkinColor || p.SkinItemID != 0 {
		t.Fatal("un tono revocado sigue equipado", p)
	}
	admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(uid)}, "item_id": {itoa(manual)}})
	save(manual)
	admin.post(configurationPath+"/elementos", url.Values{"id": {itoa(manual)}, "action": {"delete"}})
	var count int
	if err := a.S.DB.Get(&count, "SELECT COUNT(*) FROM user_appearance WHERE skin_item_id=?", manual); err != nil || count != 0 {
		t.Fatal("no se desasignó el tono antes de eliminarlo", count, err)
	}
	if p := read().Person; p.SkinColor != defaultSkinColor {
		t.Fatal("se conservó el tono eliminado", p)
	}
	for _, color := range []string{"red", "#123", "custom", `#fff\" onclick=alert(1)`} {
		admin.post(configurationPath+"/elementos", url.Values{"kind": {"skin"}, "name": {"Inválido"}, "shape": {color}, "required_orders": {"0"}})
	}
	a.S.DB.Get(&count, "SELECT COUNT(*) FROM character_items WHERE name='Inválido'")
	if count != 0 {
		t.Fatal("se guardó un tono inválido")
	}
	if person.get(configurationPath).Code != 403 {
		t.Fatal("el usuario puede configurar tonos")
	}
}

func TestSkinMigrationPreservesReferencesAndLegacyTones(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	ana := a.opsUserID("Admin")
	beto := a.createUser("Beto", false)
	admin.post("/cuenta/personaje", appearanceForm())
	a.S.DB.MustExec("INSERT INTO character_items(id,kind,name,shape,required_orders) VALUES(500,'hair','Cabello heredado','cola',0)")
	a.S.DB.MustExec("INSERT INTO character_grants(user_id,item_id) VALUES(?,500)", ana)
	a.S.DB.MustExec("UPDATE user_appearance SET hair_item_id=500,skin_color='#ABCDEF' WHERE user_id=?", ana)
	a.S.DB.MustExec("INSERT INTO user_appearance(user_id,clothing_color,hair_color,accessory_color,hair_style,accessory,skin_color) VALUES(?,'#123456','#654321','#222222','corto','ninguno','#abcdef')", beto)
	a.S.DB.MustExec("INSERT INTO user_accessories(user_id,slot,item_id,shape,color) VALUES(?,4,-101,'ninguno','#abcdef')", ana)
	a.S.DB.MustExec("INSERT INTO character_items(id,kind,name,shape,required_orders) VALUES(900,'hair','Eliminado','cola',0)")
	a.S.DB.MustExec("DELETE FROM character_items WHERE id=900")
	data := withCopy(t, exportBytes(t, admin), "ALTER TABLE user_appearance DROP COLUMN skin_item_id", "DELETE FROM character_items WHERE kind='skin'", "DROP TABLE eye_grants", "ALTER TABLE eye_styles DROP COLUMN required_orders", "ALTER TABLE eye_styles DROP COLUMN obtainable", "PRAGMA user_version=14")
	dst := newTestApp(t)
	if res := importFile(dst.login("Otro", true), "claveSegura1", data); res.Location != "/ingresar" {
		t.Fatal("falló la migración", res.Body)
	}
	var count int
	if err := dst.S.DB.Get(&count, "SELECT COUNT(*) FROM character_grants g JOIN user_appearance a ON a.user_id=g.user_id AND a.skin_item_id=g.item_id JOIN character_items i ON i.id=g.item_id WHERE i.kind='skin' AND i.shape='#abcdef' AND i.obtainable=0"); err != nil || count != 2 {
		t.Fatal("no se conservaron los tonos elegidos con otorgamiento individual", count, err)
	}
	if err := dst.S.DB.Get(&count, "SELECT COUNT(*) FROM user_appearance a JOIN character_grants g ON g.item_id=a.hair_item_id AND g.user_id=a.user_id WHERE a.hair_item_id=500"); err != nil || count != 1 {
		t.Fatal("se perdió el cabello asignado", count, err)
	}
	if err := dst.S.DB.Get(&count, "SELECT COUNT(*) FROM user_accessories WHERE user_id=? AND slot=4 AND item_id=-101 AND color='#abcdef'", ana); err != nil || count != 1 {
		t.Fatal("se perdió un accesorio", count, err)
	}
	var violations []struct {
		Table  string
		Rowid  *int64
		Parent string
		Fkid   int64
	}
	if err := dst.S.DB.Select(&violations, "PRAGMA foreign_key_check"); err != nil || len(violations) != 0 {
		t.Fatal("referencias inválidas tras migrar", violations, err)
	}
	res, err := dst.S.DB.Exec("INSERT INTO character_items(kind,name,shape,required_orders) VALUES('skin','Nuevo','#445566',0)")
	if err != nil {
		t.Fatal(err)
	}
	id, _ := res.LastInsertId()
	if id <= 900 {
		t.Fatal("se reutilizó una identidad eliminada", id)
	}
}
