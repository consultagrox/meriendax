package app

import (
	"net/http"
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"
)

var eyeShapes = []string{"clasicos", "almendrados", "rimel", "ojeras", "dormidos"}

type eyeStyle struct {
	ID         int64  `db:"id" json:"id"`
	Name       string `db:"name" json:"name"`
	Shape      string `db:"shape" json:"shape"`
	Design     string `db:"design" json:"design"`
	BuiltinKey string `db:"builtin_key" json:"builtin_key"`
}

func (s *Server) eyeStyles(r *http.Request) ([]eyeStyle, error) {
	items := []eyeStyle{}
	err := s.DB.SelectContext(r.Context(), &items, "SELECT * FROM eye_styles ORDER BY sort_key(name),id")
	return items, err
}

func (a MunecoAppearance) EyeChoice() string {
	if a.EyeItemID != 0 {
		return "eye:" + strconv.FormatInt(a.EyeItemID, 10)
	}
	return a.EyeStyle
}

func (s *Server) resolveEyeChoice(r *http.Request, value string) (string, int64, error) {
	items, err := s.eyeStyles(r)
	if err != nil {
		return "", 0, err
	}
	for _, item := range items {
		if value == "eye:"+strconv.FormatInt(item.ID, 10) || (item.BuiltinKey != "" && value == item.BuiltinKey) {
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
	items, err := s.eyeStyles(r)
	if err != nil {
		return err
	}
	for i := range people {
		p := &people[i]
		for _, item := range items {
			if p.EyeItemID == item.ID || (p.EyeItemID == 0 && p.EyeStyle == item.BuiltinKey) {
				p.EyeStyle, p.EyeDesign, p.EyeItemID = item.Shape, item.Design, item.ID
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
		res, err := s.DB.ExecContext(r.Context(), "UPDATE eye_styles SET name=?,shape=?,design=? WHERE id=?", name, shape, design, id)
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
		if _, err = s.DB.ExecContext(r.Context(), "INSERT INTO eye_styles(name,shape,design) VALUES(?,?,?)", name, shape, design); err != nil {
			return err
		}
	}
	return s.done(w, r, "Estilo de ojos guardado.", configurationPath)
}
