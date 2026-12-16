package app

import (
	"net/http"
	"strconv"
	"strings"
)

const defaultSkinColor = "#f6d2b3"

func (a MunecoAppearance) SkinChoice() string {
	if a.SkinItemID == 0 {
		return "base"
	}
	return "item:" + strconv.FormatInt(a.SkinItemID, 10)
}

func (s *Server) resolveSkinChoice(r *http.Request, previous MunecoAppearance) (string, int64, error) {
	value := r.PostForm.Get("skin_item")
	legacyColor := ""
	if !r.PostForm.Has("skin_item") {
		value = previous.SkinChoice()
		if r.PostForm.Has("skin_color") {
			legacyColor = strings.ToLower(r.PostForm.Get("skin_color"))
			if !appearanceColor.MatchString(legacyColor) {
				return "", 0, FailTo("/cuenta/contrasena", "Elegí un color válido para cada parte del personaje.")
			}
			value = ""
		}
	}
	if value == "base" {
		return defaultSkinColor, 0, nil
	}
	items, err := s.characterCatalog(r, CurrentUser(r).ID)
	if err != nil {
		return "", 0, err
	}
	for _, item := range items {
		if item.Kind == "skin" && item.Available && (item.Value() == value || (legacyColor != "" && strings.EqualFold(item.Shape, legacyColor))) {
			return item.Shape, item.ID, nil
		}
	}
	return "", 0, FailTo("/cuenta/contrasena", "Elegí un tono de piel desbloqueado.")
}
