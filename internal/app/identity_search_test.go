package app

import (
	"net/http"
	"net/url"
	"strings"
	"testing"
)

func TestSearchNicknameAndPrivateUsername(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	collector := a.login("ColecReservado902", false)
	observer := a.login("Observador", false)
	owner := a.opsUserID("ColecReservado902")
	a.S.DB.MustExec("UPDATE users SET nickname='Organizador azul' WHERE id=?", owner)
	person := a.createUser("LoginReservado901", false)
	a.S.DB.MustExec("UPDATE users SET nickname='Apodo Único' WHERE id=?", person)
	round, product, _ := guestsSeedRound(a, owner, "open")
	a.opsOrder(round, person, "", "active", 0, opsItem{product, "Chipa", 5000, 1})
	guest, err := a.S.DB.Exec("INSERT INTO orders(round_id,guest_name,guest_token_hash) VALUES(?,'Visitante especial','guest-search')", round)
	if err != nil {
		t.Fatal(err)
	}
	guestID, _ := guest.LastInsertId()
	base := "/recepciones/" + itoa(round)
	for _, path := range []string{base, base + "/cobranzas", "/cobranzas", base + "/agregar", base + "/invitados/" + itoa(guestID) + "/revisar"} {
		for _, query := range []string{"loginreservado901", "apodo unico"} {
			for _, client := range []*client{admin, collector} {
				page := client.get(path + "?q=" + url.QueryEscape(query))
				if page.Code != http.StatusOK {
					t.Fatalf("%s: %d %s", path, page.Code, page.Body)
				}
				mustContain(t, page.Body, "Apodo Único")
				visible := strings.Contains(page.Body, "Usuario: LoginReservado901")
				if visible != (client == admin) {
					t.Fatalf("visibilidad del usuario en %s: admin=%v, visible=%v", path, client == admin, visible)
				}
			}
		}
	}
	for _, path := range []string{base, base + "/cobranzas", "/cobranzas"} {
		page := observer.get(path + "?q=loginreservado901")
		mustContain(t, page.Body, "Apodo Único")
		if strings.Contains(page.Body, "LoginReservado901") {
			t.Fatalf("usuario filtrado a un miembro en %s", path)
		}
	}
	for _, query := range []string{"colecreservado902", "organizador azul"} {
		mustContain(t, admin.get("/historial?q="+url.QueryEscape(query)).Body, "Confitería Sol", "Usuario: ColecReservado902")
		page := observer.get("/historial?q=" + url.QueryEscape(query))
		mustContain(t, page.Body, "Confitería Sol", "Organizador azul")
		if strings.Contains(page.Body, "ColecReservado902") {
			t.Fatal("el historial reveló el usuario del organizador")
		}
	}
	mustContain(t, observer.get(base+"?q=visitante").Body, "Visitante especial")
	a.S.DB.MustExec("UPDATE users SET nickname='' WHERE id=?", person)
	page := observer.get(base + "?q=loginreservado901")
	// Sin apodo, se la muestra con su usuario.
	mustContain(t, page.Body, "LoginReservado901")
	mustContain(t, observer.get(munecosPath).Body, "LoginReservado901")
	if strings.Contains(page.Body, "Sin apodo") {
		t.Fatal("una cuenta sin apodo tiene que mostrarse con su usuario")
	}
}
