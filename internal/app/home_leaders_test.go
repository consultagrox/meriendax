package app

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"
)

func TestHomeLeadersUseCharacterMonthlyQuantities(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	collector := a.opsUserID("Admin")
	ids := []int64{a.createUser("LoginUno", false), a.createUser("LoginDos", false), a.createUser("LoginTres", false), a.createUser("LoginCuatro", false), a.createUser("LoginPendiente", false)}
	for i, nick := range []string{"Primero", "Segundo", "Alfa", "Zeta", "Pendiente"} {
		a.S.DB.MustExec("UPDATE users SET nickname=? WHERE id=?", nick, ids[i])
	}
	a.S.DB.MustExec("UPDATE users SET approval_status='pending' WHERE id=?", ids[4])
	month := time.Now().In(Asuncion).Format("2006-01") + "-02 10:00:00"
	round := func(status, created string) int64 {
		id := a.opsRound(collector, status)
		a.S.DB.MustExec("UPDATE rounds SET created_at=? WHERE id=?", created, id)
		return id
	}
	item := func(q int64) opsItem { return opsItem{1, "Chipa", 3000, q} }
	r1, r2, r3 := round("closed", month), round("closed", month), round("open", month)
	a.opsOrder(r1, ids[0], "", "active", 0, item(10))
	a.opsOrder(r1, ids[1], "", "active", 0, item(3))
	a.opsOrder(r2, ids[1], "", "active", 0, item(3))
	a.opsOrder(r3, ids[1], "", "active", 0, item(2))
	a.opsOrder(r1, ids[2], "", "active", 0, item(6))
	a.opsOrder(r1, ids[3], "", "active", 0, item(6))
	a.opsOrder(r1, ids[4], "", "active", 0, item(500))
	a.opsOrder(r2, ids[3], "", "cancelled", 0, item(100))
	a.opsOrder(round("cancelled", month), ids[3], "", "active", 0, item(100))
	a.opsOrder(round("closed", "2000-01-02 10:00:00"), ids[3], "", "active", 0, item(100))
	a.opsOrder(r1, nil, "Invitado", "active", 0, item(900))
	r, _ := http.NewRequest("GET", a.URL, nil)
	leaders, err := a.S.monthLeaders(r, time.Now())
	if err != nil || len(leaders) != 3 {
		t.Fatalf("ranking: %+v %v", leaders, err)
	}
	var characters munecosData
	if err := json.Unmarshal([]byte(admin.get(munecosPath).Body), &characters); err != nil {
		t.Fatal(err)
	}
	for i, qty := range []int64{10, 8, 6} {
		if leaders[i].ID != ids[i] || leaders[i].Items != qty {
			t.Fatalf("no se ordenó por artículos del mes: %+v", leaders)
		}
		for _, p := range characters.People {
			if p.ID == leaders[i].ID && p.Items != leaders[i].Items {
				t.Fatal("el ranking difiere del tamaño del personaje", p, leaders[i])
			}
		}
	}
	page := admin.get("/")
	start := strings.Index(page.Body, `<aside class="card home-leaders"`)
	if start < 0 {
		t.Fatal("falta la región de la derecha")
	}
	region := strings.SplitN(page.Body[start:], "</aside>", 2)[0]
	mustContain(t, region, "Ranking del mes", "Primero", "Segundo", "Alfa", "10", "8", "6")
	for _, hidden := range []string{"LoginUno", "LoginDos", "LoginTres", "LoginCuatro", "Zeta", "Pendiente", "Invitado"} {
		if strings.Contains(region, hidden) {
			t.Fatal("el ranking incluyó un nombre o una cuenta incorrecta", hidden)
		}
	}
	if !strings.Contains(region, "<span class=\"home-leader-place\" aria-hidden=\"true\">–</span><span class=\"home-leader-name\">Admin <small>(vos)</small>") {
		t.Fatal("falta el puesto propio de quien todavía no pidió", region)
	}
	own := a.login("LoginCuatro", false).get("/").Body
	own = strings.SplitN(own[strings.Index(own, `<aside class="card home-leaders"`):], "</aside>", 2)[0]
	mustContain(t, own, `<span class="home-leader-place" aria-hidden="true">4</span><span class="home-leader-name">Zeta <small>(vos)</small>`)
	first := a.login("LoginUno", false).get("/").Body
	if strings.Contains(first, "home-leader-own") || !strings.Contains(first, `class="is-me"`) {
		t.Fatal("quien está entre los tres primeros se marca en su fila, sin repetirse")
	}
	// Nicknames and totals update when the home page is rendered again.
	a.S.DB.MustExec("UPDATE users SET nickname='' WHERE id=?", ids[0])
	leaders, err = a.S.monthLeaders(r, time.Now())
	if err != nil || leaders[0].Name != "LoginUno" {
		t.Fatal("una cuenta sin apodo tiene que mostrarse con su usuario", leaders, err)
	}
	if body := a.newClient().get("/").Body; strings.Contains(body, "home-leaders") {
		t.Fatal("ranking visible sin sesión")
	}
}

func TestHomeLeadersEmptyAndAsuncionMonth(t *testing.T) {
	a := newTestApp(t)
	c := a.login("Admin", true)
	uid := a.opsUserID("Admin")
	mustContain(t, c.get("/").Body, "Ranking del mes", "Todavía no hay pedidos este mes.")
	r, _ := http.NewRequest("GET", a.URL, nil)
	for _, row := range []struct {
		created string
		qty     int64
	}{{"2026-12-31 22:00:00", 4}, {"2027-01-01 01:00:00", 9}} {
		round := a.opsRound(uid, "closed")
		a.S.DB.MustExec("UPDATE rounds SET created_at=? WHERE id=?", row.created, round)
		a.opsOrder(round, uid, "", "active", 0, opsItem{1, "Chipa", 3000, row.qty})
	}
	for i, now := range []time.Time{time.Date(2027, 1, 1, 2, 0, 0, 0, time.UTC), time.Date(2027, 1, 1, 6, 0, 0, 0, time.UTC)} {
		leaders, err := a.S.monthLeaders(r, now)
		if err != nil || len(leaders) != 1 || leaders[0].Items != []int64{4, 9}[i] {
			t.Fatal("no se reinició según el mes de Asunción", leaders, err)
		}
		people, err := a.S.MonthItems(r, now)
		if err != nil || len(people) != 1 || people[0].Items != leaders[0].Items {
			t.Fatal("los personajes y el ranking usan meses distintos", people, err)
		}
	}
}
