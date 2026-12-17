package app

import (
	"fmt"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/jmoiron/sqlx"
	"meriendax/internal/db"
)

const configurationPath = "/ajustes/configuracion"

var hairShapes = []string{"corto", "largo", "rizado", "cresta", "rapado", "cola", "trenzas", "afro"}
var accessoryShapes = []string{"ninguno", "anteojos", "gorro", "moño", "vincha", "corona", "auriculares", "estrella"}

// shapeNames da el nombre visible de cada forma base del catálogo.
var shapeNames = map[string]string{
	"clasicos": "Clásicos", "almendrados": "Almendrados", "rimel": "Rímel exagerado", "ojeras": "Con ojeras", "dormidos": "Dormidos",
	"corto": "Corto", "largo": "Largo", "rizado": "Rizado", "cresta": "Cresta", "rapado": "Sin cabello",
	"cola": "Cola", "trenzas": "Trenzas", "afro": "Afro", "ninguno": "Ninguno", "anteojos": "Anteojos",
	"gorro": "Gorro", "moño": "Moño", "vincha": "Vincha", "corona": "Corona", "auriculares": "Auriculares", "estrella": "Estrella",
}

func shapeName(shape string) string {
	if name, ok := shapeNames[shape]; ok {
		return name
	}
	return shape
}

type characterItem struct {
	BuiltinKey     string `db:"builtin_key" json:"builtin_key"`
	ID             int64  `db:"id" json:"id"`
	Kind           string `db:"kind" json:"kind"`
	Name           string `db:"name" json:"name"`
	Shape          string `db:"shape" json:"shape"`
	RequiredOrders int64  `db:"required_orders" json:"required_orders"`
	Available      bool   `db:"available" json:"available"`
	Obtainable     bool   `db:"obtainable" json:"obtainable"`
	Design         string `db:"design" json:"design"`
}

func (i characterItem) Value() string { return fmt.Sprintf("item:%d", i.ID) }

type characterUser struct {
	ID   int64
	Name string
}
type characterGrant struct {
	ItemValue string `db:"item_value"`
	UserID    int64  `db:"user_id"`
	ItemID    int64  `db:"item_id"`
	UserName  string `db:"user_name"`
	ItemName  string `db:"item_name"`
}

const orderCountSQL = `(SELECT COUNT(*) FROM orders o JOIN rounds r ON r.id=o.round_id WHERE o.user_id=? AND o.status='active' AND r.status<>'cancelled')`

func (s *Server) characterCatalog(r *http.Request, userID int64) ([]characterItem, error) {
	items := []characterItem{}
	err := s.DB.SelectContext(r.Context(), &items, `SELECT i.*, ((i.obtainable=1 AND i.required_orders<=`+orderCountSQL+`) OR EXISTS(SELECT 1 FROM character_grants g WHERE g.user_id=? AND g.item_id=i.id)) available FROM character_items i ORDER BY i.kind,i.required_orders,i.name,i.id`, userID, userID)
	return items, err
}
func (s *Server) saveCharacterItem(w http.ResponseWriter, r *http.Request) error {
	id, _ := strconv.ParseInt(r.PostForm.Get("id"), 10, 64)
	if r.PostForm.Get("action") == "delete" {
		if err := db.WithTx(r.Context(), s.DB, func(tx *sqlx.Tx) error {
			var item characterItem
			if err := tx.GetContext(r.Context(), &item, "SELECT kind,builtin_key FROM character_items WHERE id=?", id); err != nil && !db.IsNoRows(err) {
				return err
			}
			if item.BuiltinKey != "" {
				if item.Kind == "hair" {
					if _, err := tx.ExecContext(r.Context(), "UPDATE user_appearance SET hair_style='rapado' WHERE hair_item_id IS NULL AND hair_style=?", item.BuiltinKey); err != nil {
						return err
					}
				} else if item.Kind == "accessory" {
					if _, err := tx.ExecContext(r.Context(), "DELETE FROM user_accessories WHERE item_id IS NULL AND shape=?", item.BuiltinKey); err != nil {
						return err
					}
					if _, err := tx.ExecContext(r.Context(), "UPDATE user_appearance SET accessory='ninguno' WHERE accessory_item_id IS NULL AND accessory=?", item.BuiltinKey); err != nil {
						return err
					}
				}
			}
			// Se retiran las asignaciones y todas las instancias equipadas antes de eliminar el catálogo.
			for _, query := range []string{
				"DELETE FROM character_grants WHERE item_id=?",
				"DELETE FROM user_accessories WHERE item_id=?",
				"UPDATE user_appearance SET hair_item_id=NULL,hair_style='corto' WHERE hair_item_id=?",
				"UPDATE user_appearance SET accessory_item_id=NULL,accessory='ninguno' WHERE accessory_item_id=?",
				"UPDATE user_appearance SET skin_item_id=NULL,skin_color='#f6d2b3' WHERE skin_item_id=?",
				"DELETE FROM character_items WHERE id=?",
			} {
				if _, err := tx.ExecContext(r.Context(), query, id); err != nil {
					return err
				}
			}
			return nil
		}); err != nil {
			return err
		}
		return s.done(w, r, "Elemento eliminado.", configurationPath)
	}
	var obtainable any = true
	if id != 0 {
		obtainable = nil
	} // Los clientes antiguos no modifican el indicador al editar.
	if values, ok := r.PostForm["obtainable"]; ok {
		if len(values) != 1 || (values[0] != "0" && values[0] != "1") {
			return FailTo(configurationPath, "Elegí Sí o No en Obtenible.")
		}
		obtainable = values[0] == "1"
	}
	kind, name, shape := r.PostForm.Get("kind"), strings.TrimSpace(r.PostForm.Get("name")), r.PostForm.Get("shape")
	shapes := accessoryShapes
	if kind == "hair" {
		shapes = hairShapes
	}
	n, err := strconv.ParseInt(r.PostForm.Get("required_orders"), 10, 64)
	design := ""
	if kind == "skin" {
		shape = strings.ToLower(shape)
	}
	if shape == "custom" && kind != "skin" {
		var designErr error
		design, designErr = validateCharacterDesign(r.PostForm.Get("design"))
		if designErr != nil {
			return FailTo(configurationPath, designErr.Error())
		}
	}
	if (kind != "hair" && kind != "accessory" && kind != "skin") || name == "" || utf8.RuneCountInString(name) > 60 || ((kind == "skin" && !appearanceColor.MatchString(shape)) || (kind != "skin" && shape != "custom" && !slices.Contains(shapes, shape))) || !digitsOnly.MatchString(r.PostForm.Get("required_orders")) || err != nil || n < 0 || n > 1000000 {
		return FailTo(configurationPath, "Completá el nombre, una forma válida y una meta entre 0 y 1.000.000 pedidos.")
	}
	if id != 0 {
		_, err = s.DB.ExecContext(r.Context(), "UPDATE character_items SET name=?,shape=?,required_orders=?,design=?,obtainable=COALESCE(?,obtainable) WHERE id=? AND kind=?", name, shape, n, design, obtainable, id, kind)
	} else {
		_, err = s.DB.ExecContext(r.Context(), "INSERT INTO character_items(kind,name,shape,required_orders,design,obtainable) VALUES(?,?,?,?,?,?)", kind, name, shape, n, design, obtainable)
	}
	if err != nil {
		return err
	}
	return s.done(w, r, "Elemento guardado.", configurationPath)
}
func (s *Server) grantCharacterItem(w http.ResponseWriter, r *http.Request) error {
	if strings.HasPrefix(r.PostForm.Get("item_id"), "eye:") {
		return s.grantEyeStyle(w, r)
	}
	userID, e1 := strconv.ParseInt(r.PostForm.Get("user_id"), 10, 64)
	itemID, e2 := strconv.ParseInt(r.PostForm.Get("item_id"), 10, 64)
	var valid bool
	if e1 == nil && e2 == nil {
		if err := s.DB.GetContext(r.Context(), &valid, `SELECT EXISTS(SELECT 1 FROM users u,character_items i WHERE u.id=? AND u.approval_status='approved' AND i.id=?)`, userID, itemID); err != nil {
			return err
		}
	}
	if !valid {
		return FailTo(configurationPath, "Elegí un usuario y un elemento válidos.")
	}
	var err error
	if r.PostForm.Get("action") == "revoke" {
		_, err = s.DB.ExecContext(r.Context(), "DELETE FROM character_grants WHERE user_id=? AND item_id=?", userID, itemID)
	} else {
		_, err = s.DB.ExecContext(r.Context(), "INSERT INTO character_grants(user_id,item_id) VALUES(?,?) ON CONFLICT DO NOTHING", userID, itemID)
	}
	if err != nil {
		return err
	}
	return s.done(w, r, "Asignación actualizada.", configurationPath)
}

// Catalog IDs are validated against the authenticated user's eligibility on every save.
func (s *Server) resolveCharacterChoice(r *http.Request, kind, value string) (string, int64, error) {
	if kind == "hair" && value == "rapado" {
		return "rapado", 0, nil
	}
	if kind == "accessory" && value == "ninguno" {
		return "ninguno", 0, nil
	}
	shapes := []string{"ninguno", "anteojos", "gorro", "moño", "vincha"}
	fallback := "ninguno"
	if kind == "hair" {
		shapes = []string{"corto", "largo", "rizado", "cresta", "rapado"}
		fallback = "corto"
	}
	if slices.Contains(shapes, value) || strings.HasPrefix(value, "item:") {
		items, err := s.characterCatalog(r, CurrentUser(r).ID)
		if err != nil {
			return "", 0, err
		}
		for _, i := range items {
			if i.BuiltinKey == value && i.Kind == kind && i.Available {
				return value, 0, nil
			}
			if i.Value() == value && i.Kind == kind && i.Available {
				return fallback, i.ID, nil
			}
		}
	}
	return "", 0, FailTo("/cuenta/contrasena", "Elegí un peinado y un accesorio desbloqueados de la lista.")
}
