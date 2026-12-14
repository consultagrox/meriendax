package app

import (
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"
)

func TestBattlePassProgressAndManualUnlocks(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	person := a.login("PrivateLogin", false)
	id := a.opsUserID("PrivateLogin")
	other := a.createUser("Other", false)
	a.S.DB.MustExec("UPDATE users SET nickname='Apodo visible' WHERE id=?", id)
	person.get("/cuenta/contrasena")
	person.post("/cuenta/personaje", appearanceForm())
	collector := a.opsUserID("Admin")
	for i, status := range []string{"closed", "closed", "open", "cancelled", "closed"} {
		round := a.opsRound(collector, status)
		created := "2020-01-01 12:00:00"
		if i == 2 {
			created = time.Now().In(Asuncion).Format("2006-01-02 15:04:05")
		}
		a.S.DB.MustExec("UPDATE rounds SET created_at=? WHERE id=?", created, round)
		orderStatus := "active"
		if i == 4 {
			orderStatus = "cancelled"
		}
		a.opsOrder(round, id, "", orderStatus, 0, opsItem{1, "Chipa", 3000, 200})
	}
	for _, row := range []struct {
		kind, name, shape string
		goal              int
	}{
		{"accessory", "Sin meta", "corona", 0},
		{"hair", "Rulos de premio", "rizado", 2},
		{"accessory", "Lentes de premio", "anteojos", 2},
		{"accessory", "Regalo manual", "custom", 20},
		{"hair", "Cabello pendiente", "cola", 30},
	} {
		a.S.DB.MustExec("INSERT INTO character_items(kind,name,shape,required_orders,design) VALUES(?,?,?,?,?)", row.kind, row.name, row.shape, row.goal, testDesign("torso"))
	}
	var manualID int64
	a.S.DB.Get(&manualID, "SELECT id FROM character_items WHERE name='Regalo manual'")
	admin.get(configurationPath)
	admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(id)}, "item_id": {itoa(manualID)}})
	read := func(c *client) battlePassData {
		t.Helper()
		res := c.get(battlePassPath + "/datos")
		if res.Code != http.StatusOK {
			t.Fatalf("API: %d %s", res.Code, res.Body)
		}
		var data battlePassData
		if err := json.Unmarshal([]byte(res.Body), &data); err != nil {
			t.Fatal(err)
		}
		return data
	}
	data := read(person)
	if data.Orders != 3 || data.Person.ID != id || data.Person.Name != "Apodo visible" || data.Person.Items != 200 {
		t.Fatalf("conteo o personaje equivocado: %+v", data)
	}
	if data.Person.ClothingColor != "#123abc" || data.Person.HairStyle != "rizado" || len(data.Person.Accessories) != 1 {
		t.Fatal("el pase no conserva la apariencia actual")
	}
	if len(data.Rewards) != 5 {
		t.Fatal("faltan recompensas")
	}
	for i, item := range data.Rewards {
		if i > 0 && item.RequiredOrders < data.Rewards[i-1].RequiredOrders {
			t.Fatal("metas desordenadas")
		}
		want := item.RequiredOrders <= 3 || item.ID == manualID
		if item.Available != want {
			t.Fatalf("desbloqueo incorrecto: %+v", item)
		}
	}
	if strings.Contains(person.get(battlePassPath+"/datos").Body, "PrivateLogin") {
		t.Fatal("se expone el usuario de acceso en el pase")
	}
	page := person.get(battlePassPath)
	mustContain(t, page.Body, "Pase de BatallaX", "pedidos acumulados", "Rulos de premio", "Regalo manual", "Cabello pendiente", "data-battle-zoom", "data-battle-viewport")
	mustContain(t, person.get("/").Body, `href="/pase-de-batallax"`)
	otherClient := a.login("Other", false)
	otherData := read(otherClient)
	if otherData.Person.ID != other || otherData.Orders != 0 {
		t.Fatal("se mezcló el progreso de dos personas")
	}
	for _, item := range otherData.Rewards {
		if item.ID == manualID && item.Available {
			t.Fatal("un regalo desbloqueó el elemento para otra persona")
		}
	}
	// Grant changes and new valid orders are reflected by the read-only data endpoint.
	admin.post(configurationPath+"/asignaciones", url.Values{"user_id": {itoa(id)}, "item_id": {itoa(manualID)}, "action": {"revoke"}})
	for _, item := range read(person).Rewards {
		if item.ID == manualID && item.Available {
			t.Fatal("no se actualizó una asignación retirada")
		}
	}
	round := a.opsRound(collector, "closed")
	a.opsOrder(round, id, "", "active", 0, opsItem{1, "Chipa", 3000, 1})
	if read(person).Orders != 4 {
		t.Fatal("no se actualizó el avance")
	}
}

func TestBattlePassPermissionsAndEmptyState(t *testing.T) {
	a := newTestApp(t)
	for _, path := range []string{battlePassPath, battlePassPath + "/datos"} {
		if res := a.newClient().get(path); res.Location != "/" {
			t.Fatal("el pase se abre sin sesión")
		}
	}
	c := a.login("Ana", false)
	mustContain(t, c.get(battlePassPath).Body, "Todavía no hay recompensas disponibles.")
	var data battlePassData
	if err := json.Unmarshal([]byte(c.get(battlePassPath+"/datos").Body), &data); err != nil || len(data.Rewards) != 0 || data.Orders != 0 {
		t.Fatal("estado inicial incorrecto", err)
	}
	id := a.opsUserID("Ana")
	a.S.DB.MustExec("UPDATE users SET must_change_password=1 WHERE id=?", id)
	if c.get(battlePassPath).Location != "/cuenta/contrasena" {
		t.Fatal("se omitió el cambio de contraseña inicial")
	}
	a.S.DB.MustExec("UPDATE users SET must_change_password=0,nickname='' WHERE id=?", id)
	if c.get(battlePassPath+"/datos").Location != "/cuenta/contrasena" {
		t.Fatal("se omitió completar el perfil")
	}
}
