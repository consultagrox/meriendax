package app

import (
	"encoding/json"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"testing"
)

func TestMunecoThresholdSettings(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	person := a.login("Ana", false)
	read := func(c *client) munecosData {
		t.Helper()
		var data munecosData
		if err := json.Unmarshal([]byte(c.get(munecosPath).Body), &data); err != nil {
			t.Fatal(err)
		}
		return data
	}
	if got := read(person).Thresholds; !slices.Equal(got, defaultMunecoThresholds) {
		t.Fatalf("rangos originales: %v", got)
	}
	page := admin.get(munecoSettingsPath)
	mustContain(t, page.Body, "Tamaño según los artículos del mes", "Nivel 10", "Restaurar originales")
	if n := strings.Count(page.Body, "data-muneco-level="); n != 10 {
		t.Fatalf("debe haber una vista previa por nivel: %d", n)
	}
	newValues := []string{"1", "3", "6", "10", "15", "21", "28", "36", "45"}
	page = admin.follow(admin.post(munecoSettingsPath, url.Values{"threshold": newValues}))
	mustContain(t, page.Body, "Rangos de personajes guardados.", `value="45"`)
	want := []int64{1, 3, 6, 10, 15, 21, 28, 36, 45}
	if got := read(person).Thresholds; !slices.Equal(got, want) {
		t.Fatalf("el equipo no recibe los rangos nuevos: %v", got)
	}
	mustContain(t, person.get("/cuenta/contrasena").Body, `data-thresholds="[1,3,6,10,15,21,28,36,45]"`)
	var raw string
	if err := a.S.DB.Get(&raw, "SELECT value FROM app_settings WHERE key=?", munecoThresholdsKey); err != nil || raw != "[1,3,6,10,15,21,28,36,45]" {
		t.Fatalf("los rangos no quedaron guardados: %q, %v", raw, err)
	}
	other := a.login("Admin", true)
	mustContain(t, other.get(munecoSettingsPath).Body, `value="45"`)
	page = admin.follow(admin.post(munecoSettingsPath, url.Values{"action": {"defaults"}}))
	mustContain(t, page.Body, "Rangos originales restaurados.")
	if got := read(person).Thresholds; !slices.Equal(got, defaultMunecoThresholds) {
		t.Fatalf("no se restauraron los rangos: %v", got)
	}
	var n int
	if err := a.S.DB.Get(&n, "SELECT COUNT(*) FROM app_settings WHERE key=?", pushKeySetting); err != nil || n != 1 {
		t.Fatal("cambiar los rangos afectó otra configuración")
	}
}

func TestMunecoThresholdValidationAndPermissions(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	valid := []string{"2", "5", "9", "14", "20", "27", "35", "42", "50"}
	bad := [][]string{nil, valid[:8], append(slices.Clone(valid), "60")}
	for _, value := range []string{"", "0", "-1", "5", "15", "1.5", "1e2", "1000001", "999999999999999999999999", "<script>"} {
		values := slices.Clone(valid)
		values[2] = value
		bad = append(bad, values)
	}
	for _, values := range bad {
		page := admin.follow(admin.post(munecoSettingsPath, url.Values{"threshold": values}))
		if !strings.Contains(page.Body, "Completá los nueve") && !strings.Contains(page.Body, "Usá cantidades enteras") && !strings.Contains(page.Body, "no pueden superar") {
			t.Errorf("se aceptaron límites inválidos: %v", values)
		}
	}
	if res := a.newClient().get(munecoSettingsPath); res.Code == http.StatusOK {
		t.Fatal("se abrió la configuración sin sesión")
	}
	person := a.login("Ana", false)
	if res := person.get(munecoSettingsPath); res.Code != http.StatusForbidden {
		t.Fatal("una persona abrió la configuración")
	}
	for _, form := range []url.Values{{"threshold": valid}, {"action": {"defaults"}}} {
		mustContain(t, person.follow(person.post(munecoSettingsPath, form)).Body, munecoSettingsForbidden)
	}
	mustContain(t, admin.follow(admin.post(munecoSettingsPath, url.Values{"threshold": valid, "csrf": {"incorrecto"}})).Body, "La sesión del formulario venció")
	var n int
	if err := a.S.DB.Get(&n, "SELECT COUNT(*) FROM app_settings WHERE key=?", munecoThresholdsKey); err != nil || n != 0 {
		t.Fatal("una solicitud inválida cambió los rangos")
	}
	if strings.Contains(person.get("/").Body, `href="/ajustes/personajes"`) {
		t.Fatal("la configuración aparece en el menú de una persona")
	}
}
