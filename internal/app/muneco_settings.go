package app

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"slices"
	"strconv"

	"meriendax/internal/db"
)

const munecoSettingsPath = "/ajustes/personajes"
const munecoThresholdsKey = "munecos:thresholds"
const munecoSettingsForbidden = "Solo los administradores configuran los personajes."
const maxMunecoThreshold = 1000000

var defaultMunecoThresholds = []int64{2, 5, 9, 14, 20, 27, 35, 42, 50}

func validMunecoThresholds(values []int64) bool {
	if len(values) != len(defaultMunecoThresholds) {
		return false
	}
	var previous int64
	for _, n := range values {
		if n <= previous || n > maxMunecoThreshold {
			return false
		}
		previous = n
	}
	return true
}

func (s *Server) munecoThresholds(ctx context.Context) ([]int64, error) {
	var raw string
	if err := s.DB.GetContext(ctx, &raw, "SELECT value FROM app_settings WHERE key=?", munecoThresholdsKey); err != nil {
		if db.IsNoRows(err) {
			return slices.Clone(defaultMunecoThresholds), nil
		}
		return nil, err
	}
	var values []int64
	if err := json.Unmarshal([]byte(raw), &values); err != nil || !validMunecoThresholds(values) {
		return nil, fmt.Errorf("los límites de tamaño de los personajes no son válidos")
	}
	return values, nil
}

type munecoSizeRange struct {
	Level, Stage  int
	From, To      int64
	Initial, Last bool
}

func (s *Server) munecoSettingsPage(w http.ResponseWriter, r *http.Request) error {
	thresholds, err := s.munecoThresholds(r.Context())
	if err != nil {
		return err
	}
	rows := make([]munecoSizeRange, len(thresholds)+1)
	for i := range rows {
		rows[i] = munecoSizeRange{Level: i + 1, Stage: i, Initial: i == 0, Last: i == len(thresholds)}
		if i > 0 {
			rows[i].From = thresholds[i-1]
		}
		if i < len(thresholds) {
			rows[i].To = thresholds[i] - 1
		}
	}
	items, err := s.characterCatalog(r, CurrentUser(r).ID)
	if err != nil {
		return err
	}
	eyes, err := s.eyeStyles(r)
	if err != nil {
		return err
	}
	users := []characterUser{}
	if err := s.DB.SelectContext(r.Context(), &users, "SELECT id,COALESCE(NULLIF(nickname,''),name)||' ('||name||')' name FROM users WHERE approval_status='approved' ORDER BY sort_key(name)"); err != nil {
		return err
	}
	grants := []characterGrant{}
	if err := s.DB.SelectContext(r.Context(), &grants, "SELECT g.user_id,g.item_id,CAST(g.item_id AS TEXT) item_value,COALESCE(NULLIF(u.nickname,''),u.name)||' ('||u.name||')' user_name,i.name item_name FROM character_grants g JOIN users u ON u.id=g.user_id JOIN character_items i ON i.id=g.item_id UNION ALL SELECT g.user_id,g.item_id,'eye:'||g.item_id item_value,COALESCE(NULLIF(u.nickname,''),u.name)||' ('||u.name||')' user_name,e.name item_name FROM eye_grants g JOIN users u ON u.id=g.user_id JOIN eye_styles e ON e.id=g.item_id ORDER BY user_name,item_name"); err != nil {
		return err
	}
	return s.Render(w, r, "muneco-settings", "Configuración", "muneco-settings", map[string]any{"Ranges": rows, "Items": items, "Users": users, "Grants": grants, "EyeStyles": eyes, "EyeShapes": eyeShapes, "HairShapes": hairShapes, "AccessoryShapes": accessoryShapes})
}

func (s *Server) saveMunecoSettings(w http.ResponseWriter, r *http.Request) error {
	if r.PostForm.Get("action") == "defaults" {
		if _, err := s.DB.ExecContext(r.Context(), "DELETE FROM app_settings WHERE key=?", munecoThresholdsKey); err != nil {
			return err
		}
		return s.done(w, r, "Rangos originales restaurados.", configurationPath)
	}
	raw := r.PostForm["threshold"]
	values := make([]int64, len(raw))
	for i, v := range raw {
		if !digitsOnly.MatchString(v) {
			return FailTo(munecoSettingsPath, "Usá cantidades enteras de artículos, sin signos ni decimales.")
		}
		n, err := strconv.ParseInt(v, 10, 64)
		if err != nil {
			return FailTo(munecoSettingsPath, "Las cantidades no pueden superar 1.000.000 de artículos.")
		}
		values[i] = n
	}
	if !validMunecoThresholds(values) {
		return FailTo(munecoSettingsPath, "Completá los nueve límites con cantidades entre 1 y 1.000.000, cada una mayor que la anterior.")
	}
	encoded, err := json.Marshal(values)
	if err != nil {
		return err
	}
	if _, err := s.DB.ExecContext(r.Context(), "INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", munecoThresholdsKey, string(encoded)); err != nil {
		return err
	}
	return s.done(w, r, "Rangos de personajes guardados.", configurationPath)
}
