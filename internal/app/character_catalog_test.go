package app

import (
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"testing"
)

func TestCharacterUnlocksAndGrants(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	person := a.login("Ana", false)
	ana := a.opsUserID("Ana")
	admin.get(configurationPath)
	page := admin.follow(admin.post(configurationPath+"/elementos", url.Values{"kind": {"hair"}, "name": {"Trenzas especiales"}, "shape": {"trenzas"}, "required_orders": {"2"}}))
	mustContain(t, page.Body, "Elemento guardado.", "Trenzas especiales", "Otorgar elementos", "Tamaños", "Peinados")
	var id int64
	if err := a.S.DB.Get(&id, "SELECT id FROM character_items WHERE name='Trenzas especiales'"); err != nil {
		t.Fatal(err)
	}
	value := "item:" + itoa(id)
	available := func() bool {
		t.Helper()
		r, _ := http.NewRequest("GET", a.URL, nil)
		items, err := a.S.characterCatalog(r, ana)
		if err != nil {
			t.Fatalf("catálogo: %v %v", items, err)
		}
		for _, item := range items {
			if item.ID == id {
				return item.Available
			}
		}
		t.Fatal("falta elemento creado")
		return false
	}
	save := func() response {
		person.get("/cuenta/contrasena")
		form := appearanceForm()
		form.Set("hair_style", value)
		return person.follow(person.post("/cuenta/personaje", form))
	}
	if available() {
		t.Fatal("se desbloqueó sin pedidos")
	}
	mustContain(t, save().Body, "Elegí un peinado y un accesorio desbloqueados")
	// Quantities do not count as separate orders; cancelled orders/rounds do not count.
	r1 := a.opsRound(a.opsUserID("Admin"), "closed")
	a.opsOrder(r1, ana, "", "active", 0, opsItem{1, "Chipa", 3000, 200})
	r2 := a.opsRound(a.opsUserID("Admin"), "closed")
	a.opsOrder(r2, ana, "", "cancelled", 0, opsItem{1, "Chipa", 3000, 1})
	r3 := a.opsRound(a.opsUserID("Admin"), "cancelled")
	a.opsOrder(r3, ana, "", "active", 0, opsItem{1, "Chipa", 3000, 1})
	if available() {
		t.Fatal("se contaron cantidades o cancelaciones")
	}
	grant := url.Values{"user_id": {itoa(ana)}, "item_id": {itoa(id)}}
	admin.get(configurationPath)
	mustContain(t, admin.follow(admin.post(configurationPath+"/asignaciones", grant)).Body, "Asignación actualizada.")
	if !available() {
		t.Fatal("la asignación no desbloqueó")
	}
	mustContain(t, save().Body, "Personaje guardado.")
	readHair := func() string {
		t.Helper()
		var data munecosData
		if err := json.Unmarshal([]byte(person.get(munecosPath).Body), &data); err != nil {
			t.Fatal(err)
		}
		for _, p := range data.People {
			if p.ID == ana {
				return p.HairStyle
			}
		}
		t.Fatal("falta Ana")
		return ""
	}
	if readHair() != "trenzas" {
		t.Fatal("no se usa el dibujo del catálogo")
	}
	grant.Set("action", "revoke")
	admin.post(configurationPath+"/asignaciones", grant)
	if available() || readHair() == "trenzas" {
		t.Fatal("se conserva acceso después de revocarlo")
	}
	r4 := a.opsRound(a.opsUserID("Admin"), "closed")
	a.opsOrder(r4, ana, "", "active", 0, opsItem{1, "Chipa", 3000, 1})
	// Older months also unlock: only the belly count is monthly.
	a.S.DB.MustExec("UPDATE rounds SET created_at='2020-01-01 00:00:00' WHERE id=?", r4)
	if !available() {
		t.Fatal("la meta acumulada no desbloqueó")
	}
	mustContain(t, save().Body, "Personaje guardado.")
	admin.post(configurationPath+"/elementos", url.Values{"id": {itoa(id)}, "action": {"delete"}})
	if readHair() == "trenzas" {
		t.Fatal("el elemento eliminado sigue equipado")
	}
}

func TestCharacterConfigurationPermissionsAndValidation(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	person := a.login("Ana", false)
	if person.get(configurationPath).Code != http.StatusForbidden {
		t.Fatal("configuración accesible sin rol administrador")
	}
	if strings.Contains(person.get("/").Body, `href="/ajustes/configuracion"`) {
		t.Fatal("menú visible sin permiso")
	}
	admin.get(configurationPath)
	for _, path := range []string{configurationPath + "/elementos", configurationPath + "/asignaciones"} {
		mustContain(t, person.follow(person.post(path, url.Values{})).Body, munecoSettingsForbidden)
		mustContain(t, admin.follow(admin.post(path, url.Values{"csrf": {"incorrecto"}})).Body, "La sesión del formulario venció")
	}
	for _, form := range []url.Values{
		{"kind": {"hair"}, "name": {"Invalido"}, "shape": {"<svg onload=alert(1)>"}, "required_orders": {"0"}},
		{"kind": {"accessory"}, "name": {"Invalido"}, "shape": {"trenzas"}, "required_orders": {"0"}},
		{"kind": {"hair"}, "name": {"Invalido"}, "shape": {"cola"}, "required_orders": {"-1"}},
	} {
		mustContain(t, admin.follow(admin.post(configurationPath+"/elementos", form)).Body, "Completá el nombre")
	}
	var n int
	a.S.DB.Get(&n, "SELECT COUNT(*) FROM character_items WHERE builtin_key=''")
	if n != 0 {
		t.Fatal("se aceptaron elementos inválidos")
	}
	mustContain(t, admin.follow(admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {"999"}, "item_id": {"1"}})).Body, "Elegí un usuario y un elemento válidos")
}
