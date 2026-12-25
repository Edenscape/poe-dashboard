//go:build windows

package main

import (
	"image"
	"runtime"
	"sync"
	"syscall"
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
	setWindowPos   = user32.NewProc("SetWindowPos")
	setLayered     = user32.NewProc("SetLayeredWindowAttributes")
	invalidate     = user32.NewProc("InvalidateRect")
	beginPaint     = user32.NewProc("BeginPaint")
	endPaint       = user32.NewProc("EndPaint")
	fillRect       = user32.NewProc("FillRect")
	drawText       = user32.NewProc("DrawTextW")
	getForeground  = user32.NewProc("GetForegroundWindow")
	monitorOf      = user32.NewProc("MonitorFromWindow")
	getMonitorInfo = user32.NewProc("GetMonitorInfoW")
	getDpi         = user32.NewProc("GetDpiForWindow")
	createFont     = gdi32.NewProc("CreateFontW")
	selectObject   = gdi32.NewProc("SelectObject")
	deleteObject   = gdi32.NewProc("DeleteObject")
	setTextColor   = gdi32.NewProc("SetTextColor")
	setBkMode      = gdi32.NewProc("SetBkMode")
	setDIBits      = gdi32.NewProc("SetDIBitsToDevice")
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

/* ---------- the answer box ---------- */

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
type paint struct {
	DC          uintptr
	Erase       int32
	Paint       rect
	Restore     int32
	IncUpdate   int32
	RgbReserved [32]byte
}
type monitorInfo struct {
	Size          uint32
	Monitor, Work rect
	Flags         uint32
}

const (
	wmPaint  = 0x000F
	wmTimer  = 0x0113
	wmShow   = 0x8001 // WM_APP+1
	boxW     = 460
	picSize  = 52
	boxH     = 96    // until its text has been measured
	boxStays = 7000  // ms
	boxReads = 12000 // ms, with a next step to read
	boxWaits = 30000 // ms, while it is being worked out: the answer takes its place
)

var box struct {
	once  sync.Once
	ready chan struct{}
	mu    sync.Mutex
	wnd   uintptr
	now   toast
	dpi   int32
}

func showToast(t toast) {
	box.once.Do(func() { box.ready = make(chan struct{}); go boxLoop() })
	<-box.ready
	box.mu.Lock()
	box.now = t.clean()
	w := box.wnd
	box.mu.Unlock()
	if w != 0 {
		_, _, _ = postMessage.Call(w, wmShow, 0, 0)
	}
}

// boxLoop owns the box: Windows wants a window's messages handled on the thread that made it.
func boxLoop() {
	runtime.LockOSThread()
	inst, _, _ := getModule.Call(0)
	class := ptr("PoE2DashboardAnswer")
	bg, _, _ := createBrush.Call(0x141412)
	wc := wndClass{Proc: windows.NewCallback(boxProc), Instance: inst, Background: bg, ClassName: class}
	wc.Size = uint32(unsafe.Sizeof(wc))
	_, _, _ = registerClass.Call(uintptr(unsafe.Pointer(&wc)))
	// topmost, no taskbar button, never focused, clicks go through to the game, slightly see-through
	const ex = 0x00000008 | 0x00000080 | 0x08000000 | 0x00000020 | 0x00080000
	w, _, _ := createWindow.Call(ex, uintptr(unsafe.Pointer(class)), 0, 0x80000000 /* WS_POPUP */, 0, 0, boxW, boxH, 0, 0, inst, 0)
	if w != 0 {
		_, _, _ = setLayered.Call(w, 0, 240, 2 /* LWA_ALPHA */)
	}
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
	switch msg {
	case wmShow:
		boxPlace(w)
		_, _, _ = invalidate.Call(w, 0, 1)
		box.mu.Lock()
		stays := uintptr(boxStays)
		if box.now.Kind == "wait" {
			stays = boxWaits
		} else if box.now.Step != "" {
			stays = boxReads
		}
		box.mu.Unlock()
		_, _, _ = setTimer.Call(w, 1, stays, 0)
		return 0
	case wmTimer:
		_, _, _ = killTimer.Call(w, 1)
		_, _, _ = showWindow.Call(w, 0)
		return 0
	case wmPaint:
		boxPaint(w)
		return 0
	}
	r, _, _ := defWindowProc.Call(w, msg, wp, lp)
	return r
}

// boxPlace: top centre of the screen the player is looking at.
func boxPlace(w uintptr) {
	fg, _, _ := getForeground.Call()
	mon, _, _ := monitorOf.Call(fg, 1 /* primary if there is none */)
	mi := monitorInfo{}
	mi.Size = uint32(unsafe.Sizeof(mi))
	_, _, _ = getMonitorInfo.Call(mon, uintptr(unsafe.Pointer(&mi)))
	_, _, _ = setWindowPos.Call(w, ^uintptr(0), uintptr(mi.Monitor.L), uintptr(mi.Monitor.T), 0, 0, 0x0001|0x0010) // to that screen first, for its scale
	dpi := int32(96)
	if getDpi.Find() == nil {
		if d, _, _ := getDpi.Call(w); d != 0 {
			dpi = int32(d)
		}
	}
	box.mu.Lock()
	box.dpi = dpi
	t := box.now
	box.mu.Unlock()
	cw, ch := boxW*dpi/96, boxH*dpi/96
	if dc, _, _ := getDC.Call(w); dc != 0 {
		ch = boxLines(dc, t, dpi, false)
		_, _, _ = releaseDC.Call(w, dc)
	}
	x, y := mi.Monitor.L+(mi.Monitor.R-mi.Monitor.L-cw)/2, mi.Monitor.T+28*dpi/96
	_, _, _ = setWindowPos.Call(w, ^uintptr(0) /* HWND_TOPMOST */, uintptr(x), uintptr(y), uintptr(cw), uintptr(ch), 0x0010|0x0040 /* no focus, show */)
}

func boxPaint(w uintptr) {
	var ps paint
	dc, _, _ := beginPaint.Call(w, uintptr(unsafe.Pointer(&ps)))
	if dc == 0 {
		return
	}
	defer func() { _, _, _ = endPaint.Call(w, uintptr(unsafe.Pointer(&ps))) }()
	box.mu.Lock()
	t, d := box.now, box.dpi
	box.mu.Unlock()
	if d == 0 {
		d = 96
	}
	px := func(n int32) int32 { return n * d / 96 }
	strip := map[string]uintptr{"good": 0x7FC46A, "bad": 0x6060E8, "warn": 0x4AA9E8}[t.Kind] // 0x00BBGGRR
	if strip == 0 {
		strip = 0xB9BDBE
	}
	br, _, _ := createBrush.Call(strip)
	side := rect{0, 0, px(4), ps.Paint.B + px(400)}
	_, _, _ = fillRect.Call(dc, uintptr(unsafe.Pointer(&side)), br)
	_, _, _ = deleteObject.Call(br)
	_, _, _ = setBkMode.Call(dc, 1)
	boxLines(dc, t, d, true)
}

// boxLines writes the answer, or only measures it, and says how tall the box has to be: the call and the item, what to use next, the rest.
func boxLines(dc uintptr, t toast, d int32, draw bool) int32 {
	px := func(n int32) int32 { return n * d / 96 }
	const noPrefix, ellipsis, wrap, single, measure = 0x800, 0x8000, 0x10, 0x20, 0x400
	y := px(10)
	left := px(18)
	line := func(s string, size, weight int32, color, flags uintptr, gap int32) {
		u, err := syscall.UTF16FromString(s)
		if err != nil || len(u) < 2 {
			return
		}
		f, _, _ := createFont.Call(uintptr(-px(size)), 0, 0, 0, uintptr(weight), 0, 0, 0, 1, 0, 0, 5 /* CLEARTYPE */, 0, uintptr(unsafe.Pointer(ptr("Segoe UI"))))
		old, _, _ := selectObject.Call(dc, f)
		r := rect{left, y, px(boxW - 14), y}
		_, _, _ = drawText.Call(dc, uintptr(unsafe.Pointer(&u[0])), ^uintptr(0), uintptr(unsafe.Pointer(&r)), flags|noPrefix|measure)
		if draw {
			_, _, _ = setTextColor.Call(dc, color)
			q := rect{left, y, px(boxW - 14), r.B}
			_, _, _ = drawText.Call(dc, uintptr(unsafe.Pointer(&u[0])), ^uintptr(0), uintptr(unsafe.Pointer(&q)), flags|noPrefix|ellipsis)
		}
		y = r.B + px(gap)
		_, _, _ = selectObject.Call(dc, old)
		_, _, _ = deleteObject.Call(f)
	}
	line(t.Title, 17, 600, 0xF2F4F5, single, 6)
	// what to use, in pictures, beside its name
	top, n := y, px(picSize)
	for _, m := range t.art {
		if draw {
			boxPicture(dc, m, left, top, n)
		}
		left += n + px(6)
	}
	if len(t.art) > 0 {
		left += px(6)
	}
	line(t.Step, 16, 600, 0x7FC46A, wrap, 1)
	line(t.Add, 14, 600, 0xF2F4F5, wrap, 1)
	if t.Step != "" {
		y += px(3)
	}
	line(t.Text, 13, 400, 0xC2C6C8, wrap, 0)
	if len(t.art) > 0 {
		y = max(y, top+n)
	}
	return y + px(12)
}

func boxPicture(dc uintptr, m image.Image, x, y, n int32) {
	info := struct { // BITMAPINFOHEADER: n by n, 32 bits, rows from the top
		Size              uint32
		W, H              int32
		Planes, Bits      uint16
		Compression, Data uint32
		XPels, YPels      int32
		Used, Important   uint32
	}{Size: 40, W: n, H: -n, Planes: 1, Bits: 32}
	bits := artBits(m, int(n), 0x121414)
	_, _, _ = setDIBits.Call(dc, uintptr(x), uintptr(y), uintptr(n), uintptr(n), 0, 0, 0, uintptr(n), uintptr(unsafe.Pointer(&bits[0])), uintptr(unsafe.Pointer(&info)), 0)
	runtime.KeepAlive(bits)
}
