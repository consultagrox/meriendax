package app

import (
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"
)

func appearanceForm() url.Values {
	return url.Values{"clothing_color": {"#123ABC"}, "hair_color": {"#654321"}, "accessory_color": {"#223344"}, "hair_style": {"rizado"}, "accessory": {"anteojos"}}
}

func TestSaveOwnAppearance(t *testing.T) {
	a := newTestApp(t)
	c := a.login("Ana", false)
	ana := a.opsUserID("Ana")
	beto := a.createUser("Beto", false)
	round := a.opsRound(beto, "closed")
	a.S.DB.MustExec("UPDATE rounds SET created_at=? WHERE id=?", time.Now().In(Asuncion).Format("2006-01-02 15:04:05"), round)
	a.opsOrder(round, ana, "", "active", 0, opsItem{product: 1, name: "Chipa", price: 3000, quantity: 9})
	page := c.get("/cuenta/contrasena")
	mustContain(t, page.Body, "Mi personaje", "Vista previa de tu personaje", `data-items="9"`, "Peinado", "Accesorios", "Guardar personaje")
	form := appearanceForm()
	form.Set("user_id", itoa(beto))
	form.Set("items", "999999")
	form.Set("belly", "0")
	page = c.follow(c.post("/cuenta/personaje", form))
	mustContain(t, page.Body, "Personaje guardado.", `value="#123abc"`, `value="#654321"`, `data-items="9"`)
	var look MunecoAppearance
	if err := a.S.DB.Get(&look, "SELECT COALESCE(skin_item_id,0) skin_item_id,clothing_color,hair_color,accessory_color,hair_style,accessory,skin_color,eye_style,COALESCE(eye_item_id,0) eye_item_id FROM user_appearance WHERE user_id=?", ana); err != nil || look.ClothingColor != "#123abc" || look.HairStyle != "rizado" || look.Accessory != "anteojos" {
		t.Fatalf("apariencia: %+v, %v", look, err)
	}
	var n int
	if err := a.S.DB.Get(&n, "SELECT COUNT(*) FROM user_appearance WHERE user_id=?", beto); err != nil || n != 0 {
		t.Fatal("se modificó el personaje ajeno")
	}
	var data munecosData
	if err := json.Unmarshal([]byte(c.get(munecosPath).Body), &data); err != nil {
		t.Fatal(err)
	}
	for _, p := range data.People {
		if p.ID == beto {
			p.EyeItemID = 0
			p.SkinItemID = 0
		}
		if p.HairItemID < 0 {
			p.HairItemID = 0
		}
		if p.ID == ana && (p.Items != 9 || p.MunecoAppearance != look) {
			t.Fatalf("los personajes no muestran la elección guardada o alteraron el conteo: %+v", p)
		}
		if p.ID == beto && p.MunecoAppearance != defaultAppearance("Beto") {
			t.Fatal("la elección afectó a otra persona")
		}
	}
	// Otro dispositivo de la misma persona obtiene la configuración guardada.
	other := a.login("Ana", false)
	mustContain(t, other.get("/cuenta/contrasena").Body, `value="#123abc"`, `data-items="9"`)
	form = appearanceForm()
	form.Set("accessory", "gorro")
	other.post("/cuenta/personaje", form)
	if err := a.S.DB.Get(&n, "SELECT COUNT(*) FROM user_appearance WHERE user_id=?", ana); err != nil || n != 1 {
		t.Fatal("guardar otra vez duplicó la configuración")
	}
	var accessory string
	if err := a.S.DB.Get(&accessory, "SELECT accessory FROM user_appearance WHERE user_id=?", ana); err != nil || accessory != "gorro" {
		t.Fatal("no se actualizó el accesorio")
	}
	// El tamaño sigue cambiando al cambiar las cantidades de pedidos, sin guardar la apariencia.
	a.S.DB.MustExec("UPDATE order_items SET quantity=20 WHERE order_id IN (SELECT id FROM orders WHERE user_id=?)", ana)
	mustContain(t, c.get("/cuenta/contrasena").Body, `data-items="20"`, `value="#123abc"`)
}

func TestAppearanceValidationAndPermissions(t *testing.T) {
	a := newTestApp(t)
	c := a.login("Ana", false)
	for _, tc := range []struct{ field, value string }{
		{"clothing_color", "red"}, {"clothing_color", `#fff\" onload=alert(1)`},
		{"hair_color", "#12345g"}, {"accessory_color", "#123"}, {"clothing_color", ""},
		{"hair_style", "inventado"}, {"accessory", "<script>"}, {"hair_style", ""},
	} {
		form := appearanceForm()
		form.Set(tc.field, tc.value)
		page := c.follow(c.post("/cuenta/personaje", form))
		if !strings.Contains(page.Body, "Elegí un color válido") && !strings.Contains(page.Body, "Elegí un peinado") {
			t.Errorf("se aceptó %s=%q", tc.field, tc.value)
		}
	}
	var n int
	if err := a.S.DB.Get(&n, "SELECT COUNT(*) FROM user_appearance"); err != nil || n != 0 {
		t.Fatal("se guardó una elección inválida")
	}
	if res := a.newClient().post("/cuenta/personaje", appearanceForm()); res.Location != "/ingresar" {
		t.Fatal("se aceptó una elección sin sesión")
	}
	form := appearanceForm()
	form.Set("csrf", "incorrecto")
	page := c.follow(c.post("/cuenta/personaje", form))
	mustContain(t, page.Body, "La sesión del formulario venció")
	if err := a.S.DB.Get(&n, "SELECT COUNT(*) FROM user_appearance"); err != nil || n != 0 {
		t.Fatal("se guardó sin un token CSRF válido")
	}
	admin := a.login("Admin", true)
	mustContain(t, admin.follow(admin.post("/cuenta/personaje", appearanceForm())).Body, "Personaje guardado.")
}

func TestInitialPasswordBlocksAppearance(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	admin.post("/usuarios", url.Values{"name": {"Ana"}, "nickname": {"Ana"}, "payment_alias": {"123456"}})
	c := a.newClient()
	if res := c.post("/ingresar", url.Values{"name": {"Ana"}, "password": {"Ana123"}}); res.Code != http.StatusSeeOther {
		t.Fatal("no se pudo ingresar")
	}
	if page := c.get("/cuenta/contrasena"); strings.Contains(page.Body, "data-muneco-editor") {
		t.Fatal("se ofreció personalizar antes del cambio de contraseña obligatorio")
	}
	c.post("/cuenta/personaje", appearanceForm())
	var n int
	if err := a.S.DB.Get(&n, "SELECT COUNT(*) FROM user_appearance"); err != nil || n != 0 {
		t.Fatal("se personalizó sin cambiar la contraseña inicial")
	}
}
