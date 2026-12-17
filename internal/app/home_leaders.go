package app

import (
	"net/http"
	"time"
)

type homeLeader struct {
	ID    int64  `db:"id"`
	Name  string `db:"name"`
	Items int64  `db:"items"`
	Place int64  `db:"place"`
}

// monthPlace es el puesto de una persona en el ranking del mes (0 si todavía no pidió nada).
func (s *Server) monthPlace(r *http.Request, now time.Time, userID int64) (homeLeader, error) {
	var me homeLeader
	err := s.DB.GetContext(r.Context(), &me, `SELECT id,name,items,CASE WHEN items>0 THEN place ELSE 0 END place FROM (
	 SELECT id,name,items,ROW_NUMBER() OVER (ORDER BY items DESC,sort_key(name),id) place FROM (
	  SELECT u.id,COALESCE(NULLIF(u.nickname,''),u.name) name,`+monthlyItemCountSQL+` items
	  FROM users u WHERE u.approval_status='approved'
	 )
	) WHERE id=?`, now.In(Asuncion).Format("2006-01"), userID)
	return me, err
}

func (s *Server) monthLeaders(r *http.Request, now time.Time) ([]homeLeader, error) {
	leaders := []homeLeader{}
	err := s.DB.SelectContext(r.Context(), &leaders, `SELECT *,0 place FROM (
	 SELECT u.id,COALESCE(NULLIF(u.nickname,''),u.name) name,`+monthlyItemCountSQL+` items
	 FROM users u WHERE u.approval_status='approved'
	) WHERE items>0 ORDER BY items DESC,sort_key(name),id LIMIT 3`, now.In(Asuncion).Format("2006-01"))
	return leaders, err
}
