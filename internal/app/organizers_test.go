package app

import (
	"net/http"
	"net/url"
	"strings"
	"testing"
)

// Con el permiso, una persona abre recepciones y cobra las suyas, sin administrar nada más.
func TestRoundOrganizerPermission(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("ANGEL", true)
	person := a.login("Persona prueba", false)
	id := itoa(a.roundsInt("SELECT id FROM users WHERE name='Persona prueba'"))

	roundsExpect(t, person.get("/recepciones/nueva").Code == http.StatusForbidden, "sin permiso no organiza")
	roundsExpect(t, strings.Contains(roundsMsg(person, "/", "/recepciones", url.Values{"venue_id": {"1"}}), "No tenés permiso para organizar"), "sin permiso no abre")
	roundsExpect(t, !strings.Contains(person.get("/").Body, "Organizar recepción de pedidos"), "sin permiso no ve el botón")

	admin.get("/usuarios")
	roundsOK(admin, "/usuarios/"+id+"/organiza", url.Values{"can_organize": {"1"}})
	users := admin.get("/usuarios").Body
	roundsExpect(t, strings.Contains(users, " · organiza recepciones") && strings.Contains(users, "Quitar permiso de organizar recepciones"), "Equipo muestra el permiso")

	roundsExpect(t, strings.Contains(person.get("/").Body, "Organizar recepción de pedidos"), "con permiso ve el botón")
	roundsExpect(t, person.get("/recepciones/nueva").Code == http.StatusOK, "con permiso entra a organizar")
	res := roundsOK(person, "/recepciones", url.Values{"venue_id": {"1"}})
	roundsExpect(t, res.Location == "/recepciones/1" && a.roundsStr("SELECT collector_id FROM rounds WHERE id=1") == id, "la recepción queda a su nombre")
	roundsOK(admin, "/recepciones/1/personas/1", roundsQty("1", "2"))
	roundsOK(person, "/recepciones/1/cerrar", url.Values{})
	roundsExpect(t, person.get("/cobranzas").Code == http.StatusOK, "cobra sus recepciones")
	oid := itoa(a.roundsInt("SELECT id FROM orders WHERE round_id=1 AND user_id=1"))
	roundsOK(person, "/recepciones/1/pedidos/"+oid+"/pago", url.Values{"payment_mode": {"paid"}})
	roundsExpect(t, a.roundsInt("SELECT paid_amount FROM orders WHERE id="+oid) == a.roundsInt("SELECT SUM(quantity*unit_price) FROM order_items WHERE order_id="+oid), "registra el pago")
	for _, p := range []string{"/usuarios", "/catalogo", "/sistema"} {
		roundsExpect(t, person.get(p).Code == http.StatusForbidden, "no administra "+p)
	}

	admin.get("/usuarios")
	roundsOK(admin, "/usuarios/"+id+"/organiza", url.Values{"can_organize": {"0"}})
	roundsExpect(t, person.get("/recepciones/nueva").Code == http.StatusForbidden, "sin el permiso vuelve a no organizar")
}
