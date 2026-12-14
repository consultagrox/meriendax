package app

import (
	"encoding/json"
	"net/url"
	"strings"
	"testing"
)

func testDesign(anchor string) string {
	d := characterDesign{Anchor: anchor, Layer: "front", ScaleX: 1, ScaleY: 1, Shapes: []designShape{{Type: "diamond", Width: 14, Height: 30, Fill: "primary", Stroke: "none", StrokeWidth: 1}}}
	b, _ := json.Marshal(d)
	return string(b)
}

func TestCharacterDesignValidation(t *testing.T) {
	raw := testDesign("torso")
	for _, anchor := range []string{"head", "torso", "waist", "feet"} {
		if _, err := validateCharacterDesign(testDesign(anchor)); err != nil {
			t.Fatalf("%s: %v", anchor, err)
		}
	}
	for _, bad := range []string{
		strings.Replace(raw, `"anchor":"torso"`, `"anchor":"arm"`, 1),
		strings.Replace(raw, `"type":"diamond"`, `"type":"script"`, 1),
		strings.Replace(raw, `"fill":"primary"`, `"fill":"url(https://example.com/x)"`, 1),
		strings.Replace(raw, `"width":14`, `"width":10000`, 1),
		strings.Replace(raw, `"rotation":0`, `"rotation":181`, 1),
		strings.Replace(raw, `"skew_x":0`, `"skew_x":90`, 1),
		strings.Replace(raw, `"scale_x":1`, `"scale_x":0`, 1),
		strings.Replace(raw, `"anchor":"torso"`, `"anchor":"torso","onload":"alert(1)"`, 1),
		raw + ` {}`, `<svg onload="alert(1)">`,
	} {
		if _, err := validateCharacterDesign(bad); err == nil {
			t.Errorf("diseño inválido aceptado: %s", bad)
		}
	}
}

func TestMultipleAccessoriesAndCustomHair(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	person := a.login("Ana", false)
	ana := a.opsUserID("Ana")
	create := func(kind, name, anchor, goal string) int64 {
		t.Helper()
		admin.get(configurationPath)
		page := admin.follow(admin.post(configurationPath+"/elementos", url.Values{"kind": {kind}, "name": {name}, "shape": {"custom"}, "design": {testDesign(anchor)}, "required_orders": {goal}}))
		mustContain(t, page.Body, "Elemento guardado.")
		var id int64
		if err := a.S.DB.Get(&id, "SELECT id FROM character_items WHERE name=?", name); err != nil {
			t.Fatal(err)
		}
		return id
	}
	tie := create("accessory", "Corbata", "torso", "0")
	hair := create("hair", "Cabello propio", "head", "0")
	locked := create("accessory", "Premio", "head", "100")
	choices := []accessoryChoice{{Value: "anteojos", Color: "#ff0000"}, {Value: "item:" + itoa(tie), Color: "#00ff00"}, {Value: "moño", Color: "#0000ff"}}
	encode := func(items []accessoryChoice) string { b, _ := json.Marshal(items); return string(b) }
	form := appearanceForm()
	form.Set("hair_style", "item:"+itoa(hair))
	form.Set("accessory", "ninguno")
	form.Set("accessories", encode(choices))
	person.get("/cuenta/contrasena")
	mustContain(t, person.follow(person.post("/cuenta/personaje", form)).Body, "Personaje guardado.")
	read := func() MunecoPerson {
		t.Helper()
		var data munecosData
		if err := json.Unmarshal([]byte(person.get(munecosPath).Body), &data); err != nil {
			t.Fatal(err)
		}
		for _, p := range data.People {
			if p.ID == ana {
				return p
			}
		}
		t.Fatal("falta personaje")
		return MunecoPerson{}
	}
	p := read()
	if len(p.Accessories) != 3 || p.Accessories[1].Color != "#00ff00" || p.Accessories[1].Shape != "custom" || p.HairStyle != "custom" || p.HairDesign == "" {
		t.Fatalf("apariencia incompleta: %+v", p)
	}
	var d characterDesign
	if err := json.Unmarshal([]byte(p.Accessories[1].Design), &d); err != nil || d.Anchor != "torso" {
		t.Fatal("anclaje perdido")
	}
	// A forged locked selection cannot partially change clothes or other accessories.
	form.Set("clothing_color", "#abcdef")
	form.Set("accessories", encode(append(choices, accessoryChoice{Value: "item:" + itoa(locked), Color: "#123456"})))
	mustContain(t, person.follow(person.post("/cuenta/personaje", form)).Body, "Solo podés guardar accesorios desbloqueados.")
	p = read()
	if p.ClothingColor == "#abcdef" || len(p.Accessories) != 3 {
		t.Fatal("guardar elementos bloqueados modificó la configuración")
	}
	form.Set("accessories", `[{"value":"anteojos","color":"#123456","design":"<svg>"}]`)
	mustContain(t, person.follow(person.post("/cuenta/personaje", form)).Body, "Revisá la lista de accesorios.")
	// No cap on the number equipped; each instance has an independent color.
	many := make([]accessoryChoice, 80)
	for i := range many {
		many[i] = accessoryChoice{Value: "anteojos", Color: "#123456"}
	}
	form.Set("accessories", encode(many))
	mustContain(t, person.follow(person.post("/cuenta/personaje", form)).Body, "Personaje guardado.")
	if len(read().Accessories) != 80 {
		t.Fatal("se limitó la cantidad equipada")
	}
	form.Set("accessories", "[]")
	person.post("/cuenta/personaje", form)
	if len(read().Accessories) != 0 {
		t.Fatal("no se quitaron todos los accesorios")
	}
	// A manual grant also unlocks a custom drawing below its goal.
	admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(ana)}, "item_id": {itoa(locked)}})
	form.Set("accessories", encode([]accessoryChoice{{Value: "item:" + itoa(locked), Color: "#123456"}}))
	person.post("/cuenta/personaje", form)
	if len(read().Accessories) != 1 {
		t.Fatal("no se pudo equipar el elemento otorgado")
	}
	admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(ana)}, "item_id": {itoa(locked)}, "action": {"revoke"}})
	if len(read().Accessories) != 0 {
		t.Fatal("permanece equipado un elemento revocado")
	}
}

func TestMigrateLegacyAccessory(t *testing.T) {
	src := newTestApp(t)
	admin := src.login("Admin", true)
	admin.get("/cuenta/contrasena")
	admin.post("/cuenta/personaje", appearanceForm())
	data := exportBytes(t, admin)
	old := withCopy(t, data, "DROP TABLE user_accessories", "ALTER TABLE character_items DROP COLUMN design", "ALTER TABLE users DROP COLUMN nickname", "ALTER TABLE users DROP COLUMN payment_alias", "ALTER TABLE character_items DROP COLUMN obtainable", "PRAGMA user_version=8")
	dst := newTestApp(t)
	other := dst.login("Other", true)
	response := importFile(other, "claveSegura1", old)
	if response.Location != "/ingresar" {
		t.Fatalf("migrar: %d %s", response.Code, response.Body)
	}
	var shape, color string
	if err := dst.S.DB.QueryRow("SELECT shape,color FROM user_accessories").Scan(&shape, &color); err != nil || shape != "anteojos" || color != "#223344" {
		t.Fatalf("accesorio anterior perdido: %s %s %v", shape, color, err)
	}
}
