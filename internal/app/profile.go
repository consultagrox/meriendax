package app

import (
	"net/http"
	"strings"

	"github.com/jmoiron/sqlx"
	"golang.org/x/crypto/bcrypt"
	"meriendax/internal/db"
)

func (u User) DisplayName() string {
	if strings.TrimSpace(u.Nickname) != "" {
		return u.Nickname
	}
	return u.Name
}
func (u User) ProfileIncomplete() bool {
	return strings.TrimSpace(u.Nickname) == "" || strings.TrimSpace(u.PaymentAlias) == ""
}
func (u User) Ready() bool          { return !u.MustChange && !u.ProfileIncomplete() }
func (u User) ValidLoginName() bool { return ValidUsername(u.Name) }

func profileFields(r *http.Request) (string, string, error) {
	nickname, err := FormText(r, "nickname", 80, true)
	if err != nil {
		return "", "", err
	}
	alias, err := FormText(r, "payment_alias", 120, true)
	return nickname, alias, err
}

func (s *Server) saveProfile(w http.ResponseWriter, r *http.Request) error {
	u := CurrentUser(r)
	if len(r.PostForm["name"]) != 1 {
		return Fail(hiddenFieldError)
	}
	name := r.PostForm.Get("name")
	// Las cuentas antiguas conservan su identificador de acceso hasta que decidan cambiarlo.
	if name != u.Name {
		var err error
		name, err = FormUsername(r)
		if err != nil {
			return err
		}
	}
	nickname, alias, err := profileFields(r)
	if err != nil {
		return err
	}
	current := r.PostForm.Get("current_password")
	err = db.WithTx(r.Context(), s.DB, func(tx *sqlx.Tx) error {
		var hash string
		if err := tx.GetContext(r.Context(), &hash, "SELECT password_hash FROM users WHERE id=?", u.ID); err != nil {
			return err
		}
		if len(current) > 72 || bcrypt.CompareHashAndPassword([]byte(hash), []byte(current)) != nil {
			return Fail("La contraseña actual no es correcta.")
		}
		var exists bool
		if err := tx.GetContext(r.Context(), &exists, "SELECT EXISTS(SELECT 1 FROM users WHERE name=? AND id<>?)", name, u.ID); err != nil {
			return err
		}
		if exists {
			return Fail("Ese nombre ya está en el equipo.")
		}
		_, err := tx.ExecContext(r.Context(), "UPDATE users SET name=?,nickname=?,payment_alias=? WHERE id=?", name, nickname, alias, u.ID)
		return err
	})
	if err != nil {
		return err
	}
	return s.done(w, r, "Datos de cuenta guardados.", "/cuenta/contrasena")
}

func (s *Server) adminProfile(w http.ResponseWriter, r *http.Request) error {
	id, err := PathID(r, "id")
	if err != nil {
		return err
	}
	nickname, alias, err := profileFields(r)
	if err != nil {
		return err
	}
	result, err := s.DB.ExecContext(r.Context(), "UPDATE users SET nickname=?,payment_alias=? WHERE id=?", nickname, alias, id)
	if err != nil {
		return err
	}
	count, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if count == 0 {
		return Fail("El usuario no existe.")
	}
	return s.saved(w, r, "/usuarios")
}
