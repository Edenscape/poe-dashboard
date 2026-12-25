package main

import (
	"context"
	"image"
	"image/color"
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
	b := artBits(m, 20, 0x121414)
	at := func(x, y int) [3]byte { p := b[(y*20+x)*4:]; return [3]byte{p[2], p[1], p[0]} }
	if at(3, 10) != [3]byte{255, 0, 0} || at(16, 10) != [3]byte{0x12, 0x14, 0x14} || at(3, 1) != [3]byte{0x12, 0x14, 0x14} {
		t.Error(at(3, 10), at(16, 10), at(3, 1))
	}
}

func TestToastText(t *testing.T) {
	x := toast{Title: strings.Repeat("a", 90), Step: " next\n step ", Text: " two\n lines ", Kind: "good"}.clean()
	if len([]rune(x.Title)) != 60 || x.Step != "next step" || x.Text != "two lines" {
		t.Error(x)
	}
}
