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
}

// MunecoPerson es una persona del equipo con los artículos que pidió en el mes.
type MunecoPerson struct {
	ID    int64  `json:"id" db:"id"`
	Name  string `json:"name" db:"name"`
	Items int64  `json:"items" db:"items"`
}

type munecosData struct {
	Me     int64          `json:"me"`
	People []MunecoPerson `json:"people"`
}

// MonthItems suma las unidades de artículos de los pedidos vigentes de cada persona en
// recepciones no canceladas del mes.
func (s *Server) MonthItems(r *http.Request, now time.Time) ([]MunecoPerson, error) {
	month := now.In(Asuncion).Format("2006-01")
	var people []MunecoPerson
	err := s.DB.SelectContext(r.Context(), &people, `SELECT u.id,u.name,
		(SELECT COALESCE(SUM(i.quantity),0) FROM order_items i JOIN orders o ON o.id=i.order_id JOIN rounds r ON r.id=o.round_id
			WHERE o.user_id=u.id AND o.status='active' AND r.status<>'cancelled' AND substr(r.created_at,1,7)=?) items
		FROM users u WHERE u.approval_status='approved' ORDER BY sort_key(u.name)`, month)
	return people, err
}

func (s *Server) munecos(w http.ResponseWriter, r *http.Request) error {
	people, err := s.MonthItems(r, time.Now())
	if err != nil {
		return err
	}
	if people == nil {
		people = []MunecoPerson{}
	}
	return writeJSON(w, munecosData{Me: CurrentUser(r).ID, People: people})
}
