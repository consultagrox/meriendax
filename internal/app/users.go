package app

import (
	"context"
	"net/http"
	"strconv"

	"github.com/jmoiron/sqlx"

	"meriendax/internal/db"
)

const usersForbidden = "Solo los administradores pueden mantener usuarios."

func (s *Server) routesUsers(mux *http.ServeMux) {
	mux.HandleFunc("GET /usuarios", s.RequireAdmin(usersForbidden, s.usersPage))
	mux.HandleFunc("POST /usuarios", s.RequireAdmin(usersForbidden, s.addPerson))
	mux.HandleFunc("POST /usuarios/{id}/rol", s.RequireAdmin(usersForbidden, s.userAction("role")))
	mux.HandleFunc("POST /usuarios/{id}/organiza", s.RequireAdmin(usersForbidden, s.userAction("organize")))
	mux.HandleFunc("POST /usuarios/{id}/contrasena", s.RequireAdmin(usersForbidden, s.userAction("password")))
	mux.HandleFunc("POST /usuarios/{id}/restablecer", s.RequireAdmin(usersForbidden, s.userAction("reset")))
	mux.HandleFunc("POST /usuarios/{id}/perfil", s.RequireAdmin(usersForbidden, s.adminProfile))
	mux.HandleFunc("POST /usuarios/{id}/altura", s.RequireAdmin(usersForbidden, s.characterHeight))
	mux.HandleFunc("POST /usuarios/{id}/nombre", s.RequireAdmin(usersForbidden, s.userAction("name")))
	mux.HandleFunc("POST /usuarios/{id}/eliminar", s.RequireAdmin(usersForbidden, s.userAction("delete")))
}

type memberRow struct {
	Nickname     string `db:"nickname"`
	PaymentAlias string `db:"payment_alias"`
	ID           int64  `db:"id"`
	Name         string `db:"name"`
	IsAdmin      bool   `db:"is_admin"`
	CanOrganize  bool   `db:"can_organize"`
	CreatedAt    string `db:"created_at"`
	OrderCount   int64  `db:"order_count"`
	MustChange   bool   `db:"must_change_password"`
	Height       int    `db:"character_height"`
	Self         bool   `db:"-"`
}

func (s *Server) usersPage(w http.ResponseWriter, r *http.Request) error {
	data := struct {
		Search  Search
		Members []memberRow
		Pager   Pager
		Admins  []memberRow
		People  []memberRow
	}{Search: NewSearch(r, "Buscar por nombre")}
	q := `SELECT u.id,u.name,u.nickname,u.payment_alias,u.is_admin,u.can_organize,u.created_at,u.must_change_password,COALESCE((SELECT height FROM character_heights WHERE user_id=u.id),100) character_height,
		(SELECT COUNT(*) FROM orders o WHERE o.user_id=u.id) order_count FROM users u`
	var args []any
	if data.Search.Q != "" {
		q += " WHERE (search_contains(u.name,?)=1 OR search_contains(u.nickname,?)=1)"
		args = append(args, data.Search.Q, data.Search.Q)
	}
	var err error
	if data.Pager, err = s.Paginate(r, &data.Members, q+" ORDER BY u.is_admin DESC,sort_key(u.name),u.id", args, 60, "p"); err != nil {
		return err
	}
	me := CurrentUser(r)
	for i := range data.Members {
		m := &data.Members[i]
		m.Self = m.ID == me.ID
		switch {
		case m.IsAdmin:
			data.Admins = append(data.Admins, *m)
		default:
			data.People = append(data.People, *m)
		}
	}
	return s.Render(w, r, "users", "Equipo", "users", data)
}

func (s *Server) userAction(action string) HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) error {
		me := CurrentUser(r)
		targetID, err := PathID(r, "id")
		if err != nil {
			return Fail("El usuario no existe.")
		}
		back := sameOriginReferer(r)
		if back == "/" {
			back = "/usuarios"
		}
		err = db.WithTx(r.Context(), s.DB, func(tx *sqlx.Tx) error {
			var target struct {
				ID      int64  `db:"id"`
				Name    string `db:"name"`
				IsAdmin bool   `db:"is_admin"`
			}
			if err := tx.GetContext(r.Context(), &target, "SELECT id,name,is_admin FROM users WHERE id=?", targetID); err != nil {
				if db.IsNoRows(err) {
					return Fail("El usuario no existe.")
				}
				return err
			}
			admins := func() (int, error) {
				var n int
				return n, tx.GetContext(r.Context(), &n, "SELECT COUNT(*) FROM users WHERE is_admin=1")
			}
			switch action {
			case "name":
				name, err := FormUsername(r)
				if err != nil {
					return err
				}
				var exists int
				if tx.GetContext(r.Context(), &exists, "SELECT 1 FROM users WHERE name=? AND id<>?", name, targetID) == nil {
					return Fail("Ese nombre ya está en el equipo.")
				}
				if _, err = tx.ExecContext(r.Context(), "UPDATE users SET name=? WHERE id=?", name, targetID); err != nil {
					return err
				}
				// Si todavía tiene la contraseña inicial, pasa a ser la del nombre nuevo.
				var pending bool
				if err := tx.GetContext(r.Context(), &pending, "SELECT must_change_password FROM users WHERE id=?", targetID); err != nil {
					return err
				}
				if pending && targetID != me.ID {
					return setDefaultPassword(r.Context(), tx, targetID, name)
				}
				return nil
			case "role":
				admin, err := FormInt(r, "is_admin", 0, 1)
				if err != nil {
					return err
				}
				if admin == 0 && target.IsAdmin {
					if n, err := admins(); err != nil || n <= 1 {
						if err != nil {
							return err
						}
						return Fail("Debe quedar al menos un administrador.")
					}
				}
				_, err = tx.ExecContext(r.Context(), "UPDATE users SET is_admin=? WHERE id=?", admin, targetID)
				return err
			case "organize":
				on, err := FormInt(r, "can_organize", 0, 1)
				if err != nil {
					return err
				}
				_, err = tx.ExecContext(r.Context(), "UPDATE users SET can_organize=? WHERE id=?", on, targetID)
				return err
			case "password":
				password := r.PostForm.Get("new_password")
				if msg := PasswordProblem(password); msg != "" {
					return Fail(msg)
				}
				if password != r.PostForm.Get("password_confirmation") {
					return Fail("La confirmación de contraseña no coincide.")
				}
				hash, err := HashPassword(password)
				if err != nil {
					return err
				}
				token := randomHex(32)
				if _, err := tx.ExecContext(r.Context(), "UPDATE users SET password_hash=?,auth_token=?,must_change_password=0 WHERE id=?", hash, token, targetID); err != nil {
					return err
				}
				if targetID == me.ID {
					sess := sessionFrom(r)
					sess.AuthToken = token
					sess.Changed()
					return nil
				}
				// Reiniciar la contraseña de otra cuenta también quita sus huellas (dispositivo perdido).
				_, err = tx.ExecContext(r.Context(), "DELETE FROM passkeys WHERE user_id=?", targetID)
				return err
			case "reset":
				if targetID == me.ID {
					return Fail("Para cambiar tu contraseña usá Cambiar contraseña.")
				}
				if !defaultPasswordFits(target.Name) {
					return Fail("El nombre es demasiado largo para la contraseña inicial. Asigná una contraseña.")
				}
				if _, err := tx.ExecContext(r.Context(), "DELETE FROM passkeys WHERE user_id=?", targetID); err != nil {
					return err
				}
				return setDefaultPassword(r.Context(), tx, targetID, target.Name)
			default: // delete
				if targetID == me.ID {
					return Fail("No podés eliminar tu propia cuenta.")
				}
				if target.IsAdmin {
					if n, err := admins(); err != nil || n <= 1 {
						if err != nil {
							return err
						}
						return Fail("Debe quedar al menos un administrador.")
					}
				}
				return deleteUser(r.Context(), tx, targetID, me.ID)
			}
		})
		if err != nil {
			return err
		}
		// Si la cuenta actual dejó de ser administradora, vuelve al inicio.
		var stillAdmin bool
		s.DB.GetContext(r.Context(), &stillAdmin, "SELECT is_admin FROM users WHERE id=?", me.ID)
		if !stillAdmin {
			back = "/"
		}
		return s.saved(w, r, back)
	}
}

// deleteUser borra la cuenta con sus pedidos (también los de invitado ya asignados),
// huellas, avisos y apariencia. Las rondas que organizó, las recepciones y las
// revisiones de invitados que hizo pasan a quien elimina, para no tocar los pedidos de otros.
func deleteUser(ctx context.Context, tx *sqlx.Tx, id, by int64) error {
	for _, q := range []string{
		"UPDATE rounds SET collector_id=? WHERE collector_id=?",
		"UPDATE delivery_received SET received_by=? WHERE received_by=?",
		"UPDATE guest_link_reviews SET reviewed_by=? WHERE reviewed_by=?",
		"UPDATE orders SET guest_reviewed_by=? WHERE guest_reviewed_by=?",
		"UPDATE orders SET cancelled_by=? WHERE cancelled_by=?",
	} {
		if _, err := tx.ExecContext(ctx, q, by, id); err != nil {
			return err
		}
	}
	for _, q := range []string{
		"DELETE FROM orders WHERE user_id=?",
		"DELETE FROM users WHERE id=?",
	} {
		if _, err := tx.ExecContext(ctx, q, id); err != nil {
			return err
		}
	}
	return nil
}

func (s *Server) routesSystem(mux *http.ServeMux) {
	mux.HandleFunc("GET /sistema", s.RequireAdmin("Solo los administradores pueden ver el estado del sistema.", func(w http.ResponseWriter, r *http.Request) error {
		var users, rounds, orders int64
		s.DB.GetContext(r.Context(), &users, "SELECT COUNT(*) FROM users")
		s.DB.GetContext(r.Context(), &rounds, "SELECT COUNT(*) FROM rounds")
		s.DB.GetContext(r.Context(), &orders, "SELECT COUNT(*) FROM orders")
		var schema int
		s.DB.GetContext(r.Context(), &schema, "PRAGMA user_version")
		return s.Render(w, r, "system", "Sistema", "system", map[string]string{
			"Version": s.Config.Version,
			"Schema":  strconv.Itoa(schema),
			"Users":   strconv.FormatInt(users, 10),
			"Rounds":  strconv.FormatInt(rounds, 10),
			"Orders":  strconv.FormatInt(orders, 10),
		})
	}))
}

// addPerson agrega una persona del equipo, sin contraseña.
func (s *Server) addPerson(w http.ResponseWriter, r *http.Request) error {
	name, err := FormUsername(r)
	if err != nil {
		return err
	}
	nickname, alias, err := profileFields(r)
	if err != nil {
		return err
	}
	err = db.WithTx(r.Context(), s.DB, func(tx *sqlx.Tx) error {
		var exists int
		if tx.GetContext(r.Context(), &exists, "SELECT 1 FROM users WHERE name=?", name) == nil {
			return Fail("Ese nombre ya está en el equipo.")
		}
		res, err := tx.ExecContext(r.Context(), "INSERT INTO users(name,nickname,payment_alias,password_hash,is_admin,approval_status) VALUES(?,?,?,?,0,'approved')", name, nickname, alias, noPassword)
		if err != nil {
			return err
		}
		id, err := res.LastInsertId()
		if err != nil {
			return err
		}
		return setDefaultPassword(r.Context(), tx, id, name)
	})
	if err != nil {
		return err
	}
	return s.saved(w, r, "/usuarios")
}
