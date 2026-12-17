package app

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"net/url"
	"strings"
	"testing"

	"golang.org/x/image/webp"
)

func testDesign(anchor string) string {
	d := characterDesign{Anchor: anchor, Layer: "front", ScaleX: 1, ScaleY: 1, Shapes: []designShape{{Type: "diamond", Width: 14, Height: 30, Fill: "primary", Stroke: "none", StrokeWidth: 1}}}
	b, _ := json.Marshal(d)
	return string(b)
}

func TestCharacterDesignValidation(t *testing.T) {
	raw := testDesign("torso")
	for _, anchor := range []string{"head", "mouth", "torso", "waist", "feet"} {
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
	old := withCopy(t, data, "DROP TABLE user_accessories", "ALTER TABLE character_items DROP COLUMN design", "ALTER TABLE users DROP COLUMN nickname", "ALTER TABLE users DROP COLUMN payment_alias", "ALTER TABLE character_items DROP COLUMN obtainable", "ALTER TABLE user_appearance DROP COLUMN skin_color", "ALTER TABLE user_appearance DROP COLUMN eye_style", "DELETE FROM character_items WHERE builtin_key<>''", "DROP INDEX character_builtin", "ALTER TABLE character_items DROP COLUMN builtin_key", "ALTER TABLE user_appearance DROP COLUMN eye_item_id", "DROP TABLE eye_styles", "ALTER TABLE user_appearance DROP COLUMN skin_item_id", "DELETE FROM character_items WHERE kind='skin'", "DROP TABLE eye_grants", "PRAGMA user_version=8")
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

func TestCharacterDesignImage(t *testing.T) {
	pngData := func(w, h int) string {
		img := image.NewNRGBA(image.Rect(0, 0, w, h))
		img.Set(0, 0, color.NRGBA{R: 200, A: 255})
		var b bytes.Buffer
		_ = png.Encode(&b, img)
		return "data:image/png;base64," + base64.StdEncoding.EncodeToString(b.Bytes())
	}
	design := func(img string) string {
		d := characterDesign{Anchor: "feet", Layer: "front", ScaleX: 1, ScaleY: 1, Shapes: []designShape{{Type: "image", Width: 30, Height: 20, Fill: "none", Stroke: "none", Image: img}}}
		b, _ := json.Marshal(d)
		return string(b)
	}
	got, err := validateCharacterDesign(design(pngData(40, 20)))
	if err != nil || !strings.Contains(got, `"image":"data:image/png;base64,`) {
		t.Fatalf("PNG válido rechazado: %v", err)
	}
	gif := "data:image/gif;base64," + base64.StdEncoding.EncodeToString([]byte("GIF89a"))
	for name, bad := range map[string]string{
		"GIF":          gif,
		"base64 roto":  "data:image/png;base64,@@@",
		"muy grande":   pngData(designImageMax+1, 10),
		"vacía":        "",
		"no es imagen": "data:image/png;base64," + base64.StdEncoding.EncodeToString([]byte("<svg onload=alert(1)>")),
	} {
		if _, err := validateCharacterDesign(design(bad)); err == nil {
			t.Fatalf("%s: aceptada", name)
		}
	}
	if _, err := validateCharacterDesign(strings.Replace(testDesign("head"), `"stroke_width":1`, `"stroke_width":1,"image":"`+pngData(4, 4)+`"`, 1)); err == nil {
		t.Fatal("imagen en una forma que no es imagen: aceptada")
	}
}

// testWebP es un WebP de 4×4 con transparencia y perfil de color, tal como lo genera Chrome.
const testWebP = "data:image/webp;base64,UklGRj4CAABXRUJQVlA4WAoAAAAwAAAAAwAAAwAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZBTFBICwAAAAEPMIAREaIDEf0PAFZQOCA8AAAAEAIAnQEqBAAEAAEAGiWoAnRHAGSAfoADYAD+9r4Hdcr4ydvX69pk7f/NF/+NLK85cv+ff/GllecgAAAA"

func TestDesignImageCompression(t *testing.T) {
	// WebP: se guarda sin el perfil de color y conserva la transparencia.
	got, err := designImage(testWebP)
	if err != nil || len(got) >= len(testWebP) {
		t.Fatalf("webp: %v (%d → %d)", err, len(testWebP), len(got))
	}
	raw, _ := base64.StdEncoding.DecodeString(strings.TrimPrefix(got, "data:image/webp;base64,"))
	if bytes.Contains(raw, []byte("ICCP")) || raw[20]&0x10 == 0 {
		t.Fatal("webp: quedó el perfil o se perdió la marca de transparencia")
	}
	if img, err := webp.Decode(bytes.NewReader(raw)); err != nil {
		t.Fatal(err)
	} else if _, _, _, a := img.At(0, 0).RGBA(); a == 0 || a == 0xffff {
		t.Fatalf("webp: transparencia perdida (alfa %d)", a)
	}
	animated := []byte(strings.Clone(string(raw)))
	animated[20] |= 0x02
	if _, err := designImage("data:image/webp;base64," + base64.StdEncoding.EncodeToString(animated)); err == nil {
		t.Fatal("webp animado: aceptado")
	}

	// PNG con pocos colores: pasa a paleta, pesa menos y la transparencia sigue igual.
	src := image.NewNRGBA(image.Rect(0, 0, 200, 200))
	for y := 0; y < 200; y++ {
		for x := 0; x < 100; x++ {
			src.Set(x, y, color.NRGBA{R: 20, G: 120, B: 200, A: uint8(40 + y%3*60)})
		}
	}
	var b bytes.Buffer
	_ = png.Encode(&b, src)
	in := "data:image/png;base64," + base64.StdEncoding.EncodeToString(b.Bytes())
	got, err = designImage(in)
	if err != nil || len(got) >= len(in) {
		t.Fatalf("png: %v (%d → %d)", err, len(in), len(got))
	}
	raw, _ = base64.StdEncoding.DecodeString(strings.TrimPrefix(got, "data:image/png;base64,"))
	out, err := png.Decode(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}
	if _, ok := out.(*image.Paletted); !ok {
		t.Fatalf("png: sin paleta (%T)", out)
	}
	for _, p := range [][2]int{{0, 0}, {50, 1}, {99, 2}, {150, 5}} {
		want := color.NRGBAModel.Convert(src.At(p[0], p[1]))
		if gotC := color.NRGBAModel.Convert(out.At(p[0], p[1])); gotC != want {
			t.Fatalf("png: píxel %v cambió: %v → %v", p, want, gotC)
		}
	}
}
