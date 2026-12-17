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
	// DebtDays: días desde que cerró la recepción más vieja que todavía debe.
	DebtDays int64 `json:"debt_days,omitempty" db:"-"`
	// Height: altura del muñeco en porcentaje de la normal (la elige un administrador).
	Height int `json:"height" db:"height"`
	// Rank: puesto en el ranking del mes (1 a 3), 0 si no está en el podio.
	Rank int `json:"rank,omitempty" db:"-"`
	MunecoAppearance
	Accessories []EquippedAccessory `json:"accessories" db:"-"`
}

type munecosData struct {
	Me         int64          `json:"me"`
	People     []MunecoPerson `json:"people"`
	Thresholds []int64        `json:"thresholds"`
	// Round: la recepción abierta, si hay una.
	Round *munecosRound `json:"round,omitempty"`
	// Podium: los tres primeros del mes anterior, solo los primeros días del mes.
	Podium      []int64 `json:"podium,omitempty"`
	PodiumMonth string  `json:"podium_month,omitempty"`
}

// munecosRound es la recepción abierta: quién la organiza y quiénes ya pidieron.
type munecosRound struct {
	Collector int64   `json:"collector"`
	Ordered   []int64 `json:"ordered"`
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
	query := `SELECT u.id,COALESCE(NULLIF(u.nickname,''),u.name) name,u.name appearance_seed,COALESCE((SELECT height FROM character_heights WHERE user_id=u.id),100) height,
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
	err := s.DB.SelectContext(r.Context(), &people, query+" ORDER BY sort_key(COALESCE(NULLIF(u.nickname,''),u.name)),u.id", args...)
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
	data := munecosData{Me: CurrentUser(r).ID, People: people, Thresholds: thresholds}
	now := time.Now()
	if err := s.munecosExtras(r, now, &data); err != nil {
		return err
	}
	return writeJSON(w, data)
}

// podiumDays es cuántos días del mes nuevo se festeja el podio del mes anterior.
const podiumDays = 3

// munecosExtras suma lo que los muñecos muestran además de su aspecto: el ranking, la deuda
// más vieja, la recepción abierta y el podio del mes que terminó.
func (s *Server) munecosExtras(r *http.Request, now time.Time, data *munecosData) error {
	byID := map[int64]*MunecoPerson{}
	for i := range data.People {
		byID[data.People[i].ID] = &data.People[i]
	}
	leaders, err := s.monthLeaders(r, now)
	if err != nil {
		return err
	}
	for i, l := range leaders {
		if p := byID[l.ID]; p != nil {
			p.Rank = i + 1
		}
	}
	var ages []struct {
		UserID int64 `db:"user_id"`
		Days   int64 `db:"days"`
	}
	if err := s.DB.SelectContext(r.Context(), &ages, `SELECT o.user_id,
		CAST(MAX(0,julianday(datetime('now','-3 hours'))-julianday(MIN(COALESCE(r.ended_at,r.created_at)))) AS INTEGER) days
		FROM orders o JOIN rounds r ON r.id=o.round_id
		WHERE o.user_id IS NOT NULL AND o.status='active' AND r.status='closed'
		AND (SELECT COALESCE(SUM(i.quantity*i.unit_price),0) FROM order_items i WHERE i.order_id=o.id)>o.paid_amount
		GROUP BY o.user_id`); err != nil {
		return err
	}
	for _, a := range ages {
		if p := byID[a.UserID]; p != nil {
			p.DebtDays = a.Days
		}
	}
	var open []struct {
		Collector int64  `db:"collector_id"`
		UserID    *int64 `db:"user_id"`
	}
	if err := s.DB.SelectContext(r.Context(), &open, `SELECT r.collector_id,o.user_id FROM rounds r
		LEFT JOIN orders o ON o.round_id=r.id AND o.status='active' AND o.user_id IS NOT NULL
		WHERE r.status='open'`); err != nil {
		return err
	}
	if len(open) > 0 {
		data.Round = &munecosRound{Collector: open[0].Collector, Ordered: []int64{}}
		for _, o := range open {
			if o.UserID != nil {
				data.Round.Ordered = append(data.Round.Ordered, *o.UserID)
			}
		}
	}
	local := now.In(Asuncion)
	if local.Day() <= podiumDays {
		last := local.AddDate(0, 0, -local.Day())
		podium, err := s.monthLeaders(r, last)
		if err != nil {
			return err
		}
		for _, l := range podium {
			data.Podium = append(data.Podium, l.ID)
		}
		if len(data.Podium) > 0 {
			data.PodiumMonth = last.Format("2006-01")
		}
	}
	return nil
}
