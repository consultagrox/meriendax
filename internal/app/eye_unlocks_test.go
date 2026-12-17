package app

import (
	"encoding/json"
	"net/url"
	"strings"
	"testing"
)

func TestEyeUnlockGoalsGrantsAndBattlePass(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	person := a.login("Ana", false)
	other := a.login("Beto", false)
	uid := a.opsUserID("Ana")
	path := configurationPath + "/ojos"
	if strings.Contains(person.get("/").Body, `href="/pase-de-batallax"`) {
		t.Fatal("los estilos libres predeterminados activan el pase")
	}
	create := func(name, shape, goal, obtainable string) int64 {
		t.Helper()
		admin.get(configurationPath)
		mustContain(t, admin.follow(admin.post(path, url.Values{"name": {name}, "shape": {shape}, "required_orders": {goal}, "obtainable": {obtainable}})).Body, "Estilo de ojos guardado.")
		var id int64
		if err := a.S.DB.Get(&id, "SELECT id FROM eye_styles WHERE name=?", name); err != nil {
			t.Fatal(err)
		}
		return id
	}
	manual := create("Ojos exclusivos", "rimel", "0", "0")
	if strings.Contains(person.get("/").Body, `href="/pase-de-batallax"`) {
		t.Fatal("un estilo manual activó el pase")
	}
	goal := create("Ojos premio", "almendrados", "2", "1")
	mustContain(t, person.get("/").Body, `href="/pase-de-batallax"`)
	read := func(c *client) battlePassData {
		t.Helper()
		var data battlePassData
		if err := json.Unmarshal([]byte(c.get(battlePassPath+"/datos").Body), &data); err != nil {
			t.Fatal(err)
		}
		return data
	}
	save := func(value string) response {
		t.Helper()
		f := appearanceForm()
		f.Set("eye_style", value)
		f.Set("clothing_color", "#abcdef")
		return person.follow(person.post("/cuenta/personaje", f))
	}
	for _, id := range []int64{goal, manual} {
		mustContain(t, save("eye:"+itoa(id)).Body, "Elegí un estilo de ojos desbloqueado.")
	}
	if read(person).Person.ClothingColor == "#abcdef" {
		t.Fatal("guardar un estilo bloqueado modificó otra elección")
	}
	admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(uid)}, "item_id": {"eye:" + itoa(goal)}})
	if data := read(person); !data.Rewards[0].Available || data.Orders != 0 {
		t.Fatal("otorgar manualmente no marcó el premio como obtenido antes de la meta", data)
	}
	mustContain(t, save("eye:"+itoa(goal)).Body, "Personaje guardado.")
	admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(uid)}, "item_id": {"eye:" + itoa(goal)}, "action": {"revoke"}})
	if data := read(person); data.Rewards[0].Available || data.Person.EyeItemID == goal {
		t.Fatal("se conservó un estilo otorgado tras revocarlo sin cumplir la meta", data)
	}
	for n := 1; n <= 2; n++ {
		round := a.opsRound(a.opsUserID("Admin"), "closed")
		a.opsOrder(round, uid, "", "active", 0, opsItem{1, "Chipa", 3000, 100})
		data := read(person)
		if len(data.Rewards) != 1 || data.Rewards[0].Kind != "eye" || data.Rewards[0].ID != goal || data.Rewards[0].Available != (n == 2) {
			t.Fatal("recompensas/conteo incorrectos", data.Rewards)
		}
	}
	// Cancelled orders and cancelled receptions do not unlock additional goals.
	for _, status := range []string{"cancelled", "active"} {
		round := a.opsRound(a.opsUserID("Admin"), "cancelled")
		a.opsOrder(round, uid, "", status, 0, opsItem{1, "Chipa", 3000, 100})
	}
	if read(person).Orders != 2 {
		t.Fatal("se contaron pedidos cancelados")
	}
	mustContain(t, save("eye:"+itoa(goal)).Body, "Personaje guardado.")
	if p := read(person).Person; p.EyeItemID != goal || p.EyeStyle != "almendrados" {
		t.Fatal("no se equipó el estilo desbloqueado", p)
	}
	grant := url.Values{"user_id": {itoa(uid)}, "item_id": {"eye:" + itoa(manual)}}
	person.get(configurationPath)
	mustContain(t, person.follow(person.post(configurationPath+"/asignaciones", grant)).Body, munecoSettingsForbidden)
	grant.Del("csrf")
	admin.get(configurationPath)
	mustContain(t, admin.follow(admin.post(configurationPath+"/asignaciones", grant)).Body, "Asignación actualizada.")
	mustContain(t, save("eye:"+itoa(manual)).Body, "Personaje guardado.")
	if p := read(person).Person; p.EyeItemID != manual || p.EyeStyle != "rimel" {
		t.Fatal("no se aplicó el otorgamiento manual", p)
	}
	if len(read(person).Rewards) != 1 {
		t.Fatal("un estilo no obtenible se incluyó en el pase")
	}
	if read(other).Person.EyeItemID == manual {
		t.Fatal("la asignación desbloqueó a otro usuario")
	}
	mustContain(t, admin.get(configurationPath).Body, `value="eye:`+itoa(manual)+`"`)
	grant.Set("action", "revoke")
	admin.post(configurationPath+"/asignaciones", grant)
	if p := read(person).Person; p.EyeItemID == manual || p.EyeStyle == "rimel" {
		t.Fatal("se conserva un estilo revocado", p)
	}
	mustContain(t, save("eye:"+itoa(manual)).Body, "Elegí un estilo de ojos desbloqueado.")
	// Raw legacy names cannot bypass a newly restricted system style.
	admin.post(path, url.Values{"id": {"-3"}, "name": {"Rímel reservado"}, "shape": {"rimel"}, "required_orders": {"0"}, "obtainable": {"0"}})
	mustContain(t, save("rimel").Body, "Elegí un estilo de ojos desbloqueado.")
	// Withdrawing a grant keeps a style available if the goal was achieved.
	admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(uid)}, "item_id": {"eye:" + itoa(goal)}})
	save("eye:" + itoa(goal))
	admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(uid)}, "item_id": {"eye:" + itoa(goal)}, "action": {"revoke"}})
	if read(person).Person.EyeItemID != goal {
		t.Fatal("revocar quitó un estilo obtenido por pedidos")
	}
	for _, bad := range []url.Values{
		{"required_orders": {"-1"}}, {"required_orders": {"1.5"}}, {"required_orders": {"1000001"}}, {"required_orders": {"0", "1"}},
		{"obtainable": {""}}, {"obtainable": {"yes"}}, {"obtainable": {"0", "1"}},
	} {
		bad.Set("name", "Inválido")
		bad.Set("shape", "clasicos")
		admin.post(path, bad)
	}
	var count int
	a.S.DB.Get(&count, "SELECT COUNT(*) FROM eye_styles WHERE name='Inválido'")
	if count != 0 {
		t.Fatal("se aceptó una regla inválida")
	}
}

func TestEyeUnlockMigrationAndExport(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	admin.post(configurationPath+"/ojos", url.Values{"name": {"Privado"}, "shape": {"custom"}, "design": {testDesign("eyes")}, "required_orders": {"50"}, "obtainable": {"0"}})
	var id int64
	a.S.DB.Get(&id, "SELECT id FROM eye_styles WHERE name='Privado'")
	admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(a.opsUserID("Admin"))}, "item_id": {"eye:" + itoa(id)}})
	f := appearanceForm()
	f.Set("eye_style", "eye:"+itoa(id))
	admin.post("/cuenta/personaje", f)
	data := exportBytes(t, admin)
	old := withCopy(t, data, "DROP TABLE eye_grants", "ALTER TABLE eye_styles DROP COLUMN required_orders", "ALTER TABLE eye_styles DROP COLUMN obtainable", "PRAGMA user_version=15")
	for _, legacy := range []bool{false, true} {
		copy := data
		if legacy {
			copy = old
		}
		dst := newTestApp(t)
		if res := importFile(dst.login("Otro", true), "claveSegura1", copy); res.Location != "/ingresar" {
			t.Fatal("no se importó/migró", res.Body)
		}
		var rule eyeStyle
		if err := dst.S.DB.Get(&rule, "SELECT * FROM eye_styles WHERE id=?", id); err != nil {
			t.Fatal(err)
		}
		var grants int
		dst.S.DB.Get(&grants, "SELECT COUNT(*) FROM eye_grants WHERE item_id=?", id)
		if legacy {
			if !rule.Obtainable || rule.RequiredOrders != 0 || grants != 0 {
				t.Fatal("la migración cambió la disponibilidad previa", rule, grants)
			}
		} else if rule.Obtainable || rule.RequiredOrders != 50 || grants != 1 {
			t.Fatal("la copia perdió las reglas/asignaciones", rule, grants)
		}
		var selected int64
		if err := dst.S.DB.Get(&selected, "SELECT eye_item_id FROM user_appearance"); err != nil || selected != id {
			t.Fatal("se perdió el estilo equipado", selected, err)
		}
	}
}
