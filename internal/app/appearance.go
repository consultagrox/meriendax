package app

import (
	"database/sql"
	"net/http"
	"regexp"
	"strings"
)

// MunecoAppearance solo contiene elecciones visuales, nunca el tamaño del personaje.
type MunecoAppearance struct {
	SkinItemID      int64  `json:"skin_item_id" db:"skin_item_id"`
	EyeItemID       int64  `json:"eye_item_id" db:"eye_item_id"`
	EyeDesign       string `json:"eye_design" db:"eye_design"`
	SkinColor       string `json:"skin_color" db:"skin_color"`
	EyeStyle        string `json:"eye_style" db:"eye_style"`
	HairDesign      string `json:"hair_design" db:"hair_design"`
	HairItemID      int64  `json:"hair_item_id" db:"hair_item_id"`
	AccessoryItemID int64  `json:"accessory_item_id" db:"accessory_item_id"`
	ClothingColor   string `json:"clothing_color" db:"clothing_color"`
	HairColor       string `json:"hair_color" db:"hair_color"`
	AccessoryColor  string `json:"accessory_color" db:"accessory_color"`
	HairStyle       string `json:"hair_style" db:"hair_style"`
	Accessory       string `json:"accessory" db:"accessory"`
}

// Sin una elección guardada se conserva la apariencia derivada del nombre.
func defaultAppearance(name string) MunecoAppearance {
	var h uint32 = 2166136261
	for _, r := range strings.ToLower(name) {
		h = (h ^ uint32(r)) * 16777619
	}
	colors := [...]string{"#e8735a", "#4f8fd9", "#5bb58a", "#9b7be0", "#f0a030", "#d4537e", "#2bb3c0", "#8d6e63", "#a8b83a", "#6c7a9c"}
	hats := [...]string{"gorro", "pelo", "moño", "vincha", "anteojos", "pelo", "gorro"}
	a := MunecoAppearance{ClothingColor: colors[int(h%uint32(len(colors)))], HairColor: "#5a3b2a", AccessoryColor: "#222222", HairStyle: "rapado", Accessory: hats[int((h>>8)%uint32(len(hats)))]}
	switch a.Accessory {
	case "pelo":
		a.HairStyle, a.Accessory = "corto", "ninguno"
	case "gorro":
		a.AccessoryColor = a.ClothingColor
	case "moño":
		a.AccessoryColor = "#e86aa0"
	case "vincha":
		a.AccessoryColor = "#f2c744"
	}
	a.SkinColor, a.EyeStyle = "#f6d2b3", "clasicos"
	return a
}

var appearanceColor = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)

func (s *Server) saveAppearance(w http.ResponseWriter, r *http.Request) error {
	a := MunecoAppearance{
		SkinColor:      strings.ToLower(r.PostForm.Get("skin_color")),
		EyeStyle:       r.PostForm.Get("eye_style"),
		ClothingColor:  strings.ToLower(r.PostForm.Get("clothing_color")),
		HairColor:      strings.ToLower(r.PostForm.Get("hair_color")),
		AccessoryColor: strings.ToLower(r.PostForm.Get("accessory_color")),
		HairStyle:      r.PostForm.Get("hair_style"), Accessory: r.PostForm.Get("accessory"),
	}
	// Los formularios abiertos antes de actualizar conservan las elecciones del rostro.
	previous := defaultAppearance(CurrentUser(r).Name)
	previous.SkinItemID = -201
	if err := s.DB.GetContext(r.Context(), &previous, `SELECT skin_color,COALESCE(skin_item_id,0) skin_item_id,eye_style,COALESCE(eye_item_id,0) eye_item_id FROM user_appearance WHERE user_id=?`, CurrentUser(r).ID); err != nil && err != sql.ErrNoRows {
		return err
	}
	if !r.PostForm.Has("skin_color") {
		a.SkinColor = previous.SkinColor
	}
	if !r.PostForm.Has("eye_style") {
		a.EyeStyle = previous.EyeChoice()
		if previous.EyeItemID == 0 {
			a.EyeStyle = previous.EyeStyle
		}
	}
	if !appearanceColor.MatchString(a.ClothingColor) || !appearanceColor.MatchString(a.HairColor) || !appearanceColor.MatchString(a.AccessoryColor) {
		return FailTo("/cuenta/contrasena", "Elegí un color válido para cada parte del personaje.")
	}
	var err error
	a.SkinColor, a.SkinItemID, err = s.resolveSkinChoice(r, previous)
	if err != nil {
		return err
	}
	a.EyeStyle, a.EyeItemID, err = s.resolveEyeChoice(r, a.EyeStyle)
	if err != nil {
		return err
	}
	a.HairStyle, a.HairItemID, err = s.resolveCharacterChoice(r, "hair", a.HairStyle)
	if err != nil {
		return err
	}
	a.Accessory, a.AccessoryItemID, err = s.resolveCharacterChoice(r, "accessory", a.Accessory)
	if err != nil {
		return err
	}
	accessories, err := s.parseAccessories(r, a)
	if err != nil {
		return err
	}
	tx, err := s.DB.BeginTxx(r.Context(), nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	_, err = tx.ExecContext(r.Context(), `INSERT INTO user_appearance(user_id,clothing_color,hair_color,accessory_color,hair_style,accessory,hair_item_id,accessory_item_id,skin_color,eye_style,eye_item_id,skin_item_id)
		VALUES(?,?,?,?,?,?,NULLIF(?,0),NULLIF(?,0),?,?,NULLIF(?,0),NULLIF(?,0)) ON CONFLICT(user_id) DO UPDATE SET clothing_color=excluded.clothing_color,hair_color=excluded.hair_color,
		accessory_color=excluded.accessory_color,hair_style=excluded.hair_style,accessory=excluded.accessory,hair_item_id=excluded.hair_item_id,accessory_item_id=excluded.accessory_item_id,skin_color=excluded.skin_color,eye_style=excluded.eye_style,eye_item_id=excluded.eye_item_id,skin_item_id=excluded.skin_item_id`,
		CurrentUser(r).ID, a.ClothingColor, a.HairColor, a.AccessoryColor, a.HairStyle, a.Accessory, a.HairItemID, a.AccessoryItemID, a.SkinColor, a.EyeStyle, a.EyeItemID, a.SkinItemID)
	if err != nil {
		return err
	}
	if _, err = tx.ExecContext(r.Context(), "DELETE FROM user_accessories WHERE user_id=?", CurrentUser(r).ID); err != nil {
		return err
	}
	for i, item := range accessories {
		if _, err = tx.ExecContext(r.Context(), "INSERT INTO user_accessories(user_id,slot,item_id,shape,color) VALUES(?,?,NULLIF(?,0),?,?)", CurrentUser(r).ID, i, item.ItemID, item.Shape, item.Color); err != nil {
			return err
		}
	}
	if err = tx.Commit(); err != nil {
		return err
	}
	return s.done(w, r, "Personaje guardado.", "/cuenta/contrasena")
}
