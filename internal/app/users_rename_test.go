package app

import (
	"net/url"
	"strings"
	"testing"
)

func TestUsersRename(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	ana := a.createUser("Ana", false)
	a.createUser("Beto", false)
	admin.get("/usuarios")
	admin.post("/usuarios/"+itoa(ana)+"/nombre", url.Values{"name": {"Beto"}})
	var name string
	a.S.DB.Get(&name, "SELECT name FROM users WHERE id=?", ana)
	if name != "Ana" {
		t.Fatalf("no se debe repetir un nombre: %q", name)
	}
	admin.post("/usuarios/"+itoa(ana)+"/nombre", url.Values{"name": {"AnaPérez"}})
	a.S.DB.Get(&name, "SELECT name FROM users WHERE id=?", ana)
	if name != "AnaPérez" {
		t.Fatalf("el nombre no cambió: %q", name)
	}
}

func TestUsernameRestrictions(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	ana := a.createUser("Ana", false)
	for _, name := range []string{"Ana Pérez", " Ana", "Ana ", "Ana!", "Ana?", "Ana#", "Ana_B", "Ana-B", "Ana.B", "Ana\tB", "Ana\u00a0B", "Ana🙂"} {
		for _, path := range []string{"/usuarios", "/usuarios/" + itoa(ana) + "/nombre"} {
			page := admin.follow(admin.post(path, url.Values{"name": {name}}))
			if !strings.Contains(page.Body, "sin espacios") && !strings.Contains(page.Body, "caracteres no válidos") {
				t.Errorf("%s aceptó %q", path, name)
			}
		}
	}
	var count int
	if err := a.S.DB.Get(&count, "SELECT COUNT(*) FROM users"); err != nil || count != 2 {
		t.Fatalf("se crearon usuarios inválidos: %d, %v", count, err)
	}
	var name string
	if err := a.S.DB.Get(&name, "SELECT name FROM users WHERE id=?", ana); err != nil || name != "Ana" {
		t.Fatalf("se modificó el nombre con un valor inválido: %q, %v", name, err)
	}
	for _, name := range []string{"José123", "Ñandú", "Ana2"} {
		if page := admin.follow(admin.post("/usuarios", url.Values{"name": {name}, "nickname": {name}, "payment_alias": {"123456"}})); !strings.Contains(page.Body, "Cambios guardados.") {
			t.Errorf("se rechazó el usuario válido %q", name)
		}
	}
}
