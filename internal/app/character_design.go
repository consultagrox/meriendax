package app

import (
	"bytes"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"io"
	"math"
	"slices"
	"strings"

	"golang.org/x/image/webp"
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

// designAnchors son los lugares del muñeco donde se pega un dibujo: cabeza, boca, pecho, cintura (crece con la panza) y pies (se repite en cada pie).
var designAnchors = []string{"head", "eyes", "mouth", "torso", "waist", "feet"}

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
	Image       string  `json:"image,omitempty"` // solo en "image": PNG o WebP en data URL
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
	if len(raw) > 1<<20 {
		return "", fail
	}
	var d characterDesign
	if strictJSON(raw, &d) != nil || !slices.Contains(designAnchors, d.Anchor) || !slices.Contains([]string{"front", "back"}, d.Layer) || !validDesignTransform(d.designTransform) || !bounded(d.ScaleX, .1, 5) || !bounded(d.ScaleY, .1, 5) || len(d.Shapes) < 1 || len(d.Shapes) > 64 {
		return "", fail
	}
	images := 0
	for i, p := range d.Shapes {
		if p.Type == "image" {
			images++
			img, err := designImage(p.Image)
			if err != nil || images > 8 {
				return "", fmt.Errorf("Revisá la imagen: tiene que ser PNG o WebP de hasta %d píxeles por lado y como mucho 8 por dibujo.", designImageMax)
			}
			d.Shapes[i].Image = img
		} else if p.Image != "" {
			return "", fail
		}
		if !slices.Contains([]string{"ellipse", "rect", "triangle", "diamond", "star", "arc", "line", "image"}, p.Type) || !validDesignTransform(p.designTransform) || !bounded(p.Width, .1, 100) || !bounded(p.Height, .1, 100) || !bounded(p.Radius, 0, 50) || !bounded(p.StrokeWidth, 0, 10) || !designPaint(p.Fill) || !designPaint(p.Stroke) {
			return "", fail
		}
	}
	normalized, err := json.Marshal(d)
	return string(normalized), err
}

// designImageMax es el lado máximo de una imagen subida (el editor la achica a 256 antes de enviarla).
const designImageMax = 512

// designImageBytes es el tamaño máximo de la data URL de una imagen ya comprimida.
const designImageBytes = 200000

// designImage acepta una imagen PNG o WebP en data URL (con o sin transparencia) y devuelve la versión que se guarda:
// el PNG se vuelve a codificar (con paleta si tiene 256 colores o menos) y el WebP se guarda sin metadatos.
// Lo guardado son solo píxeles: nada de SVG, perfiles, EXIF ni animaciones.
func designImage(raw string) (string, error) {
	bad := fmt.Errorf("imagen inválida")
	if len(raw) > designImageBytes {
		return "", bad
	}
	kind, payload, ok := strings.Cut(raw, ";base64,")
	if !ok || (kind != "data:image/png" && kind != "data:image/webp") {
		return "", bad
	}
	data, err := base64.StdEncoding.DecodeString(payload)
	if err != nil {
		return "", bad
	}
	var cfg image.Config
	if kind == "data:image/png" {
		cfg, err = png.DecodeConfig(bytes.NewReader(data))
	} else {
		data, err = cleanWebP(data)
		if err == nil {
			cfg, err = webp.DecodeConfig(bytes.NewReader(data))
		}
	}
	if err != nil || cfg.Width < 1 || cfg.Height < 1 || cfg.Width > designImageMax || cfg.Height > designImageMax {
		return "", bad
	}
	if kind == "data:image/webp" {
		if _, err := webp.Decode(bytes.NewReader(data)); err != nil {
			return "", bad
		}
	} else {
		img, err := png.Decode(bytes.NewReader(data))
		if err != nil {
			return "", bad
		}
		if data, err = compactPNG(img); err != nil {
			return "", bad
		}
	}
	encoded := kind + ";base64," + base64.StdEncoding.EncodeToString(data)
	if len(encoded) > designImageBytes {
		return "", bad
	}
	return encoded, nil
}

// compactPNG codifica con la mayor compresión y, si la imagen tiene 256 colores o menos (contando la transparencia),
// con paleta: mismos píxeles, bastante menos espacio.
func compactPNG(img image.Image) ([]byte, error) {
	enc := png.Encoder{CompressionLevel: png.BestCompression}
	b := img.Bounds()
	index := map[color.NRGBA]uint8{}
	pal := color.Palette{}
	paletted := image.NewPaletted(b, nil)
	for y := b.Min.Y; y < b.Max.Y && pal != nil; y++ {
		for x := b.Min.X; x < b.Max.X; x++ {
			c := color.NRGBAModel.Convert(img.At(x, y)).(color.NRGBA)
			if c.A == 0 {
				c = color.NRGBA{}
			}
			i, seen := index[c]
			if !seen {
				if len(pal) == 256 {
					pal = nil
					break
				}
				i = uint8(len(pal))
				index[c] = i
				pal = append(pal, c)
			}
			paletted.SetColorIndex(x, y, i)
		}
	}
	var out bytes.Buffer
	if pal != nil {
		paletted.Palette = pal
		if err := enc.Encode(&out, paletted); err != nil {
			return nil, err
		}
		return out.Bytes(), nil
	}
	if err := enc.Encode(&out, img); err != nil {
		return nil, err
	}
	return out.Bytes(), nil
}

// cleanWebP deja solo los bloques de imagen de un WebP (VP8, VP8L, ALPH y VP8X sin las marcas de metadatos)
// y rechaza los animados.
func cleanWebP(data []byte) ([]byte, error) {
	bad := fmt.Errorf("webp inválido")
	if len(data) < 12 || string(data[:4]) != "RIFF" || string(data[8:12]) != "WEBP" {
		return nil, bad
	}
	var body bytes.Buffer
	for rest := data[12:]; len(rest) > 0; {
		if len(rest) < 8 {
			return nil, bad
		}
		id, size := string(rest[:4]), int(binary.LittleEndian.Uint32(rest[4:8]))
		end := 8 + size + size%2
		if size < 0 || end > len(rest) {
			return nil, bad
		}
		chunk := rest[:end]
		switch id {
		case "VP8X":
			if size < 10 || chunk[8]&0x02 != 0 {
				return nil, bad // animado
			}
			chunk = bytes.Clone(chunk)
			chunk[8] &= 0x10 // solo la marca de transparencia
		case "VP8 ", "VP8L", "ALPH":
		case "ANIM", "ANMF":
			return nil, bad
		default:
			chunk = nil // EXIF, XMP, ICCP y cualquier otro
		}
		body.Write(chunk)
		rest = rest[end:]
	}
	out := make([]byte, 12, 12+body.Len())
	copy(out, "RIFF")
	binary.LittleEndian.PutUint32(out[4:8], uint32(4+body.Len()))
	copy(out[8:], "WEBP")
	return append(out, body.Bytes()...), nil
}
