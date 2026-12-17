package app

import (
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"github.com/jmoiron/sqlx"
	"meriendax/internal/db"
)

func (u User) DisplayName() string {
	if strings.TrimSpace(u.Nickname) != "" {
		return u.Nickname
	}
	return u.Name
}
func (u User) ProfileIncomplete() bool {
	return strings.TrimSpace(u.Nickname) == ""
}
func (u User) Ready() bool          { return !u.MustChange && !u.ProfileIncomplete() }
func (u User) ValidLoginName() bool { return ValidUsername(u.Name) }

func profileFields(r *http.Request) (string, string, error) {
	nickname, err := FormText(r, "nickname", 80, true)
	if err != nil {
		return "", "", err
	}
	alias, err := FormText(r, "payment_alias", 120, false)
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
	err = db.WithTx(r.Context(), s.DB, func(tx *sqlx.Tx) error {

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

// Alturas posibles del muñeco, en porcentaje de la normal.
const (
	characterHeightMin = 80
	characterHeightMax = 130
)

// characterHeight guarda la altura del muñeco de una persona.
func (s *Server) characterHeight(w http.ResponseWriter, r *http.Request) error {
	id, err := PathID(r, "id")
	if err != nil {
		return err
	}
	height, err := strconv.Atoi(strings.TrimSpace(r.FormValue("height")))
	if err != nil || height < characterHeightMin || height > characterHeightMax {
		return Fail(fmt.Sprintf("La altura tiene que estar entre %d %% y %d %%.", characterHeightMin, characterHeightMax))
	}
	var exists bool
	if err := s.DB.GetContext(r.Context(), &exists, "SELECT EXISTS(SELECT 1 FROM users WHERE id=?)", id); err != nil {
		return err
	}
	if !exists {
		return Fail("El usuario no existe.")
	}
	if _, err := s.DB.ExecContext(r.Context(), "INSERT INTO character_heights(user_id,height) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET height=excluded.height", id, height); err != nil {
		return err
	}
	return s.saved(w, r, "/usuarios")
}
