package app

import (
	"net/http"
	"slices"
	"strconv"
	"strings"

	"github.com/jmoiron/sqlx"
)

type EquippedAccessory struct {
	Value  string `json:"value" db:"-"`
	ItemID int64  `json:"item_id" db:"item_id"`
	Shape  string `json:"shape" db:"shape"`
	Color  string `json:"color" db:"color"`
	Design string `json:"design" db:"design"`
}
type accessoryChoice struct {
	Value string `json:"value"`
	Color string `json:"color"`
}

func (p MunecoPerson) AccessoryChoices() []accessoryChoice {
	choices := make([]accessoryChoice, 0, len(p.Accessories))
	for _, a := range p.Accessories {
		choices = append(choices, accessoryChoice{Value: a.Value, Color: a.Color})
	}
	return choices
}

func (s *Server) parseAccessories(r *http.Request, legacy MunecoAppearance) ([]EquippedAccessory, error) {
	if _, ok := r.PostForm["accessories"]; !ok {
		if legacy.Accessory == "ninguno" && legacy.AccessoryItemID == 0 {
			return nil, nil
		}
		return []EquippedAccessory{{ItemID: legacy.AccessoryItemID, Shape: legacy.Accessory, Color: legacy.AccessoryColor}}, nil
	}
	var choices []accessoryChoice
	if err := strictJSON(r.PostForm.Get("accessories"), &choices); err != nil {
		return nil, FailTo("/cuenta/contrasena", "Revisá la lista de accesorios.")
	}
	catalog, err := s.characterCatalog(r, CurrentUser(r).ID)
	if err != nil {
		return nil, err
	}
	byValue := map[string]characterItem{}
	for _, i := range catalog {
		byValue[i.Value()] = i
	}
	result := make([]EquippedAccessory, 0, len(choices))
	for _, choice := range choices {
		a := EquippedAccessory{Shape: choice.Value, Color: strings.ToLower(choice.Color)}
		if !appearanceColor.MatchString(a.Color) {
			return nil, FailTo("/cuenta/contrasena", "Elegí un color válido para cada accesorio.")
		}
		if i, ok := byValue[choice.Value]; ok && i.Kind == "accessory" && i.Available {
			a.ItemID = i.ID
			a.Shape = "ninguno"
		} else if !slices.Contains([]string{"anteojos", "gorro", "moño", "vincha"}, choice.Value) {
			return nil, FailTo("/cuenta/contrasena", "Solo podés guardar accesorios desbloqueados.")
		}
		result = append(result, a)
	}
	return result, nil
}

func (s *Server) loadAccessories(r *http.Request, people []MunecoPerson) error {
	if len(people) == 0 {
		return nil
	}
	ids := make([]int64, len(people))
	byID := map[int64]int{}
	for i, p := range people {
		ids[i] = p.ID
		byID[p.ID] = i
		people[i].Accessories = []EquippedAccessory{}
	}
	var rows []struct {
		UserID int64 `db:"user_id"`
		EquippedAccessory
	}
	query, args, err := sqlx.In(`SELECT a.user_id,COALESCE(a.item_id,0) item_id,COALESCE(c.shape,a.shape) shape,a.color,COALESCE(c.design,'') design
 FROM user_accessories a LEFT JOIN character_items c ON c.id=a.item_id
 WHERE a.user_id IN (?) AND (a.item_id IS NULL OR (c.kind='accessory' AND ((c.obtainable=1 AND c.required_orders<=(SELECT COUNT(*) FROM orders o JOIN rounds r ON r.id=o.round_id WHERE o.user_id=a.user_id AND o.status='active' AND r.status<>'cancelled')) OR EXISTS(SELECT 1 FROM character_grants g WHERE g.user_id=a.user_id AND g.item_id=c.id)))) ORDER BY a.user_id,a.slot`, ids)
	if err != nil {
		return err
	}
	if err = s.DB.SelectContext(r.Context(), &rows, query, args...); err != nil {
		return err
	}
	for _, row := range rows {
		a := row.EquippedAccessory
		a.Value = a.Shape
		if a.ItemID != 0 {
			a.Value = "item:" + strconv.FormatInt(a.ItemID, 10)
		}
		i := byID[row.UserID]
		people[i].Accessories = append(people[i].Accessories, a)
	}
	// Las personas sin configuración conservan el accesorio generado por su nombre.
	for i := range people {
		p := &people[i]
		if len(p.Accessories) == 0 && p.AccessoryItemID == 0 && p.Accessory != "ninguno" {
			p.Accessories = append(p.Accessories, EquippedAccessory{Value: p.Accessory, Shape: p.Accessory, Color: p.AccessoryColor})
		}
	}
	return nil
}
