package app

import (
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"testing"
)

func TestEyeStyleAdministrationAndSelection(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	addTestSkin(a, "#8d5524")
	person := a.login("Ana", false)
	path := configurationPath + "/ojos"
	form := url.Values{"name": {"Ojos de estrella"}, "shape": {"custom"}, "design": {testDesign("eyes")}}
	mustContain(t, person.follow(person.post(path, form)).Body, munecoSettingsForbidden)
	if a.newClient().post(path, form).Location != "/ingresar" {
		t.Fatal("se permitió crear ojos sin sesión")
	}
	admin.get(configurationPath)
	form.Del("csrf")
	mustContain(t, admin.follow(admin.post(path, form)).Body, "Estilo de ojos guardado.", "Ojos de estrella", "Clásicos", "Nuevo estilo de ojos")
	var id int64
	if err := a.S.DB.Get(&id, "SELECT id FROM eye_styles WHERE name='Ojos de estrella'"); err != nil {
		t.Fatal(err)
	}
	look := appearanceForm()
	look.Set("eye_style", "eye:"+itoa(id))
	look.Set("skin_color", "#8d5524")
	mustContain(t, person.follow(person.post("/cuenta/personaje", look)).Body, "Personaje guardado.")
	read := func() MunecoPerson {
		t.Helper()
		var data battlePassData
		if err := json.Unmarshal([]byte(person.get(battlePassPath+"/datos").Body), &data); err != nil {
			t.Fatal(err)
		}
		return data.Person
	}
	if p := read(); p.EyeItemID != id || p.EyeStyle != "custom" || p.EyeDesign != testDesign("eyes") || p.SkinColor != "#8d5524" {
		t.Fatal("se perdió el estilo elegido", p)
	}
	form.Set("id", itoa(id))
	form.Set("name", "Ojos actualizados")
	form.Set("shape", "rimel")
	admin.post(path, form)
	if p := read(); p.EyeItemID != id || p.EyeStyle != "rimel" || p.EyeDesign != "" {
		t.Fatal("editar no actualizó a quien usa el estilo", p)
	}
	// Older appearance forms retain the chosen catalog entry.
	person.post("/cuenta/personaje", appearanceForm())
	if read().EyeItemID != id {
		t.Fatal("un formulario anterior borró el estilo")
	}
	invalid := appearanceForm()
	invalid.Set("eye_style", "")
	mustContain(t, person.follow(person.post("/cuenta/personaje", invalid)).Body, "Elegí un estilo de ojos válido.")
	// A system style can be edited before a user has saved any appearance.
	admin.post(path, url.Values{"id": {"-1"}, "name": {"Clásicos editados"}, "shape": {"ojeras"}})
	other := a.login("Beto", false)
	var data battlePassData
	if err := json.Unmarshal([]byte(other.get(battlePassPath+"/datos").Body), &data); err != nil || data.Person.EyeItemID != -1 || data.Person.EyeStyle != "ojeras" {
		t.Fatalf("no se heredó el estilo predeterminado: %+v %v", data.Person, err)
	}
	for _, bad := range []url.Values{
		{"name": {""}, "shape": {"clasicos"}},
		{"name": {"Inválido"}, "shape": {"inventado"}},
		{"name": {strings.Repeat("a", 61)}, "shape": {"clasicos"}},
		{"name": {"Inválido"}, "shape": {"custom"}, "design": {testDesign("torso")}},
		{"name": {"Inválido"}, "shape": {"custom"}, "design": {`<script>`}},
	} {
		admin.post(path, bad)
	}
	var count int
	if err := a.S.DB.Get(&count, "SELECT COUNT(*) FROM eye_styles"); err != nil || count != 6 {
		t.Fatalf("se guardó un estilo inválido: %d %v", count, err)
	}
	if res := admin.post(path, url.Values{"id": {"99999"}, "name": {"Ausente"}, "shape": {"clasicos"}}); res.Code != http.StatusNotFound {
		t.Fatal("editar un estilo inexistente no devolvió 404")
	}
}

func TestEyeStylesMigrationAndExport(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	f := appearanceForm()
	f.Set("eye_style", "ojeras")
	admin.post("/cuenta/personaje", f)
	data := exportBytes(t, admin)
	old := withCopy(t, data, "ALTER TABLE user_appearance DROP COLUMN eye_item_id", "DROP TABLE eye_styles", "ALTER TABLE user_appearance DROP COLUMN skin_item_id", "DELETE FROM character_items WHERE kind='skin'", "DROP TABLE eye_grants", "PRAGMA user_version=13")
	for _, copy := range [][]byte{data, old} {
		dst := newTestApp(t)
		if res := importFile(dst.login("Otro", true), "claveSegura1", copy); res.Location != "/ingresar" {
			t.Fatal("no se migró/importó la copia", res.Body)
		}
		var count int
		if err := dst.S.DB.Get(&count, "SELECT COUNT(*) FROM eye_styles"); err != nil || count != 5 {
			t.Fatalf("se perdieron o duplicaron estilos: %d %v", count, err)
		}
		var style string
		if err := dst.S.DB.Get(&style, "SELECT eye_style FROM user_appearance"); err != nil || style != "ojeras" {
			t.Fatalf("se alteraron los ojos anteriores: %s %v", style, err)
		}
	}
}
