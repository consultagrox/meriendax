package app

import (
	"net/http"
	"time"
)

type homeLeader struct {
	ID    int64  `db:"id"`
	Name  string `db:"name"`
	Items int64  `db:"items"`
}

func (s *Server) monthLeaders(r *http.Request, now time.Time) ([]homeLeader, error) {
	leaders := []homeLeader{}
	err := s.DB.SelectContext(r.Context(), &leaders, `SELECT * FROM (
	 SELECT u.id,COALESCE(NULLIF(u.nickname,''),'Sin apodo') name,`+monthlyItemCountSQL+` items
	 FROM users u WHERE u.approval_status='approved'
	) WHERE items>0 ORDER BY items DESC,sort_key(name),id LIMIT 3`, now.In(Asuncion).Format("2006-01"))
	return leaders, err
}
