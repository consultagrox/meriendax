package app

import (
	"encoding/json"
	"net/http"
	"testing"
	"time"
)

func TestMunecosMonthItems(t *testing.T) {
	a := newTestApp(t)
	carla := a.login("Carla", true)
	collector := a.opsUserID("Carla")
	ana := a.createUser("Ana", false)
	beto := a.createUser("Beto", false)
	month := time.Now().In(Asuncion).Format("2006-01") + "-02 10:00:00"
	round := func(status, created string) int64 {
		id := a.opsRound(collector, status)
		a.S.DB.MustExec("UPDATE rounds SET created_at=? WHERE id=?", created, id)
		return id
	}
	r1, r2, r3 := round("closed", month), round("open", month), round("closed", month)
	chipa := func(q int64) opsItem { return opsItem{product: 1, name: "Chipa", price: 3000, quantity: q} }
	cocido := func(q int64) opsItem { return opsItem{product: 2, name: "Cocido", price: 2500, quantity: q} }
	a.opsOrder(r1, ana, "", "active", 0, chipa(3), cocido(1))
	a.opsOrder(r2, ana, "", "active", 0, chipa(2))
	a.opsOrder(r3, ana, "", "cancelled", 0, chipa(9))                                  // cancelado: no cuenta
	a.opsOrder(round("cancelled", month), ana, "", "active", 0, chipa(9))              // recepción cancelada: no cuenta
	a.opsOrder(round("closed", "2000-01-05 10:00:00"), ana, "", "active", 0, chipa(9)) // otro mes
	a.opsOrder(r1, beto, "", "active", 0, cocido(1))
	a.opsOrder(r2, beto, "", "active", 0)                  // pedido sin artículos
	a.opsOrder(r1, nil, "Invitada", "active", 0, chipa(4)) // invitados sin cuenta: no tienen muñeco

	res := carla.get(munecosPath)
	if res.Code != http.StatusOK || res.Header.Get("Content-Type") != "application/json" {
		t.Fatalf("muñecos: %d %s", res.Code, res.Header.Get("Content-Type"))
	}
	var got munecosData
	if err := json.Unmarshal([]byte(res.Body), &got); err != nil {
		t.Fatal(err)
	}
	if got.Me != collector {
		t.Fatalf("cuenta actual: %d", got.Me)
	}
	want := map[string]int64{"Ana": 6, "Beto": 1, "Carla": 0}
	if len(got.People) != len(want) {
		t.Fatalf("personas: %+v", got.People)
	}
	for _, p := range got.People {
		if want[p.Name] != p.Items {
			t.Fatalf("artículos del mes de %s: %d, se esperaban %d", p.Name, p.Items, want[p.Name])
		}
	}

	// Sin sesión no hay datos; la pantalla los muestra solo con la sesión iniciada.
	if res := a.newClient().get(munecosPath); res.Code == http.StatusOK {
		t.Fatal("los muñecos se ven sin sesión")
	}
	mustContain(t, carla.get("/").Body, `id="munecos"`)
}

func TestMunecosDebt(t *testing.T) {
	a := newTestApp(t)
	carla := a.login("Carla", true)
	collector := a.opsUserID("Carla")
	ana := a.createUser("Ana", false)
	beto := a.createUser("Beto", false)
	diego := a.createUser("Diego", false)
	elena := a.createUser("Elena", false)
	closed, open, cancelled := a.opsRound(collector, "closed"), a.opsRound(collector, "open"), a.opsRound(collector, "cancelled")
	chipa := opsItem{product: 1, name: "Chipa", price: 3000, quantity: 2}
	a.opsOrder(closed, ana, "", "active", 1000, chipa)   // debe 5.000: al corral
	a.opsOrder(closed, beto, "", "active", 6000, chipa)  // pagó todo
	a.opsOrder(open, diego, "", "active", 0, chipa)      // la recepción sigue abierta: todavía no debe
	a.opsOrder(cancelled, elena, "", "active", 0, chipa) // recepción cancelada: no debe nada
	a.opsOrder(closed, elena, "", "cancelled", 0, chipa) // pedido cancelado: no debe nada

	var got munecosData
	if err := json.Unmarshal([]byte(carla.get(munecosPath).Body), &got); err != nil {
		t.Fatal(err)
	}
	debt := map[string]bool{}
	for _, p := range got.People {
		debt[p.Name] = p.Debt
	}
	want := map[string]bool{"Ana": true, "Beto": false, "Diego": false, "Elena": false, "Carla": false}
	for name, d := range want {
		if debt[name] != d {
			t.Errorf("%s: deuda %v, se esperaba %v", name, debt[name], d)
		}
	}
	// Ranking del mes (empatados en unidades, por nombre), recepción abierta y deuda vieja.
	a.S.DB.MustExec("UPDATE rounds SET created_at=datetime('now','-3 hours'),ended_at=datetime('now','-3 hours')")
	got = munecosData{}
	if err := json.Unmarshal([]byte(carla.get(munecosPath).Body), &got); err != nil {
		t.Fatal(err)
	}
	rank := map[string]int{}
	for _, p := range got.People {
		rank[p.Name] = p.Rank
		if p.Name == "Ana" && p.DebtDays != 0 {
			t.Errorf("Ana: %d días de deuda, se esperaba 0", p.DebtDays)
		}
	}
	if rank["Ana"] != 1 || rank["Beto"] != 2 || rank["Diego"] != 3 || rank["Carla"] != 0 {
		t.Errorf("ranking inesperado: %v", rank)
	}
	if got.Round == nil || got.Round.Collector != collector || len(got.Round.Ordered) != 1 || got.Round.Ordered[0] != diego {
		t.Errorf("recepción abierta inesperada: %+v", got.Round)
	}
	a.S.DB.MustExec("UPDATE rounds SET ended_at=datetime('now','-3 hours','-9 days') WHERE id=?", closed)
	got = munecosData{}
	if err := json.Unmarshal([]byte(carla.get(munecosPath).Body), &got); err != nil {
		t.Fatal(err)
	}
	for _, p := range got.People {
		if p.Name == "Ana" && p.DebtDays != 9 {
			t.Errorf("Ana: %d días de deuda, se esperaban 9", p.DebtDays)
		}
	}
}
