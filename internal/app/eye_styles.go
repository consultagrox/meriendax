package app

import (
	"github.com/jmoiron/sqlx"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"
)

var eyeShapes = []string{"clasicos", "almendrados", "rimel", "ojeras", "dormidos"}

func (s *Server) grantEyeStyle(w http.ResponseWriter, r *http.Request) error {
	uid, e1 := strconv.ParseInt(r.PostForm.Get("user_id"), 10, 64)
	id, e2 := strconv.ParseInt(strings.TrimPrefix(r.PostForm.Get("item_id"), "eye:"), 10, 64)
	var valid bool
	if e1 == nil && e2 == nil {
		if err := s.DB.GetContext(r.Context(), &valid, `SELECT EXISTS(SELECT 1 FROM users u,eye_styles e WHERE u.id=? AND u.approval_status='approved' AND e.id=?)`, uid, id); err != nil {
			return err
		}
	}
	if !valid {
		return FailTo(configurationPath, "Elegí un usuario y un elemento válidos.")
	}
	var err error
	if r.PostForm.Get("action") == "revoke" {
		_, err = s.DB.ExecContext(r.Context(), "DELETE FROM eye_grants WHERE user_id=? AND item_id=?", uid, id)
	} else {
		_, err = s.DB.ExecContext(r.Context(), "INSERT INTO eye_grants(user_id,item_id) VALUES(?,?) ON CONFLICT DO NOTHING", uid, id)
	}
	if err != nil {
		return err
	}
	return s.done(w, r, "Asignación actualizada.", configurationPath)
}

type eyeStyle struct {
	RequiredOrders int64  `db:"required_orders" json:"required_orders"`
	Obtainable     bool   `db:"obtainable" json:"obtainable"`
	Available      bool   `db:"available" json:"available"`
	ID             int64  `db:"id" json:"id"`
	Name           string `db:"name" json:"name"`
	Shape          string `db:"shape" json:"shape"`
	Design         string `db:"design" json:"design"`
	BuiltinKey     string `db:"builtin_key" json:"builtin_key"`
}

func (s *Server) eyeStyles(r *http.Request) ([]eyeStyle, error) {
	items := []eyeStyle{}
	var uid int64
	if user := CurrentUser(r); user != nil {
		uid = user.ID
	}
	err := s.DB.SelectContext(r.Context(), &items, `SELECT e.*,((e.obtainable=1 AND e.required_orders<=`+orderCountSQL+`) OR EXISTS(SELECT 1 FROM eye_grants g WHERE g.user_id=? AND g.item_id=e.id)) available FROM eye_styles e ORDER BY e.required_orders,sort_key(e.name),e.id`, uid, uid)
	return items, err
}

func (a MunecoAppearance) EyeChoice() string {
	if a.EyeItemID != 0 {
		return "eye:" + strconv.FormatInt(a.EyeItemID, 10)
	}
	return "base"
}

func (s *Server) resolveEyeChoice(r *http.Request, value string) (string, int64, error) {
	if value == "base" {
		return "clasicos", 0, nil
	}
	items, err := s.eyeStyles(r)
	if err != nil {
		return "", 0, err
	}
	for _, item := range items {
		if value == "eye:"+strconv.FormatInt(item.ID, 10) || (item.BuiltinKey != "" && value == item.BuiltinKey) {
			if !item.Available {
				return "", 0, FailTo("/cuenta/contrasena", "Elegí un estilo de ojos desbloqueado.")
			}
			shape := item.Shape
			if shape == "custom" {
				shape = "clasicos"
			}
			return shape, item.ID, nil
		}
	}
	return "", 0, FailTo("/cuenta/contrasena", "Elegí un estilo de ojos válido.")
}

func (s *Server) applyEyeStyles(r *http.Request, people []MunecoPerson) error {
	if len(people) == 0 {
		return nil
	}
	ids := make([]int64, len(people))
	for i := range people {
		ids[i] = people[i].ID
	}
	var rows []struct {
		UserID int64 `db:"user_id"`
		eyeStyle
	}
	q, args, err := sqlx.In(`SELECT u.id user_id,e.*,((e.obtainable=1 AND e.required_orders<=(SELECT COUNT(*) FROM orders o JOIN rounds r ON r.id=o.round_id WHERE o.user_id=u.id AND o.status='active' AND r.status<>'cancelled')) OR EXISTS(SELECT 1 FROM eye_grants g WHERE g.user_id=u.id AND g.item_id=e.id)) available FROM users u CROSS JOIN eye_styles e WHERE u.id IN (?)`, ids)
	if err != nil {
		return err
	}
	if err = s.DB.SelectContext(r.Context(), &rows, q, args...); err != nil {
		return err
	}
	byUser := map[int64][]eyeStyle{}
	for _, row := range rows {
		byUser[row.UserID] = append(byUser[row.UserID], row.eyeStyle)
	}
	for i := range people {
		p := &people[i]
		selectedID, key := p.EyeItemID, p.EyeStyle
		p.EyeStyle, p.EyeDesign, p.EyeItemID = "clasicos", "", 0
		apply := func(item eyeStyle) { p.EyeStyle, p.EyeDesign, p.EyeItemID = item.Shape, item.Design, item.ID }
		for _, item := range byUser[p.ID] {
			if item.BuiltinKey == "clasicos" && item.Available {
				apply(item)
				break
			}
		}
		for _, item := range byUser[p.ID] {
			if item.Available && (selectedID == item.ID || (selectedID == 0 && key == item.BuiltinKey)) {
				apply(item)
				break
			}
		}
	}
	return nil
}

func (s *Server) saveEyeStyle(w http.ResponseWriter, r *http.Request) error {
	id, err := strconv.ParseInt(r.PostForm.Get("id"), 10, 64)
	if r.PostForm.Has("id") && (err != nil || id == 0) {
		return FailTo(configurationPath, "Elegí un estilo de ojos válido.")
	}
	var obtainable any = true
	var goal any = int64(0)
	if id != 0 {
		obtainable = nil
		goal = nil
	}
	if values, ok := r.PostForm["obtainable"]; ok {
		if len(values) != 1 || (values[0] != "0" && values[0] != "1") {
			return FailTo(configurationPath, "Elegí Sí o No en Obtenible.")
		}
		obtainable = values[0] == "1"
	}
	if values, ok := r.PostForm["required_orders"]; ok {
		if len(values) != 1 {
			return FailTo(configurationPath, "Indicá una meta entre 0 y 1.000.000 pedidos.")
		}
		n, err := strconv.ParseInt(values[0], 10, 64)
		if err != nil || !digitsOnly.MatchString(values[0]) || n < 0 || n > 1000000 {
			return FailTo(configurationPath, "Indicá una meta entre 0 y 1.000.000 pedidos.")
		}
		goal = n
	}
	name, shape := strings.TrimSpace(r.PostForm.Get("name")), r.PostForm.Get("shape")
	if name == "" || utf8.RuneCountInString(name) > 60 || (!slices.Contains(eyeShapes, shape) && shape != "custom") {
		return FailTo(configurationPath, "Completá el nombre y una forma válida para los ojos.")
	}
	design := ""
	if shape == "custom" {
		design, err = validateCharacterDesign(r.PostForm.Get("design"))
		if err != nil {
			return FailTo(configurationPath, err.Error())
		}
		var d characterDesign
		if strictJSON(design, &d) != nil || d.Anchor != "eyes" {
			return FailTo(configurationPath, "Ubicá el diseño en los ojos.")
		}
	}
	if id != 0 {
		res, err := s.DB.ExecContext(r.Context(), "UPDATE eye_styles SET name=?,shape=?,design=?,required_orders=COALESCE(?,required_orders),obtainable=COALESCE(?,obtainable) WHERE id=?", name, shape, design, goal, obtainable, id)
		if err != nil {
			return err
		}
		n, err := res.RowsAffected()
		if err != nil {
			return err
		}
		if n == 0 {
			return notFound("No se encontró el estilo de ojos.")
		}
	} else {
		if _, err = s.DB.ExecContext(r.Context(), "INSERT INTO eye_styles(name,shape,design,required_orders,obtainable) VALUES(?,?,?,?,?)", name, shape, design, goal, obtainable); err != nil {
			return err
		}
	}
	return s.done(w, r, "Estilo de ojos guardado.", configurationPath)
}
