package app

import (
	"cmp"
	"net/http"
	"slices"
	"time"
)

const battlePassPath = "/pase-de-batallax"

type battlePassData struct {
	Person     MunecoPerson    `json:"person"`
	Orders     int64           `json:"orders"`
	Rewards    []characterItem `json:"rewards"`
	Thresholds []int64         `json:"thresholds"`
}

func (s *Server) routesBattlePass(mux *http.ServeMux) {
	mux.HandleFunc("GET "+battlePassPath, s.RequireUser(s.battlePassPage))
	mux.HandleFunc("GET "+battlePassPath+"/datos", s.RequireUser(func(w http.ResponseWriter, r *http.Request) error {
		data, err := s.loadBattlePass(r)
		if err != nil {
			return err
		}
		return writeJSON(w, data)
	}))
}

func (s *Server) loadBattlePass(r *http.Request) (battlePassData, error) {
	data := battlePassData{}
	id := CurrentUser(r).ID
	people, err := s.monthItems(r, time.Now(), id)
	if err != nil {
		return data, err
	}
	if len(people) != 1 {
		return data, notFound("No se encontró tu personaje.")
	}
	data.Person = people[0]
	if err = s.DB.GetContext(r.Context(), &data.Orders, "SELECT "+orderCountSQL, id); err != nil {
		return data, err
	}
	data.Rewards, err = s.characterCatalog(r, id)
	if err != nil {
		return data, err
	}
	eyes, err := s.eyeStyles(r)
	if err != nil {
		return data, err
	}
	for _, eye := range eyes {
		data.Rewards = append(data.Rewards, characterItem{ID: eye.ID, Kind: "eye", Name: eye.Name, Shape: eye.Shape, Design: eye.Design, BuiltinKey: eye.BuiltinKey, RequiredOrders: eye.RequiredOrders, Obtainable: eye.Obtainable, Available: eye.Available})
	}
	data.Rewards = slices.DeleteFunc(data.Rewards, func(item characterItem) bool {
		return !item.Obtainable || (item.BuiltinKey != "" && item.RequiredOrders == 0)
	})
	slices.SortStableFunc(data.Rewards, func(a, b characterItem) int {
		if n := cmp.Compare(a.RequiredOrders, b.RequiredOrders); n != 0 {
			return n
		}
		if n := cmp.Compare(a.Name, b.Name); n != 0 {
			return n
		}
		return cmp.Compare(a.ID, b.ID)
	})
	data.Thresholds, err = s.munecoThresholds(r.Context())
	return data, err
}

func (s *Server) battlePassPage(w http.ResponseWriter, r *http.Request) error {
	data, err := s.loadBattlePass(r)
	if err != nil {
		return err
	}
	return s.Render(w, r, "battle-pass", "Pase de BatallaX", "battle-pass", data)
}
