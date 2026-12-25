//go:build windows

package main

import (
	"os/exec"
	"strings"
	"testing"
	"time"
	"unsafe"
)

// Runs on the release workflow's Windows machine: a real clipboard and a real window.
func TestRealClipboard(t *testing.T) {
	c := newClipWatch()
	c.set(true)
	defer c.set(false)
	set := func(s string) {
		if b, err := exec.Command("powershell", "-NoProfile", "-Command", "Set-Clipboard -Value $env:CLIPTEXT").CombinedOutput(); err != nil {
			t.Skip("no clipboard here: ", err, string(b))
		}
	}
	t.Setenv("CLIPTEXT", "not an item")
	set("")
	t.Setenv("CLIPTEXT", "Item Class: Rings\nRarity: Rare\nDire Loop\nGold Ring")
	set("")
	r := c.after(t.Context(), 0, 5*time.Second).(M)["items"].([]clipItem)
	if len(r) != 1 || !strings.Contains(r[0].Text, "Gold Ring") {
		t.Fatal(r)
	}
}

// A tool's shortcut (Ctrl+D) that copies the item itself is not the player copying it.
func TestRealKeys(t *testing.T) {
	watchKeys(true)
	defer watchKeys(false)
	defer keys.tools.Store(false)
	if keys.thread == 0 {
		t.Fatal("the keys are not watched")
	}
	tap := func(k uintptr) {
		for _, up := range []uintptr{0, 2} {
			_, _, _ = user32.NewProc("keybd_event").Call(k, 0, up, 0)
		}
		time.Sleep(150 * time.Millisecond)
	}
	const f13, c = 0x7C, 'C'
	tap(f13) // pressed by a program: passed over
	if keys.other.Load() != 0 || !copiedByHand() {
		t.Fatal("a key pressed by a program counted")
	}
	keys.tools.Store(true) // from here they stand in for the player's own
	tap(f13)
	keys.tools.Store(false)
	tap(c) // the tool copying
	if copiedByHand() {
		t.Fatal("a tool's copy counted as the player's")
	}
	keys.tools.Store(true)
	tap(c)
	if !copiedByHand() {
		t.Fatal("the player's own copy did not count")
	}
}

func TestRealToast(t *testing.T) {
	const currency = "https://repoe-fork.github.io/poe2/Art/2DItems/Currency/"
	pics := art.all([]string{currency + "CurrencyAddModToRare.png", currency + "Omens/VoodooOmens1Yellow.png"}, 20*time.Second)
	t.Log("pictures: ", len(pics))
	move := func(x, y uintptr) { _, _, _ = user32.NewProc("SetCursorPos").Call(x, y); markCopy() }
	near := func(w uintptr) { // the card is beside the pointer, and whole on the screen
		var r rect
		_, _, _ = user32.NewProc("GetWindowRect").Call(w, uintptr(unsafe.Pointer(&r)))
		p := cursorAt()
		dx, dy := max(r.L-p.X, p.X-r.R, 0), max(r.T-p.Y, p.Y-r.B, 0)
		t.Log("pointer ", p, " box ", r)
		if dx > 40 || dy > 40 || r.L < -40 || r.T < -40 {
			t.Fatal("the box is not beside the pointer")
		}
	}
	move(300, 200)
	showToast(toast{Title: "Craft: Dire Loop", Step: "Greater Exalted Orb", Add: "With Omen of Greater Exaltation", Text: "19% to hit, 12 ex. About +5.7 c on average.", Kind: "good", art: pics})
	time.Sleep(500 * time.Millisecond)
	box.mu.Lock()
	w := box.wnd
	box.mu.Unlock()
	vis, _, _ := user32.NewProc("IsWindowVisible").Call(w)
	if w == 0 || vis == 0 {
		t.Fatal("the answer box did not show")
	}
	near(w)
	fg, _, _ := getForeground.Call()
	if fg == w {
		t.Fatal("the answer box took the focus")
	}
	tall := wndHeight(w)
	time.Sleep(3 * time.Second) // long enough for the workflow to photograph it
	sw, _, _ := user32.NewProc("GetSystemMetrics").Call(0)
	sh, _, _ := user32.NewProc("GetSystemMetrics").Call(1)
	move(sw-20, sh-20) // in the corner: up and to the left of it
	showToast(toast{Title: "Craft: Doom Shell", Step: "Preserved Rib", Text: "Adds one hidden mod. One per item. 22% to hit, 7.9 ex. About +11 c on average.", Kind: "good", art: art.all([]string{currency + "Abyss/PreservedRibs.png"}, 20*time.Second)})
	time.Sleep(1500 * time.Millisecond)
	near(w)
	move(600, 300)
	showToast(toast{Title: "Vendor: Dread Loop", Text: "No craft on it pays, and it is worth too little to sell.", Kind: "bad"})
	time.Sleep(1500 * time.Millisecond)
	if low := wndHeight(w); low >= tall || low < 40 {
		t.Fatal("the box did not fit its text: ", tall, low)
	}
	near(w)
	time.Sleep(time.Second)
	_, _, _ = user32.NewProc("SetCursorPos").Call(660, 350) // onto it: almost clear, to see what is under it
	time.Sleep(time.Second)
	shown := func() bool { vis, _, _ := user32.NewProc("IsWindowVisible").Call(w); return vis != 0 }
	if !shown() {
		t.Fatal("the answer box went while the pointer was on it")
	}
	_, _, _ = user32.NewProc("SetCursorPos").Call(200, 600) // off it, and off the item: it goes at once
	time.Sleep(700 * time.Millisecond)
	if shown() {
		t.Fatal("the answer box stayed after the pointer left")
	}
	move(600, 300)
	showToast(toast{Title: "Dread Loop", Text: "Working it out", Kind: "wait"})
	time.Sleep(500 * time.Millisecond)
	_, _, _ = user32.NewProc("SetCursorPos").Call(610, 310) // a nudge on the item is not leaving it
	time.Sleep(500 * time.Millisecond)
	if !shown() {
		t.Fatal("the answer box went while the pointer was still on the item")
	}
	ctrl := func(up uintptr) { _, _, _ = user32.NewProc("keybd_event").Call(0x11, 0, up, 0) }
	ctrl(0)
	_, _, _ = user32.NewProc("SetCursorPos").Call(200, 600)
	time.Sleep(700 * time.Millisecond)
	held := shown()
	ctrl(2)
	if !held {
		t.Fatal("the answer box went while Ctrl was held")
	}
	time.Sleep(700 * time.Millisecond)
	if shown() {
		t.Fatal("the waiting box stayed after the pointer left")
	}
	showToast(toast{Title: "Vendor: Dread Loop", Text: "No craft on it pays, and it is worth too little to sell.", Kind: "bad"})
	time.Sleep(2 * time.Second)
	if !shown() {
		t.Fatal("an answer that came after the pointer left was not shown")
	}
	time.Sleep(6 * time.Second)
	if shown() {
		t.Fatal("the answer box did not go away")
	}
}

func wndHeight(w uintptr) int32 {
	var r rect
	_, _, _ = user32.NewProc("GetWindowRect").Call(w, uintptr(unsafe.Pointer(&r)))
	return r.B - r.T
}
