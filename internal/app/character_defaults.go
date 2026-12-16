package app

import (
	"net/http"

	"github.com/jmoiron/sqlx"
)

// Los estilos anteriores al catálogo y las apariencias generadas usan los mismos
// elementos editables que las elecciones nuevas, con sus metas y asignaciones.
func (s *Server) applyBuiltinAppearance(r *http.Request, people []MunecoPerson) error {
	if len(people) == 0 {
		return nil
	}
	ids := make([]int64, len(people))
	for i := range people {
		ids[i] = people[i].ID
	}
	var rows []struct {
		UserID int64 `db:"user_id"`
		characterItem
	}
	q, args, err := sqlx.In(`SELECT u.id user_id,i.*,
	 ((i.obtainable=1 AND i.required_orders<=(SELECT COUNT(*) FROM orders o JOIN rounds r ON r.id=o.round_id WHERE o.user_id=u.id AND o.status='active' AND r.status<>'cancelled'))
	 OR EXISTS(SELECT 1 FROM character_grants g WHERE g.user_id=u.id AND g.item_id=i.id)) available
	 FROM users u CROSS JOIN character_items i WHERE u.id IN (?) AND i.builtin_key<>''`, ids)
	if err != nil {
		return err
	}
	if err = s.DB.SelectContext(r.Context(), &rows, q, args...); err != nil {
		return err
	}
	byUser := map[int64]map[string]characterItem{}
	for _, row := range rows {
		if byUser[row.UserID] == nil {
			byUser[row.UserID] = map[string]characterItem{}
		}
		byUser[row.UserID][row.Kind+":"+row.BuiltinKey] = row.characterItem
	}
	for i := range people {
		p := &people[i]
		items := byUser[p.ID]
		if p.HairItemID == 0 {
			item, ok := items["hair:"+p.HairStyle]
			p.HairStyle, p.HairDesign = "rapado", ""
			if ok && item.Available {
				p.HairStyle, p.HairDesign, p.HairItemID = item.Shape, item.Design, item.ID
			}
		}
		accessories := make([]EquippedAccessory, 0, len(p.Accessories))
		for _, a := range p.Accessories {
			if a.ItemID == 0 {
				item, ok := items["accessory:"+a.Shape]
				if !ok || !item.Available {
					continue
				}
				a.ItemID, a.Value, a.Shape, a.Design = item.ID, item.Value(), item.Shape, item.Design
			}
			accessories = append(accessories, a)
		}
		p.Accessories = accessories
	}
	return nil
}
