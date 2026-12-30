package main

import (
	_ "embed"
	"image"
	"image/color"
	"image/draw"
	"math"
	"strings"
	"sync"

	"golang.org/x/image/font"
	"golang.org/x/image/font/opentype"
	"golang.org/x/image/math/fixed"
)

// How the answer box looks and where it goes. Drawn here and not by Windows, so it is the dashboard's own type and colours, the same on
// every PC, and can be looked at on any machine (TestBoxLooks writes pictures to POE2_BOX_SHOTS).

// Archivo (SIL Open Font License, ../local/vendor/Archivo-OFL.txt), cut from dashboard/font.css at weights 430 and 620.
var (
	//go:embed font/Archivo-Regular.ttf
	fontRegular []byte
	//go:embed font/Archivo-SemiBold.ttf
	fontSemi []byte
)

const (
	boxMax    = 372 // the widest the card gets, and the narrowest
	boxMin    = 216
	boxPad    = 16
	boxShadow = 26 // room around the card for its shadow
	boxGap    = 26 // from the pointer to the card
	boxReach  = 40 // how far the pointer can move from where the item was copied before the box goes, as in Exiled Exchange 2
	boxTile   = 46
)

var (
	inkMain  = color.NRGBA{245, 244, 242, 255}
	inkSoft  = color.NRGBA{199, 196, 190, 255}
	inkFaint = color.NRGBA{170, 167, 160, 255}
	boxTones = map[string]color.NRGBA{"good": {112, 201, 134, 255}, "bad": {235, 112, 108, 255}, "warn": {234, 178, 90, 255}}
)

var faces struct {
	mu  sync.Mutex
	got map[faceKey]font.Face
}

type faceKey struct {
	semi bool
	px   float64
}

func face(semi bool, px float64) font.Face {
	k := faceKey{semi, px}
	if f := faces.got[k]; f != nil {
		return f
	}
	src := fontRegular
	if semi {
		src = fontSemi
	}
	p, err := opentype.Parse(src)
	if err != nil {
		panic(err) // built in, and drawn by the tests
	}
	f, err := opentype.NewFace(p, &opentype.FaceOptions{Size: px, DPI: 72, Hinting: font.HintingNone})
	if err != nil {
		panic(err)
	}
	if faces.got == nil {
		faces.got = map[faceKey]font.Face{}
	}
	faces.got[k] = f
	return f
}

func textW(f font.Face, s string) float64 { return float64(font.MeasureString(f, s)) / 64 }

// wrapText breaks a text into lines no wider than w.
func wrapText(f font.Face, s string, w float64) []string {
	var out []string
	line := ""
	for _, word := range strings.Fields(s) {
		if next := strings.TrimSpace(line + " " + word); line == "" || textW(f, next) <= w {
			line = next
		} else {
			out, line = append(out, line), word
		}
	}
	if line != "" {
		out = append(out, line)
	}
	return out
}

// fitText cuts a text that is too wide for one line.
func fitText(f font.Face, s string, w float64) string {
	if textW(f, s) <= w {
		return s
	}
	r := []rune(s)
	for len(r) > 1 && textW(f, strings.TrimSpace(string(r))+"\u2026") > w {
		r = r[:len(r)-1]
	}
	return strings.TrimSpace(string(r)) + "\u2026"
}

// put writes one line with its baseline at y. Light letters on a dark ground come out thin, so they are filled in a little, as browsers do.
func put(dst *image.RGBA, f font.Face, s string, x, y float64, c color.NRGBA) {
	b, _ := font.BoundString(f, s)
	r := image.Rect(int(x)+b.Min.X.Floor()-1, int(y)+b.Min.Y.Floor()-1, int(x)+b.Max.X.Ceil()+2, int(y)+b.Max.Y.Ceil()+2)
	m := image.NewAlpha(r)
	d := font.Drawer{Dst: m, Src: image.Opaque, Face: f, Dot: fixed.Point26_6{X: fixed.Int26_6(x * 64), Y: fixed.Int26_6(math.Round(y) * 64)}}
	d.DrawString(s)
	for i, a := range m.Pix {
		m.Pix[i] = uint8(255*math.Pow(float64(a)/255, 0.82) + 0.5)
	}
	draw.DrawMask(dst, r, image.NewUniform(c), image.Point{}, m, r.Min, draw.Over)
}

// away is how far a point is outside a rounded rectangle (below zero inside it).
func away(px, py, x, y, w, h, r float64) float64 {
	dx, dy := math.Abs(px-x-w/2)-w/2+r, math.Abs(py-y-h/2)-h/2+r
	return math.Hypot(max(dx, 0), max(dy, 0)) + min(max(dx, dy), 0) - r
}

// round fills a rounded rectangle, or only its edge when edge is above zero.
func round(dst *image.RGBA, x, y, w, h, r, edge float64, c color.NRGBA) {
	for py := int(y) - 1; py <= int(y+h)+1; py++ {
		for px := int(x) - 1; px <= int(x+w)+1; px++ {
			d := away(float64(px)+0.5, float64(py)+0.5, x, y, w, h, r)
			a := min(1, max(0, 0.5-d))
			if edge > 0 {
				a *= min(1, max(0, d+edge+0.5))
			}
			if a > 0 {
				blend(dst, px, py, c, a)
			}
		}
	}
}

func blend(dst *image.RGBA, x, y int, c color.NRGBA, a float64) {
	if !(image.Point{X: x, Y: y}).In(dst.Rect) {
		return
	}
	a *= float64(c.A) / 255
	p := dst.Pix[dst.PixOffset(x, y):]
	for i, v := range [4]uint8{c.R, c.G, c.B, 255} {
		p[i] = uint8(float64(v)*a + float64(p[i])*(1-a) + 0.5)
	}
}

func tint(c color.NRGBA, a uint8) color.NRGBA { c.A = a; return c }

// drawBox draws an answer at a scale (1 is 96 dpi), see-through around the card. The card starts boxShadow in from each side.
func drawBox(t toast, s float64) *image.RGBA {
	faces.mu.Lock() // a font face is not for two threads at once
	defer faces.mu.Unlock()
	small, semi, name := face(false, 13*s), face(true, 12.5*s), face(true, 16*s)
	pad, lh := boxPad*s, 18*s
	call, item, two := strings.Cut(t.Title, ": ")
	if !two {
		call, item = "", t.Title
	}
	tone, ok := boxTones[t.Kind]
	if !ok {
		tone = inkSoft
	}
	pillW := 0.0
	if call != "" {
		pillW = textW(semi, call) + 18*s
	}
	artW := 0.0
	for range t.art {
		artW += (boxTile + 6) * s
	}
	if artW > 0 {
		artW += 6 * s
	}
	// as wide as what it has to say, within limits
	in := max(pillW+8*s+textW(small, item), artW+max(textW(name, t.Step), textW(small, t.Add)), min(textW(small, t.Text), (boxMax-2*boxPad)*s), textW(semi, t.Yours), min(textW(small, t.Gain), (boxMax-2*boxPad)*s))
	in = math.Ceil(min((boxMax-2*boxPad)*s, max((boxMin-2*boxPad)*s, in)))

	step, add, text := wrapText(name, t.Step, in-artW), wrapText(small, t.Add, in-artW), wrapText(small, t.Text, in)
	yours, gain := wrapText(semi, t.Yours, in), wrapText(small, t.Gain, in)
	nameH := 21 * s
	words := float64(len(step))*nameH + float64(len(add))*lh
	mid := words
	if artW > 0 {
		mid = max(mid, boxTile*s)
	}
	h := pad + 22*s
	if mid > 0 {
		h += 13*s + mid
	}
	if len(text) > 0 {
		h += 11*s + float64(len(text))*lh
		if mid > 0 {
			h += 10 * s // around the rule
		}
	}
	if len(yours) > 0 {
		h += 22*s + float64(len(yours)+len(gain))*lh // a rule above it, with room on both sides
	}
	h = math.Ceil(h + pad - 3*s)
	w, m := in+2*pad, math.Round(boxShadow*s)
	dst := image.NewRGBA(image.Rect(0, 0, int(w+2*m), int(h+2*m)))

	// a soft shadow, the card, its edge
	for y := range dst.Rect.Dy() {
		for x := range dst.Rect.Dx() {
			d := away(float64(x)+0.5, float64(y)+0.5-5*s, m, m, w, h, 14*s) / (20 * s)
			if v := 1 - max(0, d); v > 0 {
				dst.Pix[dst.PixOffset(x, y)+3] = uint8(120 * v * v)
			}
		}
	}
	round(dst, m, m, w, h, 14*s, 0, color.NRGBA{18, 18, 17, 250})
	round(dst, m, m, w, h, 14*s, max(1, s), color.NRGBA{255, 255, 255, 34})

	x, y := m+pad, m+pad
	if call != "" {
		round(dst, x, y, pillW, 22*s, 11*s, 0, tint(tone, 36))
		put(dst, semi, call, x+9*s, y+15.5*s, tone)
		put(dst, small, fitText(small, item, in-pillW-8*s), x+pillW+8*s, y+15.5*s, inkSoft)
	} else {
		put(dst, semi, fitText(semi, item, in), x, y+15.5*s, inkMain)
	}
	y += 22 * s
	if mid > 0 {
		y += 13 * s
		ax := x
		for _, a := range t.art {
			round(dst, ax, y, boxTile*s, boxTile*s, 10*s, 0, color.NRGBA{255, 255, 255, 14})
			n := int(38 * s)
			o := image.Pt(int(ax+(boxTile*s-float64(n))/2+0.5), int(y+(boxTile*s-float64(n))/2+0.5))
			draw.Draw(dst, image.Rectangle{Min: o, Max: o.Add(image.Pt(n, n))}, artFit(a, n), image.Point{}, draw.Over)
			ax += (boxTile + 6) * s
		}
		ty := y + (mid-words)/2
		for _, l := range step {
			put(dst, name, l, x+artW, ty+16*s, inkMain)
			ty += nameH
		}
		for _, l := range add {
			put(dst, small, l, x+artW, ty+13.5*s, inkSoft)
			ty += lh
		}
		y += mid
	}
	if len(text) > 0 {
		if mid > 0 {
			y += 11 * s
			round(dst, x, math.Round(y), in, max(1, math.Floor(s)), 0, 0, color.NRGBA{255, 255, 255, 24})
			y += 10 * s
		} else {
			y += 11 * s
		}
		c := inkSoft
		if mid > 0 {
			c = inkFaint
		}
		for _, l := range text {
			put(dst, small, l, x, y+13.5*s, c)
			y += lh
		}
	}
	if len(yours) > 0 {
		y += 12 * s
		round(dst, x, math.Round(y), in, max(1, math.Floor(s)), 0, 0, color.NRGBA{255, 255, 255, 24})
		y += 10 * s
		c, ok := boxTones[t.Tone]
		if !ok {
			c = inkMain
		}
		for _, l := range yours {
			put(dst, semi, l, x, y+13.5*s, c)
			y += lh
		}
		for _, l := range gain {
			put(dst, small, l, x, y+13.5*s, inkSoft)
			y += lh
		}
	}
	return dst
}

// boxAt puts a card of w by h beside the pointer: below it to the right, on the other side where the screen (l, t, r, b) ends, and always whole.
func boxAt(px, py, w, h, gap, l, t, r, b int) (int, int) {
	x, y := px+gap, py+gap
	if x+w > r-8 {
		x = px - gap - w
	}
	if y+h > b-8 {
		y = py - gap - h
	}
	return max(l+8, min(x, r-8-w)), max(t+8, min(y, b-8-h))
}

// boxOn: is the pointer (px, py) still on the item copied at (x, y), give or take reach, or on the card (l, t, r, b)? The box goes once it is on neither.
func boxOn(px, py, x, y, reach, l, t, r, b int) bool {
	dx, dy := px-x, py-y
	return dx*dx+dy*dy <= reach*reach || (px >= l && px < r && py >= t && py < b)
}
