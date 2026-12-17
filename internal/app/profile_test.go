package app

import (
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"
)

func profileForm(name, nickname, alias string) url.Values {
	return url.Values{"name": {name}, "nickname": {nickname}, "payment_alias": {alias}}
}

func TestOptionalAliasAndProfileWithoutPassword(t *testing.T) {
	a := newTestApp(t)
	c := a.login("Ana", false)
	c.get("/cuenta/contrasena")
	form := url.Values{"name": {"Ana2"}, "nickname": {"Anita"}}
	mustContain(t, c.follow(c.post("/cuenta/perfil", form)).Body, "Datos de cuenta guardados.")
	if c.get("/").Code != http.StatusOK {
		t.Fatal("un alias vacío bloquea el acceso")
	}
	other := a.newClient()
	if res := other.post("/ingresar", url.Values{"name": {"Ana2"}, "password": {"claveSegura1"}}); res.Location != "/" {
		t.Fatal("un alias vacío obliga a completar el perfil al ingresar")
	}
	form.Set("payment_alias", "ana@example.com")
	c.get("/cuenta/contrasena")
	c.post("/cuenta/perfil", form)
	form.Set("payment_alias", "")
	c.post("/cuenta/perfil", form)
	var alias string
	if err := a.S.DB.Get(&alias, "SELECT payment_alias FROM users WHERE name='Ana2'"); err != nil || alias != "" {
		t.Fatal("no se pudo borrar el alias", err)
	}
	admin := a.login("Admin", true)
	admin.get("/usuarios")
	mustContain(t, admin.follow(admin.post("/usuarios", url.Values{"name": {"Nueva"}, "nickname": {"Apodo"}})).Body, "Cambios guardados.")
}

func TestExistingAccountCompletesProfile(t *testing.T) {
	a := newTestApp(t)
	id := a.createUser("LoginAna", false)
	collector := a.createUser("Organizador", true)
	a.S.DB.MustExec("UPDATE users SET nickname='',payment_alias='' WHERE id=?", id)
	round := a.opsRound(collector, "open")
	a.S.DB.MustExec("UPDATE rounds SET created_at=? WHERE id=?", time.Now().In(Asuncion).Format("2006-01-02 15:04:05"), round)
	a.opsOrder(round, id, "", "active", 0, opsItem{1, "Chipa", 3000, 3})
	var beforeHash, token string
	a.S.DB.QueryRow("SELECT password_hash,auth_token FROM users WHERE id=?", id).Scan(&beforeHash, &token)
	c := a.newClient()
	res := c.post("/ingresar", url.Values{"name": {"LoginAna"}, "password": {"claveSegura1"}})
	if res.Location != "/cuenta/contrasena" {
		t.Fatalf("no se pidió completar los datos: %+v", res)
	}
	page := c.follow(res)
	mustContain(t, page.Body, "Completá tus datos", "Apodo", "Alias para recibir pagos")
	if strings.Contains(page.Body, "Mi personaje") {
		t.Fatal("se permite personalizar antes de completar el perfil")
	}
	if c.get("/").Location != "/cuenta/contrasena" {
		t.Fatal("se omitió el perfil obligatorio")
	}
	if asset := c.get("/static/character-editor.js"); asset.Code != http.StatusOK || strings.Contains(asset.Header.Get("Content-Type"), "text/html") {
		t.Fatal("el perfil bloquea los recursos del formulario")
	}
	page = c.follow(c.post("/recepciones", url.Values{"venue_id": {"1"}}))
	mustContain(t, page.Body, "Completá tu apodo")
	c.get("/cuenta/contrasena")
	form := profileForm("LoginAna2", "Ana de la Chipa", "ana.pagos+py@example.com")
	form.Set("user_id", itoa(collector))
	page = c.follow(c.post("/cuenta/perfil", form))
	mustContain(t, page.Body, "Datos de cuenta guardados.", "Ana de la Chipa", "ana.pagos&#43;py@example.com")
	var name, nickname, alias, hash, afterToken string
	if err := a.S.DB.QueryRow("SELECT name,nickname,payment_alias,password_hash,auth_token FROM users WHERE id=?", id).Scan(&name, &nickname, &alias, &hash, &afterToken); err != nil || name != "LoginAna2" || nickname != "Ana de la Chipa" || alias != "ana.pagos+py@example.com" || hash != beforeHash || afterToken != token {
		t.Fatalf("se alteró la identidad o el acceso: %s %s %v", name, nickname, err)
	}
	var otherNick string
	a.S.DB.Get(&otherNick, "SELECT nickname FROM users WHERE id=?", collector)
	if otherNick != "Organizador" {
		t.Fatal("se editó otra persona")
	}
	if c.get("/").Code != http.StatusOK {
		t.Fatal("el perfil completo no habilitó el sistema")
	}
	page = c.get("/recepciones/" + itoa(round))
	mustContain(t, page.Body, "Ana de la Chipa")
	if strings.Contains(page.Body, "LoginAna2") {
		t.Fatal("los pedidos muestran el usuario de acceso")
	}
	var data munecosData
	if err := json.Unmarshal([]byte(c.get(munecosPath).Body), &data); err != nil {
		t.Fatal(err)
	}
	for _, p := range data.People {
		if p.ID == id && (p.Name != "Ana de la Chipa" || p.Items != 3) {
			t.Fatalf("personaje o pedidos cambiados: %+v", p)
		}
	}
	if strings.Contains(c.get(munecosPath).Body, "LoginAna2") {
		t.Fatal("el API de personajes expone el nombre de inicio de sesión")
	}
	if a.newClient().post("/ingresar", url.Values{"name": {"LoginAna2"}, "password": {"claveSegura1"}}).Location != "/" {
		t.Fatal("no se puede entrar con el usuario actualizado")
	}
	for _, invalid := range []string{"LoginAna", "Ana de la Chipa", "ana.pagos+py@example.com"} {
		if a.newClient().post("/ingresar", url.Values{"name": {invalid}, "password": {"claveSegura1"}}).Location == "/" {
			t.Fatal("se inició sesión sin el usuario correcto")
		}
	}
}

func TestProfileValidationAndPermissions(t *testing.T) {
	a := newTestApp(t)
	c := a.login("Ana", false)
	a.createUser("Beto", false)
	for _, bad := range []struct{ field, value, message string }{
		{"name", "Ana Pérez", "sin espacios"}, {"name", "Beto", "Ese nombre ya está en el equipo"},
		{"nickname", " ", "Apodo"}, {"nickname", "Ana\nPérez", "caracteres no válidos"}, {"nickname", strings.Repeat("ñ", 81), "80 caracteres"},
		{"payment_alias", strings.Repeat("a", 121), "120 caracteres"}, {"payment_alias", "pay\x00@example.com", "caracteres no válidos"},
		{"csrf", "inválido", "La sesión del formulario venció"},
	} {
		c.get("/cuenta/contrasena")
		form := profileForm("Ana", "Apodo nuevo", "0981123456")
		form.Set(bad.field, bad.value)
		page := c.follow(c.post("/cuenta/perfil", form))
		mustContain(t, page.Body, bad.message)
	}
	var nick string
	a.S.DB.Get(&nick, "SELECT nickname FROM users WHERE name='Ana'")
	if nick != "Ana" {
		t.Fatal("un formulario inválido alteró los datos")
	}
	for _, alias := range []string{"", "1234567", "0981123456", "CI-1234567", "correo+pagos@example.com"} {
		c.get("/cuenta/contrasena")
		mustContain(t, c.follow(c.post("/cuenta/perfil", profileForm("Ana", "Ana Pérez 💜", alias))).Body, "Datos de cuenta guardados.")
	}
	if a.newClient().post("/cuenta/perfil", profileForm("x", "x", "x")).Location != "/ingresar" {
		t.Fatal("se cambió un perfil sin sesión")
	}
	if res := c.get("/usuarios"); res.Code != http.StatusForbidden {
		t.Fatal("se alteraron los permisos al cambiar el perfil")
	}
}

func TestCreateAndAdministerProfile(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	admin.get("/usuarios")
	page := admin.follow(admin.post("/usuarios", url.Values{"name": {"LoginNuevo"}, "nickname": {"Pepe de pedidos"}, "payment_alias": {"pepe@example.com"}}))
	mustContain(t, page.Body, "Cambios guardados.", "Pepe de pedidos", "LoginNuevo")
	id := a.opsUserID("LoginNuevo")
	c := a.newClient()
	res := c.post("/ingresar", url.Values{"name": {"LoginNuevo"}, "password": {"LoginNuevo123"}})
	if res.Location != "/cuenta/contrasena" {
		t.Fatal("contraseña inicial incorrecta")
	}
	c.follow(res)
	page = c.follow(c.post("/cuenta/contrasena", url.Values{"current_password": {"LoginNuevo123"}, "new_password": {"1234"}, "password_confirmation": {"1234"}}))
	mustContain(t, page.Body, "Hola, Pepe de pedidos")
	if c.post("/usuarios/"+itoa(id)+"/perfil", url.Values{"nickname": {"Cambio"}, "payment_alias": {"1234"}}).Code == http.StatusOK {
		t.Fatal("se aceptó un cambio administrativo sin permiso")
	}
	admin.get("/usuarios")
	admin.post("/usuarios/"+itoa(id)+"/perfil", url.Values{"nickname": {"Pepito"}, "payment_alias": {"CI1234"}})
	mustContain(t, c.get("/").Body, "Hola, Pepito")
	for _, field := range []string{"nickname"} {
		form := url.Values{"name": {"Otro"}, "nickname": {"Otro"}, "payment_alias": {"98765"}}
		form.Del(field)
		page = admin.follow(admin.post("/usuarios", form))
		mustContain(t, page.Body, "Completá")
		var count int
		a.S.DB.Get(&count, "SELECT COUNT(*) FROM users WHERE name='Otro'")
		if count != 0 {
			t.Fatal("alta sin datos obligatorios")
		}
	}
}

func TestCollectorPaymentAliasAndNickname(t *testing.T) {
	a := newTestApp(t)
	collector := a.login("LoginCollector", true)
	id := a.opsUserID("LoginCollector")
	a.S.DB.MustExec("UPDATE users SET nickname='El Organizador',payment_alias='recibir+pagos@example.com' WHERE id=?", id)
	person := a.login("LoginPersona", false)
	pid := a.opsUserID("LoginPersona")
	a.S.DB.MustExec("UPDATE users SET nickname='La Persona' WHERE id=?", pid)
	round := a.opsRound(id, "open")
	a.opsOrder(round, pid, "", "active", 0, opsItem{1, "Chipa", 3000, 1})
	for _, path := range []string{"/", "/recepciones/" + itoa(round), "/recepciones/" + itoa(round) + "/personas/" + itoa(pid)} {
		page := person.get(path)
		mustContain(t, page.Body, "El Organizador", "Alias para pagar:", "recibir&#43;pagos@example.com")
		if strings.Contains(page.Body, "LoginCollector") {
			t.Fatal("se muestra el usuario en lugar del apodo del organizador")
		}
	}
	mustContain(t, collector.get("/cobranzas?round="+itoa(round)).Body, "La Persona")
	if info, ok := a.S.roundNoticeInfo(round); !ok || info.Collector != "El Organizador" {
		t.Fatal("los avisos no usan el apodo")
	}
}

func TestMigrateProfilesAndLegacyLogin(t *testing.T) {
	src := newTestApp(t)
	admin := src.login("Admin", true)
	src.createUser("Ana López", false)
	data := withCopy(t, exportBytes(t, admin), "ALTER TABLE users DROP COLUMN nickname", "ALTER TABLE users DROP COLUMN payment_alias", "ALTER TABLE character_items DROP COLUMN obtainable", "ALTER TABLE user_appearance DROP COLUMN skin_color", "ALTER TABLE user_appearance DROP COLUMN eye_style", "DELETE FROM character_items WHERE builtin_key<>''", "DROP INDEX character_builtin", "ALTER TABLE character_items DROP COLUMN builtin_key", "ALTER TABLE user_appearance DROP COLUMN eye_item_id", "DROP TABLE eye_styles", "ALTER TABLE user_appearance DROP COLUMN skin_item_id", "DELETE FROM character_items WHERE kind='skin'", "DROP TABLE eye_grants", "PRAGMA user_version=9")
	dst := newTestApp(t)
	other := dst.login("Otro", true)
	if res := importFile(other, "claveSegura1", data); res.Location != "/ingresar" {
		t.Fatalf("no se migró la copia: %+v", res)
	}
	c := dst.newClient()
	res := c.post("/ingresar", url.Values{"name": {"Ana López"}, "password": {"claveSegura1"}})
	if res.Location != "/cuenta/contrasena" {
		t.Fatal("no se solicitó completar el perfil migrado")
	}
	c.follow(res)
	mustContain(t, c.follow(c.post("/cuenta/perfil", profileForm("Ana López", "Anita", "ana@example.com"))).Body, "Datos de cuenta guardados.")
	if c.get("/").Code != http.StatusOK {
		t.Fatal("la migración invalidó el acceso antiguo")
	}
}

func TestAdminSetsCharacterHeight(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	ana := a.createUser("Ana", false)
	path := "/usuarios/" + itoa(ana) + "/altura"
	admin.get("/usuarios")
	mustContain(t, admin.get("/usuarios").Body, `action="`+path+`"`, `name="height"`, "Guardar altura")
	mustContain(t, admin.follow(admin.post(path, url.Values{"height": {"120"}})).Body, "Cambios guardados.")
	var got munecosData
	if err := json.Unmarshal([]byte(admin.get(munecosPath).Body), &got); err != nil {
		t.Fatal(err)
	}
	for _, p := range got.People {
		if want := map[bool]int{true: 120, false: 100}[p.ID == ana]; p.Height != want {
			t.Errorf("%s: altura %d, se esperaba %d", p.Name, p.Height, want)
		}
	}
	for _, bad := range []string{"79", "131", "alto", ""} {
		admin.get("/usuarios")
		mustContain(t, admin.follow(admin.post(path, url.Values{"height": {bad}})).Body, "La altura tiene que estar entre 80 % y 130 %.")
	}
	var height int
	if err := a.S.DB.Get(&height, "SELECT height FROM character_heights WHERE user_id=?", ana); err != nil || height != 120 {
		t.Fatalf("altura guardada %d, %v", height, err)
	}
	member := a.login("Beto", false)
	member.get("/")
	if res := member.post(path, url.Values{"height": {"90"}}); res.Code == http.StatusOK && strings.Contains(res.Body, "Cambios guardados.") {
		t.Fatal("un miembro pudo cambiar la altura")
	}
	if err := a.S.DB.Get(&height, "SELECT height FROM character_heights WHERE user_id=?", ana); err != nil || height != 120 {
		t.Fatalf("un miembro cambió la altura a %d", height)
	}
}
