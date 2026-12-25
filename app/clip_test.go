package main

import (
	"context"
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

func TestToastText(t *testing.T) {
	x := toast{strings.Repeat("a", 90), " next\n step ", " two\n lines ", "good"}.clean()
	if len([]rune(x.Title)) != 60 || x.Step != "next step" || x.Text != "two lines" {
		t.Error(x)
	}
}
