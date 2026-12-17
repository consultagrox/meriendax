package app

import (
	"net/http"
	"time"
)

// Muñecos: cada persona del equipo tiene uno que camina al pie de la pantalla y engorda
// según la cantidad de artículos que pidió en el mes. El conteo vuelve a cero cada mes.

const munecosPath = "/equipo/munecos"

func (s *Server) routesMunecos(mux *http.ServeMux) {
	mux.HandleFunc("GET "+munecosPath, s.RequireUser(s.munecos))
	mux.HandleFunc("GET "+configurationPath, s.RequireAdmin(munecoSettingsForbidden, s.munecoSettingsPage))
	mux.HandleFunc("POST "+configurationPath+"/ojos", s.RequireAdmin(munecoSettingsForbidden, s.saveEyeStyle))
	mux.HandleFunc("POST "+configurationPath+"/elementos", s.RequireAdmin(munecoSettingsForbidden, s.saveCharacterItem))
	mux.HandleFunc("POST "+configurationPath+"/asignaciones", s.RequireAdmin(munecoSettingsForbidden, s.grantCharacterItem))
	mux.HandleFunc("GET "+munecoSettingsPath, s.RequireAdmin(munecoSettingsForbidden, s.munecoSettingsPage))
	mux.HandleFunc("POST "+munecoSettingsPath, s.RequireAdmin(munecoSettingsForbidden, s.saveMunecoSettings))
}

// MunecoPerson es una persona del equipo con los artículos que pidió en el mes.
type MunecoPerson struct {
	ID       int64  `json:"id" db:"id"`
	Name     string `json:"name" db:"name"`
	Items    int64  `json:"items" db:"items"`
	Username string `db:"appearance_seed" json:"-"`
	// Debt: debe algo de una recepción cerrada; su muñeco va al corral de la vergüenza.
	Debt bool `json:"debt" db:"debt"`
	MunecoAppearance
	Accessories []EquippedAccessory `json:"accessories" db:"-"`
}

type munecosData struct {
	Me         int64          `json:"me"`
	People     []MunecoPerson `json:"people"`
	Thresholds []int64        `json:"thresholds"`
}

// Conteo mensual compartido por los personajes y el ranking del inicio.
const monthlyItemCountSQL = `(SELECT COALESCE(SUM(i.quantity),0) FROM order_items i JOIN orders o ON o.id=i.order_id JOIN rounds r ON r.id=o.round_id
	WHERE o.user_id=u.id AND o.status='active' AND r.status<>'cancelled' AND substr(r.created_at,1,7)=?)`

// MonthItems suma las unidades de artículos de los pedidos vigentes de cada persona en
// recepciones no canceladas del mes.
func (s *Server) MonthItems(r *http.Request, now time.Time) ([]MunecoPerson, error) {
	return s.monthItems(r, now, 0)
}

func (s *Server) monthItems(r *http.Request, now time.Time, userID int64) ([]MunecoPerson, error) {
	month := now.In(Asuncion).Format("2006-01")
	var people []MunecoPerson
	query := `SELECT u.id,COALESCE(NULLIF(u.nickname,''),'Sin apodo') name,u.name appearance_seed,
		` + monthlyItemCountSQL + ` items,
		EXISTS(SELECT 1 FROM orders o JOIN rounds r ON r.id=o.round_id WHERE o.user_id=u.id AND o.status='active' AND r.status='closed'
			AND (SELECT COALESCE(SUM(i.quantity*i.unit_price),0) FROM order_items i WHERE i.order_id=o.id)>o.paid_amount) debt,
		COALESCE(a.eye_item_id,0) eye_item_id,COALESCE(sk.shape,'#f6d2b3') skin_color,COALESCE(sk.id,0) skin_item_id,COALESCE(a.eye_style,'clasicos') eye_style,
		COALESCE(a.clothing_color,'') clothing_color,COALESCE(a.hair_color,'') hair_color,
		COALESCE(a.accessory_color,'') accessory_color,COALESCE(h.shape,a.hair_style,'') hair_style,COALESCE(c.shape,a.accessory,'') accessory, COALESCE(h.design,'') hair_design, COALESCE(h.id,0) hair_item_id,COALESCE(c.id,0) accessory_item_id
		FROM users u LEFT JOIN (SELECT o.user_id,COUNT(*) orders FROM orders o JOIN rounds r ON r.id=o.round_id WHERE o.status='active' AND r.status<>'cancelled' GROUP BY o.user_id) totals ON totals.user_id=u.id LEFT JOIN user_appearance a ON a.user_id=u.id LEFT JOIN character_items h ON h.id=a.hair_item_id AND ((h.obtainable=1 AND h.required_orders<=COALESCE(totals.orders,0)) OR EXISTS(SELECT 1 FROM character_grants g WHERE g.user_id=u.id AND g.item_id=h.id)) LEFT JOIN character_items c ON c.id=a.accessory_item_id AND ((c.obtainable=1 AND c.required_orders<=COALESCE(totals.orders,0)) OR EXISTS(SELECT 1 FROM character_grants g WHERE g.user_id=u.id AND g.item_id=c.id)) LEFT JOIN character_items sk ON sk.id=COALESCE(a.skin_item_id,-201) AND sk.kind='skin' AND ((sk.obtainable=1 AND sk.required_orders<=COALESCE(totals.orders,0)) OR EXISTS(SELECT 1 FROM character_grants g WHERE g.user_id=u.id AND g.item_id=sk.id)) WHERE u.approval_status='approved'`
	args := []any{month}
	if userID != 0 {
		query += " AND u.id=?"
		args = append(args, userID)
	}
	err := s.DB.SelectContext(r.Context(), &people, query+" ORDER BY sort_key(COALESCE(NULLIF(u.nickname,''),'Sin apodo')),u.id", args...)
	for i := range people {
		if people[i].ClothingColor == "" {
			skinColor, skinID := people[i].SkinColor, people[i].SkinItemID
			people[i].MunecoAppearance = defaultAppearance(people[i].Username)
			people[i].SkinColor, people[i].SkinItemID = skinColor, skinID
		}
	}
	if err != nil {
		return nil, err
	}
	if err := s.loadAccessories(r, people); err != nil {
		return nil, err
	}
	if err := s.applyBuiltinAppearance(r, people); err != nil {
		return nil, err
	}
	if err := s.applyEyeStyles(r, people); err != nil {
		return nil, err
	}
	return people, nil
}

func (s *Server) munecos(w http.ResponseWriter, r *http.Request) error {
	people, err := s.MonthItems(r, time.Now())
	if err != nil {
		return err
	}
	if people == nil {
		people = []MunecoPerson{}
	}
	thresholds, err := s.munecoThresholds(r.Context())
	if err != nil {
		return err
	}
	return writeJSON(w, munecosData{Me: CurrentUser(r).ID, People: people, Thresholds: thresholds})
}
