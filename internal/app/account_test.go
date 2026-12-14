package app

import (
	"net/http"
	"net/url"
	"strings"
	"testing"
)

func TestChangeOwnUsername(t *testing.T) {
	for _, role := range []struct {
		name  string
		admin bool
	}{{"persona", false}, {"administrador", true}} {
		t.Run(role.name, func(t *testing.T) {
			a := newTestApp(t)
			c := a.login("Ana", role.admin)
			otherID := a.createUser("Beto", false)
			var id int64
			var before string
			if err := a.S.DB.QueryRow("SELECT id,password_hash FROM users WHERE name='Ana'").Scan(&id, &before); err != nil {
				t.Fatal(err)
			}
			if page := c.get("/cuenta/contrasena"); !strings.Contains(page.Body, "Datos de cuenta") || !strings.Contains(page.Body, "Mi cuenta") {
				t.Fatal("la cuenta no muestra el formulario de nombre")
			}
			page := c.follow(c.post("/cuenta/nombre", url.Values{
				"name": {"José123"}, "current_password": {"claveSegura1"}, "user_id": {itoa(otherID)},
			}))
			if !strings.Contains(page.Body, "Nombre de usuario cambiado.") || !strings.Contains(page.Body, "José123") {
				t.Fatal("no se actualizó el nombre en la cuenta y su sesión")
			}
			var name, hash, otherName string
			if err := a.S.DB.QueryRow("SELECT name,password_hash FROM users WHERE id=?", id).Scan(&name, &hash); err != nil || name != "José123" || hash != before {
				t.Fatalf("se alteró la identidad o la contraseña: %q, %v", name, err)
			}
			if err := a.S.DB.Get(&otherName, "SELECT name FROM users WHERE id=?", otherID); err != nil || otherName != "Beto" {
				t.Fatalf("se modificó una cuenta ajena: %q, %v", otherName, err)
			}
			if res := a.newClient().post("/ingresar", url.Values{"name": {"José123"}, "password": {"claveSegura1"}}); res.Location != "/" {
				t.Fatal("no se puede ingresar con el nombre nuevo y la misma contraseña")
			}
			if res := a.newClient().post("/ingresar", url.Values{"name": {"Ana"}, "password": {"claveSegura1"}}); res.Location == "/" {
				t.Fatal("el nombre anterior todavía permite ingresar")
			}
		})
	}
}

func TestChangeOwnUsernameValidation(t *testing.T) {
	a := newTestApp(t)
	c := a.login("Ana", false)
	a.createUser("Beto", false)
	for _, tc := range []struct{ name, password, message string }{
		{"Ana Pérez", "claveSegura1", "sin espacios"},
		{" Ana", "claveSegura1", "sin espacios"},
		{"Ana!?#", "claveSegura1", "sin espacios"},
		{"", "claveSegura1", "Completá"},
		{strings.Repeat("a", 81), "claveSegura1", "admite hasta"},
		{"beto", "claveSegura1", "Ese nombre ya está en el equipo."},
		{"Ana2", "incorrecta", "La contraseña actual no es correcta."},
		{"Ana2", "", "La contraseña actual no es correcta."},
	} {
		c.get("/cuenta/contrasena")
		page := c.follow(c.post("/cuenta/nombre", url.Values{"name": {tc.name}, "current_password": {tc.password}}))
		if !strings.Contains(page.Body, tc.message) {
			t.Errorf("nombre %q: falta el error %q", tc.name, tc.message)
		}
	}
	var n int
	if err := a.S.DB.Get(&n, "SELECT COUNT(*) FROM users WHERE name='Ana'"); err != nil || n != 1 {
		t.Fatal("una solicitud inválida modificó la cuenta")
	}
	c.get("/cuenta/contrasena")
	page := c.follow(c.post("/cuenta/nombre", url.Values{"name": {"ANA"}, "current_password": {"claveSegura1"}}))
	if !strings.Contains(page.Body, "Nombre de usuario cambiado.") {
		t.Fatal("no se permitió cambiar las mayúsculas del propio nombre")
	}
}

func TestChangeOwnUsernameRequiresSessionAndCSRF(t *testing.T) {
	a := newTestApp(t)
	if res := a.newClient().post("/cuenta/nombre", url.Values{"name": {"Intruso"}, "current_password": {"claveSegura1"}}); res.Location != "/ingresar" {
		t.Fatal("se aceptó una solicitud sin sesión")
	}
	c := a.login("Ana", false)
	c.get("/cuenta/contrasena")
	request, err := http.NewRequest(http.MethodPost, a.URL+"/cuenta/nombre", strings.NewReader(url.Values{"name": {"Ana2"}, "current_password": {"claveSegura1"}}.Encode()))
	if err != nil {
		t.Fatal(err)
	}
	request.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	if page := c.follow(c.do(request)); !strings.Contains(page.Body, "La sesión del formulario venció") {
		t.Fatal("se aceptó cambiar el nombre sin CSRF")
	}
	var name string
	if err := a.S.DB.Get(&name, "SELECT name FROM users LIMIT 1"); err != nil || name != "Ana" {
		t.Fatal("se cambió el nombre sin CSRF")
	}
}

func TestInitialPasswordMustBeChangedBeforeUsername(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	admin.post("/usuarios", url.Values{"name": {"Ana"}, "nickname": {"Ana"}, "payment_alias": {"123456"}})
	c := a.newClient()
	c.post("/ingresar", url.Values{"name": {"Ana"}, "password": {"Ana123"}})
	if page := c.get("/cuenta/contrasena"); strings.Contains(page.Body, "Cambiar nombre de usuario") {
		t.Fatal("se muestra el formulario antes de cambiar la contraseña inicial")
	}
	page := c.follow(c.post("/cuenta/nombre", url.Values{"name": {"Ana2"}, "current_password": {"Ana123"}}))
	if !strings.Contains(page.Body, "Cambiá tu contraseña") {
		t.Fatal("se omitió el cambio obligatorio de contraseña")
	}
	var name string
	if err := a.S.DB.Get(&name, "SELECT name FROM users WHERE name='Ana'"); err != nil {
		t.Fatal("se cambió el nombre con la contraseña inicial")
	}
}
