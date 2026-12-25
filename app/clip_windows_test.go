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

func TestRealToast(t *testing.T) {
	const currency = "https://repoe-fork.github.io/poe2/Art/2DItems/Currency/"
	pics := art.all([]string{currency + "CurrencyAddModToRare.png", currency + "Omens/VoodooOmens1Yellow.png"}, 20*time.Second)
	t.Log("pictures: ", len(pics))
	showToast(toast{Title: "Craft, small profit: Dire Loop", Step: "Greater Exalted Orb", Add: "With Omen of Greater Exaltation", Text: "19% to hit, 12 ex. About +5.7 c on average.", Kind: "good", art: pics})
	time.Sleep(500 * time.Millisecond)
	box.mu.Lock()
	w := box.wnd
	box.mu.Unlock()
	vis, _, _ := user32.NewProc("IsWindowVisible").Call(w)
	if w == 0 || vis == 0 {
		t.Fatal("the answer box did not show")
	}
	fg, _, _ := getForeground.Call()
	if fg == w {
		t.Fatal("the answer box took the focus")
	}
	tall := wndHeight(w)
	time.Sleep(3 * time.Second) // long enough for the workflow to photograph it
	showToast(toast{Title: "Craft: Doom Shell", Step: "Preserved Rib", Text: "Adds one hidden mod. One per item. 22% to hit, 7.9 ex. About +11 c on average.", Kind: "good", art: art.all([]string{currency + "Abyss/PreservedRibs.png"}, 20*time.Second)})
	time.Sleep(1500 * time.Millisecond)
	showToast(toast{Title: "Vendor: Dread Loop", Text: "No craft on it pays, and it is worth too little to sell.", Kind: "bad"})
	time.Sleep(1500 * time.Millisecond)
	if low := wndHeight(w); low >= tall || low < 40 {
		t.Fatal("the box did not fit its text: ", tall, low)
	}
}

func wndHeight(w uintptr) int32 {
	var r rect
	_, _, _ = user32.NewProc("GetWindowRect").Call(w, uintptr(unsafe.Pointer(&r)))
	return r.B - r.T
}
