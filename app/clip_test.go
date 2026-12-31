package main

import (
	"context"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestClipWatch(t *testing.T) {
	var seq atomic.Uint32
	var text atomic.Value
	text.Store("Item Class: Rings\nRarity: Rare\nbefore it was on")
	c := newClipWatch()
	c.seq, c.read = seq.Load, func() string { return text.Load().(string) }
	copyText := func(s string) { text.Store(s); seq.Add(1) }
	ctx := context.Background()
	get := func(n int, w time.Duration) M { return c.after(ctx, n, w).(M) }
	if r := get(0, time.Second); r["on"] != false || r["last"] != 0 {
		t.Fatal(r)
	}
	c.set(true)
	c.set(true)
	copyText("my password")
	if r := get(0, 600*time.Millisecond); len(r["items"].([]clipItem)) != 0 || r["on"] != true {
		t.Fatal("something that is not an item was kept", r)
	}
	go func() { time.Sleep(100 * time.Millisecond); copyText("Item Class: Rings\r\nRarity: Rare\r\nDire Loop") }()
	r := get(0, 3*time.Second)["items"].([]clipItem)
	if len(r) != 1 || r[0].N != 1 || r[0].Text != "Item Class: Rings\nRarity: Rare\nDire Loop" {
		t.Fatal(r)
	}
	if get(1, 50*time.Millisecond)["last"] != 1 {
		t.Fatal("the count moved")
	}
	c.own = func() bool { return false } // a price checker copied it
	copyText("Item Class: Amulets\nRarity: Rare")
	if len(get(1, 600*time.Millisecond)["items"].([]clipItem)) != 0 {
		t.Fatal("another tool's copy was taken up")
	}
	c.set(false)
	copyText("Item Class: Belts\nRarity: Rare")
	time.Sleep(500 * time.Millisecond)
	if x := get(-1, 0); x["last"] != 1 || x["on"] != false {
		t.Fatal("it went on watching", x)
	}
}

func TestIsItem(t *testing.T) {
	for in, want := range map[string]bool{
		"Item Class: Rings\nRarity: Rare\n": true,
		"hello":                             false,
		"Rarity: Rare\nItem Class: Rings":   false,
		"Item Class: Rings":                 false,
		"Item Class: Rings\nRarity: Rare\n" + strings.Repeat("x", 9000): false,
	} {
		if isItem(in) != want {
			t.Errorf("%.40q", in)
		}
	}
}

func TestArt(t *testing.T) {
	for u, want := range map[string]bool{
		"https://repoe-fork.github.io/poe2/Art/2DItems/Currency/CurrencyAddModToRare.png": true,
		"https://repoe-fork.github.io/poe2/Art/../../x.png?y":                             false,
		"http://127.0.0.1/Art/x.png":                                                      false,
	} {
		if artRe.MatchString(u) != want {
			t.Error(u)
		}
	}
	m := image.NewNRGBA(image.Rect(0, 0, 80, 40)) // twice as wide as tall, red on the left half, see-through on the right
	for y := range 40 {
		for x := range 40 {
			m.Set(x, y, color.NRGBA{255, 0, 0, 255})
		}
	}
	b := artFit(m, 20)
	if b.RGBAAt(3, 10) != (color.RGBA{255, 0, 0, 255}) || b.RGBAAt(16, 10).A != 0 || b.RGBAAt(3, 1).A != 0 {
		t.Error(b.RGBAAt(3, 10), b.RGBAAt(16, 10), b.RGBAAt(3, 1))
	}
}

func TestBoxPlace(t *testing.T) {
	for _, c := range [][6]int{ // pointer, then where the card has to be on a 1920 by 1080 screen
		{500, 400, 526, 426},
		{1800, 400, 1800 - 26 - 300, 426}, // at the right edge: left of the pointer
		{500, 1000, 526, 1000 - 26 - 150}, // at the bottom: above it
		{1919, 1079, 1919 - 326, 1079 - 176},
		{-50, -50, 8, 8}, // off the screen: on it all the same
	} {
		if x, y := boxAt(c[0], c[1], 300, 150, 26, 0, 0, 1920, 1080); x != c[2] || y != c[3] {
			t.Error(c, x, y)
		}
	}
	if x, y := boxAt(-1900, 50, 300, 150, 26, -1920, 0, 0, 1080); x != -1874 || y != 76 { // a second screen on the left
		t.Error(x, y)
	}
}

// Every kind of answer, at the usual screen scales. With POE2_BOX_SHOTS set, also saved as pictures to look at.
func TestBoxLooks(t *testing.T) {
	const currency = "https://repoe-fork.github.io/poe2/Art/2DItems/Currency/"
	dir := os.Getenv("POE2_BOX_SHOTS")
	var orb, omen, rib []image.Image
	if dir != "" {
		orb, omen = art.all([]string{currency + "CurrencyAddModToRare.png"}, 20*time.Second), art.all([]string{currency + "Omens/VoodooOmens1Yellow.png"}, 20*time.Second)
		rib = art.all([]string{currency + "Abyss/PreservedRibs.png"}, 20*time.Second)
	}
	for name, b := range map[string]toast{
		"craft":   {Title: "Craft: Dread Loop", Step: "Greater Exalted Orb", Add: "With Omen of Greater Exaltation", Text: "49% with this one, 79% by the end, 2.4 c. It already has 3 good mods.", Kind: "good", art: append(append([]image.Image{}, orb...), omen...)},
		"gamble":  {Title: "Cheap gamble: Doom Shell of the Long Name", Step: "Preserved Collarbone", Text: "Adds one hidden mod. One per item. 21% with this one, 28% by the end, 5.3 c. The profit is too small to be sure of. Or sell it: worth under a divine.", Kind: "warn", art: rib},
		"vendor":  {Title: "Vendor: Dread Loop", Text: "No craft on it pays, and it is worth too little to sell.", Kind: "bad"},
		"wait":    {Title: "Working it out: Dread Loop", Text: "Checking whether a craft on it pays.", Kind: "wait"},
		"price":   {Title: "Still there: Dread Loop, Iron Ring", Text: "5 days at 3 div. Try about 1.5 div.", Kind: "warn"},
		"noart":   {Title: "Craft: Dread Loop", Step: "Omen of Sinistral Exaltation, then an Exalted Orb", Text: "12%, 3 c.", Kind: "good"},
		"yours":   {Title: "Vendor: Dread Loop", Text: "No craft on it pays, and it is worth too little to sell.", Kind: "bad", Yours: "Better than your Ring 2", Gain: "+6.2% boss DPS, +2.1% EHP. Measured.", Tone: "good"},
		"both":    {Title: "Craft: Dread Loop", Step: "Greater Exalted Orb", Add: "With Omen of Greater Exaltation", Text: "49% with this one, 2.4 c. It already has 3 good mods.", Kind: "good", Yours: "Stronger than your Ring 2, with a catch", Gain: "+16% boss DPS, \u22121.4% EHP. Fire resistance falls below 75%: 61%. Estimate, measuring it now.", Tone: "warn", art: orb},
		"waiting": {Title: "Working it out: Dread Loop", Text: "Checking whether a craft on it pays.", Kind: "wait", Yours: "May be better than your Body Armour", Gain: "+12% EHP. Estimate.", Tone: "good"},
		"plain":   {Title: "Dread Loop"},
		"nothing": {},
	} {
		for _, s := range []float64{1, 1.5} {
			m := drawBox(b.clean(), s)
			if w := float64(m.Rect.Dx()) / s; w < boxMin || w > boxMax+2*boxShadow+3 || m.RGBAAt(0, 0).A > 3 || m.RGBAAt(m.Rect.Dx()/2, int((boxShadow+6)*s)).A < 240 {
				t.Error(name, s, m.Rect, m.RGBAAt(0, 0))
			}
			if dir != "" {
				f, err := os.Create(filepath.Join(dir, fmt.Sprintf("%s-%v.png", name, s)))
				if err != nil {
					t.Fatal(err)
				}
				_ = png.Encode(f, m)
				_ = f.Close()
			}
		}
	}
}

func TestToastText(t *testing.T) {
	x := toast{Title: strings.Repeat("a", 90), Step: " next\n step ", Text: " two\n lines ", Kind: "good"}.clean()
	if len([]rune(x.Title)) != 60 || x.Step != "next step" || x.Text != "two lines" {
		t.Error(x)
	}
}

func TestBoxOn(t *testing.T) {
	for _, c := range []struct {
		px, py int
		on     bool
	}{{500, 500, true}, {540, 530, true}, {600, 520, true}, {570, 500, false}, {400, 500, false}, {700, 560, true}, {900, 560, false}} {
		if got := boxOn(c.px, c.py, 500, 500, 64, 580, 510, 800, 600); got != c.on {
			t.Error(c, got)
		}
	}
}

func TestOwnCopy(t *testing.T) {
	const ms, long = time.Millisecond, time.Hour
	for _, c := range []struct {
		c, other time.Duration
		own      bool
	}{{50 * ms, long, true}, {200 * ms, 30 * ms, true}, {long, 100 * ms, false}, {2000 * ms, 300 * ms, false}, {long, long, true}} {
		if ownCopy(c.c, c.other) != c.own {
			t.Error(c)
		}
	}
}

func TestBoxKey(t *testing.T) {
	for s, want := range map[string][2]uint32{"F6": {0x75, 0}, "Ctrl+Shift+B": {'B', 5}, "Alt+1": {'1', 2}, "F24": {0x87, 0}, "B": {0, 0}, "": {0, 0}, "F25": {0, 0}, "Win+B": {0, 0}, "Fx": {0, 0}} {
		if k, m := boxKey(s); k != want[0] || m != want[1] {
			t.Errorf("%q: %x %d", s, k, m)
		}
	}
}
