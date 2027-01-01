//go:build windows

package main

import (
	"runtime"
	"sync"
	"sync/atomic"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	kernel32       = windows.NewLazySystemDLL("kernel32.dll")
	gdi32          = windows.NewLazySystemDLL("gdi32.dll")
	getClipSeq     = user32.NewProc("GetClipboardSequenceNumber")
	hasClipFormat  = user32.NewProc("IsClipboardFormatAvailable")
	openClip       = user32.NewProc("OpenClipboard")
	closeClip      = user32.NewProc("CloseClipboard")
	getClipData    = user32.NewProc("GetClipboardData")
	globalLock     = kernel32.NewProc("GlobalLock")
	globalUnlock   = kernel32.NewProc("GlobalUnlock")
	globalSize     = kernel32.NewProc("GlobalSize")
	getModule      = kernel32.NewProc("GetModuleHandleW")
	registerClass  = user32.NewProc("RegisterClassExW")
	createWindow   = user32.NewProc("CreateWindowExW")
	defWindowProc  = user32.NewProc("DefWindowProcW")
	getMessage     = user32.NewProc("GetMessageW")
	dispatchMsg    = user32.NewProc("DispatchMessageW")
	postMessage    = user32.NewProc("PostMessageW")
	setTimer       = user32.NewProc("SetTimer")
	killTimer      = user32.NewProc("KillTimer")
	isVisible      = user32.NewProc("IsWindowVisible")
	windowRect     = user32.NewProc("GetWindowRect")
	setWindowPos   = user32.NewProc("SetWindowPos")
	getMonitorInfo = user32.NewProc("GetMonitorInfoW")
	selectObject   = gdi32.NewProc("SelectObject")
	deleteObject   = gdi32.NewProc("DeleteObject")
	getForeground  = user32.NewProc("GetForegroundWindow")
	getCursor      = user32.NewProc("GetCursorPos")
	keyHook        = user32.NewProc("SetWindowsHookExW")
	keyUnhook      = user32.NewProc("UnhookWindowsHookEx")
	keyNext        = user32.NewProc("CallNextHookEx")
	postThread     = user32.NewProc("PostThreadMessageW")
	keyState       = user32.NewProc("GetAsyncKeyState")
	monitorAt      = user32.NewProc("MonitorFromPoint")
	dpiOf          = windows.NewLazySystemDLL("shcore.dll").NewProc("GetDpiForMonitor")
	updateLayered  = user32.NewProc("UpdateLayeredWindow")
	createDC       = gdi32.NewProc("CreateCompatibleDC")
	deleteDC       = gdi32.NewProc("DeleteDC")
	createDIB      = gdi32.NewProc("CreateDIBSection")
	getDC          = user32.NewProc("GetDC")
	releaseDC      = user32.NewProc("ReleaseDC")
)

func clipSeq() uint32 { r, _, _ := getClipSeq.Call(); return uint32(r) }

func clipText() string {
	const unicodeText = 13
	if ok, _, _ := hasClipFormat.Call(unicodeText); ok == 0 {
		return ""
	}
	// the clipboard is opened and closed by the same thread, and another program may be holding it for a moment
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	open := false
	for i := 0; i < 10 && !open; i++ {
		r, _, _ := openClip.Call(0)
		if open = r != 0; !open {
			time.Sleep(20 * time.Millisecond)
		}
	}
	if !open {
		return ""
	}
	defer func() { _, _, _ = closeClip.Call() }()
	h, _, _ := getClipData.Call(unicodeText)
	if h == 0 {
		return ""
	}
	n, _, _ := globalSize.Call(h)
	if n < 2 || n > 2*maxClip { // an item is short; a long text is not read at all
		return ""
	}
	p, _, _ := globalLock.Call(h)
	if p == 0 {
		return ""
	}
	defer func() { _, _, _ = globalUnlock.Call(h) }()
	b := make([]uint16, n/2)
	copy(b, unsafe.Slice((*uint16)(asPtr(p)), n/2))
	return windows.UTF16ToString(b)
}

/* ---------- who copied it: the player, or a tool's own shortcut (see clip.go) ---------- */

type keyEvent struct {
	Key, Scan, Flags, Time uint32
	Extra                  uintptr
}

var keys struct {
	c, other atomic.Int64  // when, in Unix nanoseconds
	box      atomic.Uint64 // the box's own key: Windows' number for it, and above that Ctrl, Alt and Shift as 1, 2 and 4. 0: none
	tools    atomic.Bool   // tests only: count keys pressed by a program too
	proc     uintptr
	once     sync.Once
	mu       sync.Mutex
	thread   uint32
}

func watchKeys(on bool) {
	keys.mu.Lock()
	defer keys.mu.Unlock()
	if on == (keys.thread != 0) {
		return
	}
	if !on {
		_, _, _ = postThread.Call(uintptr(keys.thread), 0x0012 /* WM_QUIT */, 0, 0)
		keys.thread = 0
		return
	}
	keys.once.Do(func() { keys.proc = windows.NewCallback(keySeen) })
	up := make(chan uint32)
	go func() { // Windows calls the hook on the thread that set it, which has to be reading messages
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()
		inst, _, _ := getModule.Call(0)
		h, _, _ := keyHook.Call(13 /* WH_KEYBOARD_LL */, keys.proc, inst, 0)
		if h == 0 { // every copy counts, then
			up <- 0
			return
		}
		defer func() { _, _, _ = keyUnhook.Call(h) }()
		up <- windows.GetCurrentThreadId()
		var m winMsg
		for {
			if r, _, _ := getMessage.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0); int32(r) <= 0 {
				return
			}
		}
	}()
	keys.thread = <-up
}

// setBoxKey: the key that hides the box or brings the last answer back. It is only looked at, never taken from the game.
func setBoxKey(s string) {
	k, m := boxKey(s)
	keys.box.Store(uint64(k) | uint64(m)<<32)
}

func modsDown() uint32 {
	var m uint32
	for i, k := range [3]uintptr{0x11, 0x12, 0x10} {
		if r, _, _ := keyState.Call(k); r&0x8000 != 0 {
			m |= 1 << i
		}
	}
	return m
}

// keySeen notes only the time, and whether it was C or the box's own key. Windows marks what a program pressed; that is passed over, and so are Ctrl, Shift, Alt and Win.
func keySeen(code, msg, at uintptr) uintptr {
	if int32(code) >= 0 && (msg == 0x0100 || msg == 0x0104) {
		k := (*keyEvent)(asPtr(at))
		mod := (k.Key >= 0x10 && k.Key <= 0x12) || (k.Key >= 0xA0 && k.Key <= 0xA5) || k.Key == 0x5B || k.Key == 0x5C
		if want := keys.box.Load(); want != 0 && uint32(want) == k.Key && (k.Flags&0x10 == 0 || keys.tools.Load()) && uint32(want>>32) == modsDown() {
			box.mu.Lock()
			w := box.wnd
			box.mu.Unlock()
			if w != 0 { // no answer yet: nothing to show
				_, _, _ = postMessage.Call(w, wmKey, 0, 0)
			}
		} else if !mod && (k.Flags&0x10 == 0 || keys.tools.Load()) {
			if k.Key == 'C' {
				keys.c.Store(time.Now().UnixNano())
			} else {
				keys.other.Store(time.Now().UnixNano())
			}
		}
	}
	r, _, _ := keyNext.Call(0, code, msg, at)
	return r
}

func copiedByHand() bool {
	now := time.Now().UnixNano()
	return ownCopy(time.Duration(now-keys.c.Load()), time.Duration(now-keys.other.Load()))
}

/* ---------- the answer box ---------- */

type point struct{ X, Y int32 }
type rect struct{ L, T, R, B int32 }
type wndClass struct {
	Size, Style                        uint32
	Proc                               uintptr
	ClsExtra, WndExtra                 int32
	Instance, Icon, Cursor, Background uintptr
	MenuName, ClassName                *uint16
	IconSm                             uintptr
}
type winMsg struct {
	Wnd            uintptr
	Message        uint32
	WParam, LParam uintptr
	Time           uint32
	X, Y           int32
	Private        uint32
}
type monitorInfo struct {
	Size          uint32
	Monitor, Work rect
	Flags         uint32
}

const (
	wmTimer  = 0x0113
	wmShow   = 0x8001 // WM_APP+1
	wmKey    = 0x8002 // the box's own key
	boxStays = 7000   // ms, for an answer that comes when the pointer has already left
	boxReads = 12000  // ms, with a next step to read
	boxWaits = 30000  // ms, while it is being worked out: the answer takes its place

	showLate = 1 // why it is put up (wmShow): a late line, or its own key. 0: an answer
	showKey  = 2

	timerGone = 1 // its time is up
	timerStep = 2 // one step of fading
	timerPeek = 3 // is the pointer on it?
)

var box struct {
	once  sync.Once
	ready chan struct{}
	mu    sync.Mutex // now, at and wnd; the rest belongs to the box's own thread
	wnd   uintptr
	now   toast
	at    point // where the pointer was when the item was copied
	have  bool

	dc, bmp, old uintptr // the drawn box
	pos          point
	size         point
	card         rect // on the screen, without its shadow
	alpha, goal  int  // 0 to 255
	leaving      bool
	up           bool  // on the screen
	spot         point // where the item is, and how far from there still counts as on it
	reach, pad   int
	held         bool // the pointer is on the item or the box: once it moves off, the box goes
	edge, whole  bool // the pointer was so near an edge that the box had to move; all of its card is on that screen
	byKey        bool // its own key took it away: looked at once it has faded
	fixed        bool // it stays for its time instead, wherever the pointer is
}

func cursorAt() point {
	var p point
	_, _, _ = getCursor.Call(uintptr(unsafe.Pointer(&p)))
	return p
}

// markCopy remembers where the player's pointer is: the answer to what was just copied comes up there, also when it takes a few seconds.
func markCopy() {
	p := cursorAt()
	box.mu.Lock()
	box.at, box.have = p, true
	box.mu.Unlock()
}

func showToast(t toast) {
	box.once.Do(func() { box.ready = make(chan struct{}); go boxLoop() })
	<-box.ready
	box.mu.Lock()
	box.now = t.clean()
	w := box.wnd
	box.mu.Unlock()
	if w != 0 {
		late := uintptr(0)
		if t.Late {
			late = showLate
		}
		_, _, _ = postMessage.Call(w, wmShow, late, 0)
	}
}

// boxLoop owns the box: Windows wants a window's messages handled on the thread that made it.
func boxLoop() {
	runtime.LockOSThread()
	inst, _, _ := getModule.Call(0)
	class := ptr("PoE2DashboardAnswer")
	wc := wndClass{Proc: windows.NewCallback(boxProc), Instance: inst, ClassName: class}
	wc.Size = uint32(unsafe.Sizeof(wc))
	_, _, _ = registerClass.Call(uintptr(unsafe.Pointer(&wc)))
	// topmost, no taskbar button, never focused, clicks go through to the game, see-through where nothing is drawn
	const ex = 0x00000008 | 0x00000080 | 0x08000000 | 0x00000020 | 0x00080000
	w, _, _ := createWindow.Call(ex, uintptr(unsafe.Pointer(class)), 0, 0x80000000 /* WS_POPUP */, 0, 0, 10, 10, 0, 0, inst, 0)
	box.mu.Lock()
	box.wnd = w
	box.mu.Unlock()
	close(box.ready)
	if w == 0 {
		return
	}
	var m winMsg
	for {
		r, _, _ := getMessage.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
		if int32(r) <= 0 {
			return
		}
		_, _, _ = dispatchMsg.Call(uintptr(unsafe.Pointer(&m)))
	}
}

func boxProc(w, msg, wp, lp uintptr) uintptr {
	switch {
	case msg == wmShow:
		if wp == showLate && (!box.up || box.leaving) { // the player has moved on: a late line does not bring the box back
			return 0
		}
		box.mu.Lock()
		t := box.now
		box.mu.Unlock()
		if !boxDraw(t) {
			sawBox(func(c *boxCount) { c.Wrong++ })
			return 0
		}
		stays := uintptr(boxStays)
		box.fixed = t.Stay > 0
		if t.Kind == "wait" {
			stays = boxWaits
		} else if box.fixed {
			stays = uintptr(t.Stay)
		} else if t.Step != "" {
			stays = boxReads
		}
		box.leaving, box.up, box.byKey = false, true, false
		box.held = !box.fixed && boxHeld() // an answer that took so long that the pointer has left already stays up for its time
		boxPeek()
		drawn := boxPut(w)
		_, _, _ = setWindowPos.Call(w, ^uintptr(0) /* HWND_TOPMOST */, 0, 0, 0, 0, 0x0001|0x0002|0x0010|0x0040 /* as it is, no focus, show */)
		_, _, _ = setTimer.Call(w, timerGone, stays, 0)
		_, _, _ = setTimer.Call(w, timerStep, 15, 0)
		_, _, _ = setTimer.Call(w, timerPeek, 40, 0)
		boxNote(w, t, wp, drawn)
		return 0
	case msg == wmKey:
		if box.up && !box.leaving {
			boxLeave(w)
			box.byKey = true
			return 0
		}
		box.mu.Lock()
		some := box.now.Title != ""
		box.mu.Unlock()
		if some {
			markCopy()
			_, _, _ = postMessage.Call(w, wmShow, showKey, 0)
		}
		return 0
	case msg == wmTimer && wp == timerGone:
		if box.held { // moving off it is what closes it
			return 0
		}
		boxLeave(w)
		return 0
	case msg == wmTimer && wp == timerPeek:
		if was := box.goal; !box.leaving {
			if on := boxHeld(); on {
				box.held = !box.fixed
			} else if box.held && !ctrlDown() {
				boxLeave(w)
				return 0
			}
			if boxPeek(); box.goal != was {
				_, _, _ = setTimer.Call(w, timerStep, 15, 0)
			}
		}
		return 0
	case msg == wmTimer && wp == timerStep:
		if box.alpha < box.goal {
			box.alpha = min(box.goal, box.alpha+32)
		} else {
			box.alpha = max(box.goal, box.alpha-32)
		}
		boxPut(w)
		if box.alpha == box.goal {
			_, _, _ = killTimer.Call(w, timerStep)
			if box.leaving {
				box.up = false
				_, _, _ = showWindow.Call(w, 0)
				if box.byKey {
					box.byKey = false
					on, _, _ := isVisible.Call(w)
					sawBox(func(c *boxCount) {
						if on == 0 {
							c.KeyOff++
						} else {
							c.KeyBad++
						}
					})
				}
			}
		}
		return 0
	}
	r, _, _ := defWindowProc.Call(w, msg, wp, lp)
	return r
}

// boxNote counts what Windows says of the box right after it was put up: seen, whole on its screen, by its own key. A box that says it is still working is not an answer.
func boxNote(w uintptr, t toast, why uintptr, drawn bool) {
	var r rect
	on, _, _ := isVisible.Call(w)
	ok, _, _ := windowRect.Call(w, uintptr(unsafe.Pointer(&r)))
	up := drawn && box.whole && on != 0 && ok != 0 && r.L == box.pos.X && r.T == box.pos.Y && r.R-r.L == box.size.X && r.B-r.T == box.size.Y
	sawBox(func(c *boxCount) {
		switch {
		case why == showKey && up:
			c.KeyOn++
		case why == showKey:
			c.KeyBad++
		case !up:
			c.Wrong++
		case why == showLate:
			c.Late++
		case t.Kind != "wait":
			c.Shown++
			if box.edge {
				c.Edge++
			}
			if t.Big {
				c.Big++
			}
		}
	})
}

// boxLeave fades the box out.
func boxLeave(w uintptr) {
	_, _, _ = killTimer.Call(w, timerGone)
	_, _, _ = killTimer.Call(w, timerPeek)
	box.leaving, box.goal = true, 0
	_, _, _ = setTimer.Call(w, timerStep, 15, 0)
}

// ctrlDown: held, Ctrl keeps the box up while the pointer moves, as in Exiled Exchange 2.
func ctrlDown() bool { r, _, _ := keyState.Call(0x11); return r&0x8000 != 0 }

// boxHeld: is the pointer still on the copied item, or on the box?
func boxHeld() bool {
	p, c := cursorAt(), box.card
	return boxOn(int(p.X), int(p.Y), int(box.spot.X), int(box.spot.Y), box.reach, int(c.L)-box.pad, int(c.T)-box.pad, int(c.R)+box.pad, int(c.B)+box.pad)
}

// boxPeek lets the player see what is under the box: it goes almost clear while the pointer is on it.
func boxPeek() {
	p, c := cursorAt(), box.card
	box.goal = 255
	if p.X >= c.L && p.X < c.R && p.Y >= c.T && p.Y < c.B {
		box.goal = 40
	}
}

// boxDraw draws the answer, at the scale of the screen the item was copied on, and works out where it goes: beside the pointer.
func boxDraw(t toast) bool {
	box.mu.Lock()
	if !box.have {
		box.at, box.have = cursorAt(), true
	}
	at := box.at
	box.mu.Unlock()
	mon, _, _ := monitorAt.Call(uintptr(uint64(uint32(at.X))|uint64(uint32(at.Y))<<32), 2 /* the nearest */)
	mi := monitorInfo{}
	mi.Size = uint32(unsafe.Sizeof(mi))
	if ok, _, _ := getMonitorInfo.Call(mon, uintptr(unsafe.Pointer(&mi))); ok == 0 {
		return false
	}
	dpi, dpiY := uint32(96), uint32(96)
	if dpiOf.Find() == nil {
		if r, _, _ := dpiOf.Call(mon, 0, uintptr(unsafe.Pointer(&dpi)), uintptr(unsafe.Pointer(&dpiY))); r != 0 || dpi == 0 {
			dpi = 96
		}
	}
	s := float64(dpi) / 96
	if t.Big {
		s *= 1.3
	}
	m := drawBox(t, s)
	w, h, edge := m.Rect.Dx(), m.Rect.Dy(), int(boxShadow*s+0.5)
	info := struct { // BITMAPINFOHEADER: 32 bits, rows from the top
		Size              uint32
		W, H              int32
		Planes, Bits      uint16
		Compression, Data uint32
		XPels, YPels      int32
		Used, Important   uint32
	}{Size: 40, W: int32(w), H: -int32(h), Planes: 1, Bits: 32}
	var bits uintptr
	screen, _, _ := getDC.Call(0)
	dc, _, _ := createDC.Call(screen)
	bmp, _, _ := createDIB.Call(screen, uintptr(unsafe.Pointer(&info)), 0, uintptr(unsafe.Pointer(&bits)), 0, 0)
	_, _, _ = releaseDC.Call(0, screen)
	if dc == 0 || bmp == 0 || bits == 0 {
		return false
	}
	px := unsafe.Slice((*byte)(asPtr(bits)), w*h*4)
	for i := 0; i < len(px); i += 4 { // blue first, as Windows has it
		px[i], px[i+1], px[i+2], px[i+3] = m.Pix[i+2], m.Pix[i+1], m.Pix[i], m.Pix[i+3]
	}
	old, _, _ := selectObject.Call(dc, bmp)
	if box.dc != 0 {
		_, _, _ = selectObject.Call(box.dc, box.old)
		_, _, _ = deleteObject.Call(box.bmp)
		_, _, _ = deleteDC.Call(box.dc)
	}
	box.dc, box.bmp, box.old = dc, bmp, old
	cw, ch := w-2*edge, h-2*edge
	x, y := boxAt(int(at.X), int(at.Y), cw, ch, int(boxGap*s), int(mi.Monitor.L), int(mi.Monitor.T), int(mi.Monitor.R), int(mi.Monitor.B))
	box.card = rect{int32(x), int32(y), int32(x + cw), int32(y + ch)}
	c, s0, g := box.card, mi.Monitor, int32(boxGap*s)
	box.whole, box.edge = c.L >= s0.L && c.T >= s0.T && c.R <= s0.R && c.B <= s0.B, at.X+g+int32(cw) > s0.R || at.Y+g+int32(ch) > s0.B
	box.spot, box.reach, box.pad = at, int(boxReach*s), int(boxGap*s)+2
	box.pos, box.size = point{int32(x - edge), int32(y - edge)}, point{int32(w), int32(h)}
	return true
}

// boxPut puts what was drawn on the screen, as clear as it is at this moment.
func boxPut(w uintptr) bool {
	blend := [4]byte{0, 0, byte(box.alpha), 1 /* see-through by pixel */}
	var from point
	ok, _, _ := updateLayered.Call(w, 0, uintptr(unsafe.Pointer(&box.pos)), uintptr(unsafe.Pointer(&box.size)), box.dc, uintptr(unsafe.Pointer(&from)), 0, uintptr(unsafe.Pointer(&blend)), 2 /* ULW_ALPHA */)
	return ok != 0
}
