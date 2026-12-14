package app

import (
	"context"
	"net/http"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/jmoiron/sqlx"
	"golang.org/x/crypto/bcrypt"

	"meriendax/internal/db"
)

// Todas las cuentas ingresan con nombre y contraseña. Una persona nueva recibe la contraseña
// inicial (su nombre seguido de 123) y la cambia en su primer ingreso.

// NoPassword marca una cuenta sin contraseña (versiones anteriores): ningún hash bcrypt coincide
// con este valor. Al arrancar, esas cuentas reciben la contraseña inicial.
const NoPassword = "!"

const noPassword = NoPassword

// DefaultPassword es la contraseña inicial de una persona: su nombre seguido de 123.
func DefaultPassword(name string) string { return name + "123" }

// defaultPasswordFits indica si la contraseña inicial entra en el límite de bcrypt (72 bytes).
func defaultPasswordFits(name string) bool { return len(DefaultPassword(name)) <= 72 }

// setDefaultPassword asigna la contraseña inicial y pide cambiarla en el próximo ingreso.
// Renueva el token de la cuenta: se cierran sus sesiones abiertas.
func setDefaultPassword(ctx context.Context, tx sqlx.ExecerContext, id int64, name string) error {
	hash, err := HashPassword(DefaultPassword(name))
	if err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, "UPDATE users SET password_hash=?,must_change_password=1,auth_token=? WHERE id=?", hash, randomHex(32), id)
	return err
}

// AssignDefaultPasswords da la contraseña inicial a las cuentas que todavía no tienen contraseña.
// Devuelve cuántas cuentas actualizó.
func AssignDefaultPasswords(ctx context.Context, database *sqlx.DB) (int, error) {
	var users []struct {
		ID   int64  `db:"id"`
		Name string `db:"name"`
	}
	if err := database.SelectContext(ctx, &users, "SELECT id,name FROM users WHERE password_hash=?", noPassword); err != nil {
		return 0, err
	}
	done := 0
	for _, u := range users {
		if !defaultPasswordFits(u.Name) {
			continue
		}
		if err := setDefaultPassword(ctx, database, u.ID, u.Name); err != nil {
			return done, err
		}
		done++
	}
	return done, nil
}

// ValidUsername admite letras y dígitos, sin espacios ni símbolos.
func ValidUsername(name string) bool {
	return name != "" && len(name) <= 80 && utf8.ValidString(name) && defaultPasswordFits(name) &&
		!strings.ContainsFunc(name, func(c rune) bool { return !unicode.IsLetter(c) && !unicode.IsDigit(c) })
}

// FormUsername valida el valor original para no aceptar espacios recortados por FormText.
func FormUsername(r *http.Request) (string, error) {
	name, err := FormText(r, "name", 80, true)
	if err != nil {
		return "", err
	}
	if !defaultPasswordFits(name) {
		return "", Fail("El nombre de usuario es demasiado largo.")
	}
	if !ValidUsername(r.PostForm.Get("name")) {
		return "", Fail("El nombre de usuario solo admite letras y números, sin espacios.")
	}
	return name, nil
}

// ---------- Cuenta: nombre, contraseña y huellas ----------

func (s *Server) routesAccount(mux *http.ServeMux) {
	mux.HandleFunc("GET /cuenta/contrasena", s.RequireUser(s.passwordPage))
	mux.HandleFunc("POST /cuenta/contrasena", s.RequireUser(s.changePassword))
	mux.HandleFunc("POST /cuenta/perfil", s.RequireUser(s.saveProfile))
	mux.HandleFunc("POST /cuenta/nombre", s.RequireUser(s.changeUsername))
	mux.HandleFunc("POST /cuenta/personaje", s.RequireUser(s.saveAppearance))
}

func (s *Server) passwordPage(w http.ResponseWriter, r *http.Request) error {
	u := CurrentUser(r)
	passkeys, err := s.loadPasskeys(r, u.ID)
	if err != nil {
		return err
	}
	people, err := s.monthItems(r, time.Now(), u.ID)
	if err != nil {
		return err
	}
	if len(people) != 1 {
		return notFound("No se encontró tu personaje.")
	}
	thresholds, err := s.munecoThresholds(r.Context())
	if err != nil {
		return err
	}
	catalog, err := s.characterCatalog(r, u.ID)
	if err != nil {
		return err
	}
	title := "Mi cuenta"
	if u.MustChange {
		title = "Cambiar contraseña"
	}
	return s.Render(w, r, "password", title, "password", map[string]any{"Passkeys": passkeys, "Muneco": people[0], "MunecoThresholds": thresholds, "CharacterItems": catalog})
}

func (s *Server) changeUsername(w http.ResponseWriter, r *http.Request) error {
	name, err := FormUsername(r)
	if err != nil {
		return err
	}
	u := CurrentUser(r)
	current := r.PostForm.Get("current_password")
	err = db.WithTx(r.Context(), s.DB, func(tx *sqlx.Tx) error {
		var hash string
		if err := tx.GetContext(r.Context(), &hash, "SELECT password_hash FROM users WHERE id=?", u.ID); err != nil {
			return err
		}
		if len(current) > 72 || bcrypt.CompareHashAndPassword([]byte(hash), []byte(current)) != nil {
			return Fail("La contraseña actual no es correcta.")
		}
		var exists int
		err := tx.GetContext(r.Context(), &exists, "SELECT 1 FROM users WHERE name=? AND id<>?", name, u.ID)
		if err == nil {
			return Fail("Ese nombre ya está en el equipo.")
		}
		if !db.IsNoRows(err) {
			return err
		}
		_, err = tx.ExecContext(r.Context(), "UPDATE users SET name=? WHERE id=?", name, u.ID)
		return err
	})
	if err != nil {
		return err
	}
	return s.done(w, r, "Nombre de usuario cambiado.", "/cuenta/contrasena")
}

func (s *Server) changePassword(w http.ResponseWriter, r *http.Request) error {
	u := CurrentUser(r)
	current := r.PostForm.Get("current_password")
	password := r.PostForm.Get("new_password")
	var token string
	err := db.WithTx(r.Context(), s.DB, func(tx *sqlx.Tx) error {
		var hash string
		if err := tx.GetContext(r.Context(), &hash, "SELECT password_hash FROM users WHERE id=?", u.ID); err != nil {
			return err
		}
		if len(current) > 72 || bcrypt.CompareHashAndPassword([]byte(hash), []byte(current)) != nil {
			return Fail("La contraseña actual no es correcta.")
		}
		if msg := PasswordProblem(password); msg != "" {
			return Fail(msg)
		}
		if password != r.PostForm.Get("password_confirmation") {
			return Fail("La confirmación de contraseña no coincide.")
		}
		if password == current || password == DefaultPassword(u.Name) {
			return Fail("Elegí una contraseña distinta de la actual y de la inicial.")
		}
		newHash, err := HashPassword(password)
		if err != nil {
			return err
		}
		token = randomHex(32)
		_, err = tx.ExecContext(r.Context(), "UPDATE users SET password_hash=?,must_change_password=0,auth_token=? WHERE id=?", newHash, token, u.ID)
		return err
	})
	if err != nil {
		return err
	}
	// Las demás sesiones de la cuenta se cierran; esta sigue abierta con el token nuevo.
	sess := sessionFrom(r)
	sess.AuthToken = token
	sess.Changed()
	return s.done(w, r, "Contraseña cambiada.", "/")
}

// mustChangeAllowed: rutas disponibles mientras la cuenta tiene que cambiar la contraseña inicial.
// En el primer ingreso también se puede agregar la huella.
func mustChangeAllowed(path string) bool {
	switch path {
	case "/cuenta/contrasena", "/salir", "/avisos", "/avisos/quitar", "/cuenta/huellas/opciones", "/cuenta/huellas":
		return true
	}
	return strings.HasPrefix(path, "/cuenta/huellas/") && strings.HasSuffix(path, "/quitar")
}
