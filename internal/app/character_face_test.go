package app

import (
	"encoding/json"
	"net/url"
	"testing"
)

func TestCharacterFacePersistenceAndValidation(t *testing.T) {
	a := newTestApp(t)
	c := a.login("Ana", false)
	addTestSkin(a, "#8d5524")
	other := a.login("Beto", false)
	for _, style := range []string{"clasicos", "almendrados", "rimel", "ojeras", "dormidos"} {
		form := appearanceForm()
		form.Set("skin_color", "#8D5524")
		form.Set("eye_style", style)
		mustContain(t, c.follow(c.post("/cuenta/personaje", form)).Body, "Personaje guardado.", `value="#8d5524"`)
		var data battlePassData
		if err := json.Unmarshal([]byte(c.get(battlePassPath+"/datos").Body), &data); err != nil || data.Person.SkinColor != "#8d5524" || data.Person.EyeStyle != style {
			t.Fatalf("rostro en el pase: %+v, %v", data.Person, err)
		}
	}
	// A page opened before this update does not erase the saved face.
	mustContain(t, c.follow(c.post("/cuenta/personaje", appearanceForm())).Body, "Personaje guardado.")
	for _, tc := range []struct{ field, value, message string }{
		{"skin_color", "red", "Elegí un color válido"},
		{"skin_color", "", "Elegí un color válido"},
		{"skin_color", `#123456\" onload=alert(1)`, "Elegí un color válido"},
		{"eye_style", "", "Elegí un estilo de ojos válido"},
		{"eye_style", "inventado", "Elegí un estilo de ojos válido"},
	} {
		form := appearanceForm()
		form.Set("clothing_color", "#ffffff")
		form.Set(tc.field, tc.value)
		mustContain(t, c.follow(c.post("/cuenta/personaje", form)).Body, tc.message)
	}
	var data munecosData
	if err := json.Unmarshal([]byte(other.get(munecosPath).Body), &data); err != nil {
		t.Fatal(err)
	}
	for _, p := range data.People {
		if p.Name == "Ana" && (p.SkinColor != "#8d5524" || p.EyeStyle != "dormidos" || p.ClothingColor != "#123abc") {
			t.Fatalf("elección modificada por un formulario antiguo o inválido: %+v", p)
		}
		if p.Name == "Beto" && (p.SkinColor != "#f6d2b3" || p.EyeStyle != "clasicos") {
			t.Fatalf("se modificó otro usuario: %+v", p)
		}
	}
}

func TestFaceMigrationAndExport(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	addTestSkin(a, "#c68642")
	form := appearanceForm()
	form.Set("skin_color", "#c68642")
	form.Set("eye_style", "rimel")
	admin.post("/cuenta/personaje", form)
	data := exportBytes(t, admin)
	for _, old := range []bool{false, true} {
		copy := data
		if old {
			copy = withCopy(t, data, "ALTER TABLE user_appearance DROP COLUMN skin_color", "ALTER TABLE user_appearance DROP COLUMN eye_style", "DELETE FROM character_items WHERE builtin_key<>''", "DROP INDEX character_builtin", "ALTER TABLE character_items DROP COLUMN builtin_key", "ALTER TABLE user_appearance DROP COLUMN eye_item_id", "DROP TABLE eye_styles", "ALTER TABLE user_appearance DROP COLUMN skin_item_id", "DELETE FROM character_items WHERE kind='skin'", "DROP TABLE eye_grants", "PRAGMA user_version=11")
		}
		dst := newTestApp(t)
		if res := importFile(dst.login("Otro", true), "claveSegura1", copy); res.Location != "/ingresar" {
			t.Fatal("no se importó la copia", res.Body)
		}
		var look MunecoAppearance
		if err := dst.S.DB.Get(&look, "SELECT skin_color,eye_style,clothing_color FROM user_appearance"); err != nil {
			t.Fatal(err)
		}
		skin, eyes := "#c68642", "rimel"
		if old {
			skin, eyes = "#f6d2b3", "clasicos"
		}
		if look.SkinColor != skin || look.EyeStyle != eyes || look.ClothingColor != "#123abc" {
			t.Fatalf("migración/importación alteró la apariencia: %+v", look)
		}
	}
}

func TestMouthAccessory(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	person := a.login("Ana", false)
	design := testDesign("mouth")
	admin.get(configurationPath)
	mustContain(t, admin.follow(admin.post(configurationPath+"/elementos", url.Values{"kind": {"accessory"}, "name": {"Diente paleta"}, "shape": {"custom"}, "design": {design}, "required_orders": {"0"}})).Body, "Elemento guardado.")
	var id int64
	if err := a.S.DB.Get(&id, "SELECT id FROM character_items WHERE name='Diente paleta'"); err != nil {
		t.Fatal(err)
	}
	form := appearanceForm()
	form.Set("accessories", `[{"value":"item:`+itoa(id)+`","color":"#ffffff"},{"value":"anteojos","color":"#222222"}]`)
	mustContain(t, person.follow(person.post("/cuenta/personaje", form)).Body, "Personaje guardado.")
	var data battlePassData
	if err := json.Unmarshal([]byte(person.get(battlePassPath+"/datos").Body), &data); err != nil || len(data.Person.Accessories) != 2 || data.Person.Accessories[0].Design != design {
		t.Fatalf("no se conservó el accesorio de boca: %+v, %v", data.Person, err)
	}
}
