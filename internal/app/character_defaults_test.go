package app

import (
	"encoding/json"
	"net/url"
	"strings"
	"testing"
)

func TestEditableDefaultsApplyToGeneratedAndLegacyCharacters(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	name := "Auto"
	for defaultAppearance(name).Accessory == "ninguno" {
		name += "a"
	}
	person := a.login(name, false)
	id := a.opsUserID(name)
	base := defaultAppearance(name)
	read := func() MunecoPerson {
		t.Helper()
		var data battlePassData
		if err := json.Unmarshal([]byte(person.get(battlePassPath+"/datos").Body), &data); err != nil {
			t.Fatal(err)
		}
		return data.Person
	}
	initial := read()
	if initial.HairStyle != base.HairStyle || len(initial.Accessories) != 1 || initial.Accessories[0].Shape != base.Accessory {
		t.Fatal("cambió la apariencia original al incorporar el catálogo", initial)
	}
	var count int
	a.S.DB.Get(&count, "SELECT COUNT(*) FROM character_items WHERE builtin_key<>'' AND kind<>'skin'")
	if count != 15 {
		t.Fatalf("faltan estilos predeterminados: %d", count)
	}
	mustContain(t, admin.get(configurationPath).Body, "Predeterminado", "Anteojos", "Rizado", "Auriculares")
	if strings.Contains(person.get("/").Body, `href="/pase-de-batallax"`) {
		t.Fatal("los estilos gratuitos activaron un pase vacío")
	}
	hairID, accessoryID := initial.HairItemID, initial.Accessories[0].ItemID
	hairForm := url.Values{"id": {itoa(hairID)}, "kind": {"hair"}, "name": {"Cabello ajustado"}, "shape": {"afro"}, "required_orders": {"0"}, "obtainable": {"1"}}
	accessoryForm := url.Values{"id": {itoa(accessoryID)}, "kind": {"accessory"}, "name": {"Accesorio ajustado"}, "shape": {"custom"}, "design": {testDesign("mouth")}, "required_orders": {"0"}, "obtainable": {"1"}}
	for _, form := range []url.Values{hairForm, accessoryForm} {
		mustContain(t, admin.follow(admin.post(configurationPath+"/elementos", form)).Body, "Elemento guardado.")
	}
	p := read()
	if p.HairStyle != "afro" || p.Accessories[0].Design != testDesign("mouth") || p.Accessories[0].Color != base.AccessoryColor {
		t.Fatal("los cambios no se aplicaron al personaje generado", p)
	}
	// Configurations saved by earlier versions also inherit the edited default.
	legacy := appearanceForm()
	legacy.Set("hair_style", base.HairStyle)
	legacy.Set("accessory", base.Accessory)
	mustContain(t, person.follow(person.post("/cuenta/personaje", legacy)).Body, "Personaje guardado.")
	if read().Accessories[0].Design != testDesign("mouth") {
		t.Fatal("el accesorio antiguo ignoró la edición")
	}
	for _, form := range []url.Values{hairForm, accessoryForm} {
		form.Set("required_orders", "5")
		admin.post(configurationPath+"/elementos", form)
	}
	p = read()
	if p.HairStyle == "afro" || len(p.Accessories) != 0 {
		t.Fatal("no se respetó la nueva meta", p)
	}
	mustContain(t, person.follow(person.post("/cuenta/personaje", legacy)).Body, "desbloqueados")
	for _, itemID := range []int64{hairID, accessoryID} {
		admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(id)}, "item_id": {itoa(itemID)}})
	}
	if p = read(); p.HairStyle != "afro" || len(p.Accessories) != 1 {
		t.Fatal("la asignación manual no desbloqueó los predeterminados", p)
	}
	admin.post(configurationPath+"/elementos", url.Values{"id": {itoa(accessoryID)}, "action": {"delete"}})
	if len(read().Accessories) != 0 {
		t.Fatal("se conservó un predeterminado eliminado")
	}
	a.S.DB.Get(&count, "SELECT COUNT(*) FROM character_grants WHERE item_id=?", accessoryID)
	if count != 0 {
		t.Fatal("la eliminación no retiró las asignaciones")
	}
}

func TestDefaultCatalogMigrationAndImport(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	admin.post("/cuenta/personaje", appearanceForm())
	data := exportBytes(t, admin)
	old := withCopy(t, data, "DELETE FROM character_items WHERE builtin_key<>''", "DROP INDEX character_builtin", "ALTER TABLE character_items DROP COLUMN builtin_key", "ALTER TABLE user_appearance DROP COLUMN eye_item_id", "DROP TABLE eye_styles", "ALTER TABLE user_appearance DROP COLUMN skin_item_id", "DELETE FROM character_items WHERE kind='skin'", "DROP TABLE eye_grants", "PRAGMA user_version=12")
	for _, copy := range [][]byte{data, old} {
		dst := newTestApp(t)
		if res := importFile(dst.login("Otro", true), "claveSegura1", copy); res.Location != "/ingresar" {
			t.Fatal("no se migró/importó el catálogo", res.Body)
		}
		var count int
		if err := dst.S.DB.Get(&count, "SELECT COUNT(*) FROM character_items WHERE builtin_key<>'' AND kind<>'skin'"); err != nil || count != 15 {
			t.Fatalf("predeterminados duplicados o perdidos: %d %v", count, err)
		}
		var color, hair string
		if err := dst.S.DB.QueryRow("SELECT clothing_color,hair_style FROM user_appearance").Scan(&color, &hair); err != nil || color != "#123abc" || hair != "rizado" {
			t.Fatalf("la migración alteró elecciones previas: %s %s %v", color, hair, err)
		}
	}
}
