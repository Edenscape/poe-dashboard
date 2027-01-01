package main

import (
	"context"
	"image"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Items the player copies in game (Ctrl+C or Ctrl+Alt+C on an item) or on the trade site, handed to the page so it can say what
// to do with them. Only while the player has switched it on, and only text that is a Path of Exile item: anything else on the
// clipboard is looked at once here, dropped, and never kept or passed on. Nothing is ever written to the clipboard or sent to the game.
// Price checkers such as Exiled Exchange 2 copy the item themselves when their own shortcut is pressed (Ctrl+D). Those copies are left alone:
// while this is on, two times are kept, when C was last pressed by hand and when any other key was. Which key it was is not kept.

const (
	maxClip  = 8 << 10
	keepClip = 40
)

var (
	itemStartRe = regexp.MustCompile(`^\s*Item Class: `)
	itemRareRe  = regexp.MustCompile(`(?m)^Rarity: `)
)

// ownCopy: did the player copy this, or a tool answering its own shortcut? The time since C, and since any other key, was pressed by hand.
// No key at all (a mouse button set to copy, the trade site's own button) counts as the player's.
func ownCopy(c, other time.Duration) bool {
	return c < 600*time.Millisecond || other > time.Second
}

func isItem(t string) bool {
	return len(t) < maxClip && itemStartRe.MatchString(t) && itemRareRe.MatchString(t)
}

type clipItem struct {
	N    int    `json:"n"`
	Text string `json:"text"`
}

type clipWatch struct {
	mu    sync.Mutex
	stop  chan struct{}
	items []clipItem
	n     int
	wake  chan struct{} // closed when an item arrives
	seq   func() uint32 // changes whenever the clipboard does
	read  func() string // the text on it, or ""
	own   func() bool   // was it the player who copied, not another tool
}

func newClipWatch() *clipWatch {
	return &clipWatch{wake: make(chan struct{}), seq: clipSeq, read: clipText, own: copiedByHand}
}

func (c *clipWatch) set(on bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if on == (c.stop != nil) {
		return
	}
	watchKeys(on)
	if !on {
		close(c.stop)
		c.stop = nil
		return
	}
	c.stop = make(chan struct{})
	go c.run(c.stop, c.seq()) // what was copied before it was switched on is not looked at
}

func (c *clipWatch) run(stop chan struct{}, last uint32) {
	t := time.NewTicker(200 * time.Millisecond)
	defer t.Stop()
	for {
		select {
		case <-stop:
			return
		case <-t.C:
		}
		if s := c.seq(); s != last {
			last = s
			if text := c.read(); isItem(text) && c.own() {
				markCopy()
				c.add(strings.ReplaceAll(text, "\r\n", "\n"))
			}
		}
	}
}

func (c *clipWatch) add(text string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.n++
	c.items = append(c.items, clipItem{c.n, text})
	if len(c.items) > keepClip {
		c.items = c.items[len(c.items)-keepClip:]
	}
	close(c.wake)
	c.wake = make(chan struct{})
}

// after waits (up to wait) for items newer than n. n < 0 asks only for the current number.
func (c *clipWatch) after(ctx context.Context, n int, wait time.Duration) any {
	t := time.NewTimer(wait)
	defer t.Stop()
	for {
		c.mu.Lock()
		out, last, on, wake := []clipItem{}, c.n, c.stop != nil, c.wake
		for _, it := range c.items {
			if n >= 0 && it.N > n {
				out = append(out, it)
			}
		}
		c.mu.Unlock()
		if n < 0 || n > last || len(out) > 0 || !on {
			return M{"on": on, "last": last, "items": out}
		}
		select {
		case <-ctx.Done():
			return M{"on": on, "last": last, "items": out}
		case <-t.C:
			return M{"on": on, "last": last, "items": out}
		case <-wake:
		}
	}
}

// boxKey reads a key as Settings writes it (F6, Ctrl+Shift+B) into Windows' number for it and which of Ctrl, Alt and Shift go with it (1, 2, 4).
// A letter or a digit needs one of them: alone it is typed in chat.
func boxKey(s string) (key, mods uint32) {
	p := strings.Split(s, "+")
	for _, m := range p[:len(p)-1] {
		switch m {
		case "Ctrl":
			mods |= 1
		case "Alt":
			mods |= 2
		case "Shift":
			mods |= 4
		default:
			return 0, 0
		}
	}
	k := p[len(p)-1]
	if len(k) == 1 && mods != 0 && (k[0] >= 'A' && k[0] <= 'Z' || k[0] >= '0' && k[0] <= '9') {
		return uint32(k[0]), mods
	}
	if n, err := strconv.Atoi(strings.TrimPrefix(k, "F")); err == nil && strings.HasPrefix(k, "F") && n >= 1 && n <= 24 {
		return uint32(0x70 + n - 1), mods
	}
	return 0, 0
}

// The answer box: a small window beside the pointer for a few seconds, that never takes the keyboard or the mouse (drawn by clip_draw.go, shown by clip_windows.go).
// Step is the one thing to use next on an item worth crafting, Add what goes with it (an omen), Pics the addresses of their pictures.
// Pills (the base's tier, in its colour) with Best beside them (a better base than a low one), Facts and Good are the item at a glance: its level, DPS and free slots, and its good mods with their tier.
// Odds is the chance and cost of this step, Goal what it is for and when to stop. A list is broken between its parts only.
// Yours is there when the item is worth a look for the player's own character: against which piece, and in Gain by how much (Tone colours it).
// Late: only this line is new. It joins a box that is still up and never brings one back.
type toast struct {
	Title, Step, Add, Text, Kind string
	Yours, Gain, Tone            string
	Best, Odds                   string
	Pills                        []pill
	Facts, Good, Goal            []string
	Late                         bool
	Big                          bool // the player wants it larger
	Stay                         int  // ms it stays whatever the pointer does; 0: until the pointer moves off
	Pics                         []string
	art                          []image.Image
}

// boxCount: what became of the box, for the page's own list of what it saw work (local/seen.js). Counted since the app opened, kept nowhere else, and only what
// Windows says of this one window: whether it lies over the game's own picture, or can be read there, cannot be known from here.
type boxCount struct {
	Shown  int `json:"shown"`  // an answer came up, whole and on the screen
	Edge   int `json:"edge"`   // of those, copied so near an edge that the box had to move to fit
	Big    int `json:"big"`    // of those, in the larger size
	Late   int `json:"late"`   // a late line joined a box that was still up
	Wrong  int `json:"wrong"`  // it should have come up and did not, or not whole
	KeyOff int `json:"keyOff"` // its key took it away
	KeyOn  int `json:"keyOn"`  // its key brought it back
	KeyBad int `json:"keyBad"` // its key was pressed and the box did not follow
}

var boxSaw struct {
	sync.Mutex
	boxCount
}

func sawBox(f func(c *boxCount)) {
	boxSaw.Lock()
	defer boxSaw.Unlock()
	f(&boxSaw.boxCount)
}

func boxCounts() boxCount {
	boxSaw.Lock()
	defer boxSaw.Unlock()
	return boxSaw.boxCount
}

type pill struct{ Text, Tone string }

func (t toast) clean() toast {
	cut := func(s string, n int) string {
		s = strings.Join(strings.Fields(s), " ")
		if r := []rune(s); len(r) > n {
			s = string(r[:n-1]) + "\u2026"
		}
		return s
	}
	t.Title, t.Step, t.Add, t.Text = cut(t.Title, 60), cut(t.Step, 90), cut(t.Add, 120), cut(t.Text, 260)
	t.Yours, t.Gain = cut(t.Yours, 70), cut(t.Gain, 190)
	t.Best, t.Odds = cut(t.Best, 40), cut(t.Odds, 60)
	pills := []pill{}
	for _, p := range t.Pills[:min(len(t.Pills), 2)] {
		pills = append(pills, pill{cut(p.Text, 24), p.Tone})
	}
	t.Pills = pills
	few := func(L []string) []string {
		var out []string
		for _, s := range L[:min(len(L), 6)] {
			if s = cut(s, 80); s != "" {
				out = append(out, s)
			}
		}
		return out
	}
	t.Facts, t.Good, t.Goal = few(t.Facts), few(t.Good), few(t.Goal)
	if t.Stay != 0 {
		t.Stay = min(max(t.Stay, 1000), 60000)
	}
	return t
}
