package app

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"slices"
)

// Diseños declarativos: no se acepta SVG, HTML, rutas ni código enviado por el cliente.
type designTransform struct {
	X        float64 `json:"x"`
	Y        float64 `json:"y"`
	Rotation float64 `json:"rotation"`
	SkewX    float64 `json:"skew_x"`
	SkewY    float64 `json:"skew_y"`
	MirrorX  bool    `json:"mirror_x"`
	MirrorY  bool    `json:"mirror_y"`
}

// designAnchors son los lugares del muñeco donde se pega un dibujo: cabeza, pecho, cintura (crece con la panza) y pies (se repite en cada pie).
var designAnchors = []string{"head", "torso", "waist", "feet"}

type characterDesign struct {
	Anchor string `json:"anchor"`
	Layer  string `json:"layer"`
	designTransform
	ScaleX float64       `json:"scale_x"`
	ScaleY float64       `json:"scale_y"`
	Shapes []designShape `json:"shapes"`
}
type designShape struct {
	Type string `json:"type"`
	designTransform
	Width       float64 `json:"width"`
	Height      float64 `json:"height"`
	Radius      float64 `json:"radius"`
	Fill        string  `json:"fill"`
	Stroke      string  `json:"stroke"`
	StrokeWidth float64 `json:"stroke_width"`
}

func bounded(v, lo, hi float64) bool {
	return !math.IsNaN(v) && !math.IsInf(v, 0) && v >= lo && v <= hi
}
func validDesignTransform(t designTransform) bool {
	return bounded(t.X, -100, 100) && bounded(t.Y, -100, 100) && bounded(t.Rotation, -180, 180) && bounded(t.SkewX, -75, 75) && bounded(t.SkewY, -75, 75)
}
func designPaint(s string) bool {
	return s == "primary" || s == "none" || appearanceColor.MatchString(s)
}
func strictJSON(raw string, v any) error {
	dec := json.NewDecoder(bytes.NewBufferString(raw))
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		return err
	}
	if err := dec.Decode(new(any)); err != io.EOF {
		return fmt.Errorf("contenido JSON adicional")
	}
	return nil
}
func validateCharacterDesign(raw string) (string, error) {
	fail := fmt.Errorf("Revisá el diseño: usá entre 1 y 64 formas y valores dentro de los límites del editor.")
	if len(raw) > 65536 {
		return "", fail
	}
	var d characterDesign
	if strictJSON(raw, &d) != nil || !slices.Contains(designAnchors, d.Anchor) || !slices.Contains([]string{"front", "back"}, d.Layer) || !validDesignTransform(d.designTransform) || !bounded(d.ScaleX, .1, 5) || !bounded(d.ScaleY, .1, 5) || len(d.Shapes) < 1 || len(d.Shapes) > 64 {
		return "", fail
	}
	for _, p := range d.Shapes {
		if !slices.Contains([]string{"ellipse", "rect", "triangle", "diamond", "star", "arc", "line"}, p.Type) || !validDesignTransform(p.designTransform) || !bounded(p.Width, .1, 100) || !bounded(p.Height, .1, 100) || !bounded(p.Radius, 0, 50) || !bounded(p.StrokeWidth, 0, 10) || !designPaint(p.Fill) || !designPaint(p.Stroke) {
			return "", fail
		}
	}
	normalized, err := json.Marshal(d)
	return string(normalized), err
}
