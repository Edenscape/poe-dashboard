//go:build windows

package main

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
	"github.com/jchv/go-webview2/webviewloader"
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

var (
	user32       = windows.NewLazySystemDLL("user32.dll")
	shlwapi      = windows.NewLazySystemDLL("shlwapi.dll")
	mutex        windows.Handle
	windowKind   = "app"
	showWindow   = user32.NewProc("ShowWindow")
	setForegroud = user32.NewProc("SetForegroundWindow")
	findWindow   = user32.NewProc("FindWindowW")
	isIconic     = user32.NewProc("IsIconic")
	assocQuery   = shlwapi.NewProc("AssocQueryStringW")

	dwmSetAttr   = windows.NewLazySystemDLL("dwmapi.dll").NewProc("DwmSetWindowAttribute")
	createBrush  = windows.NewLazySystemDLL("gdi32.dll").NewProc("CreateSolidBrush")
	setHook      = user32.NewProc("SetWindowsHookExW")
	unhook       = user32.NewProc("UnhookWindowsHookEx")
	nextHook     = user32.NewProc("CallNextHookEx")
	setClassLong = user32.NewProc("SetClassLongPtrW")
	getClassName = user32.NewProc("GetClassNameW")
)

// createStruct is Windows' CREATESTRUCTW.
type createStruct struct {
	CreateParams, Instance, Menu, Parent uintptr
	Cy, Cx, Y, X, Style                  int32
	Name, Class                          *uint16
	ExStyle                              uint32
}

// asPtr turns an address Windows passed in a hook into a pointer (it stays valid for the hook call).
func asPtr(p uintptr) unsafe.Pointer { return *(*unsafe.Pointer)(unsafe.Pointer(&p)) }

// pageBG is the page's background, #0a0a0a or on a light page #f8f7f9, as a Windows colour (0x00BBGGRR).
func pageBG(light bool) uint32 {
	if light {
		return 0xF9F7F8
	}
	return 0x0A0A0A
}

// windowsLight: Windows shows apps light (Settings > Personalisation > Colours).
func windowsLight() bool {
	k, err := registry.OpenKey(registry.CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Themes\Personalize`, registry.QUERY_VALUE)
	if err != nil {
		return false
	}
	defer k.Close()
	v, _, err := k.GetIntegerValue("AppsUseLightTheme")
	return err == nil && v == 1
}

// titleBar gives the window a dark or light title bar (Windows 10 and 11) in the page's colour (Windows 11).
func titleBar(hwnd uintptr, light bool) {
	on, c := int32(1), pageBG(light)
	if light {
		on = 0
	}
	_, _, _ = dwmSetAttr.Call(hwnd, 20 /* DWMWA_USE_IMMERSIVE_DARK_MODE */, uintptr(unsafe.Pointer(&on)), 4)
	_, _, _ = dwmSetAttr.Call(hwnd, 35 /* DWMWA_CAPTION_COLOR */, uintptr(unsafe.Pointer(&c)), 4)
}

// colourFromTheStart watches this thread's windows being made and, for the dashboard's window, before it is first
// shown: paints its background in the page's colour, gives it the title bar that goes with it and opens it maximised,
// so opening the app shows no white window and no jump in size. Returns a function that stops watching.
func colourFromTheStart(light bool) func() {
	brush, _, _ := createBrush.Call(uintptr(pageBG(light)))
	var h uintptr
	cb := windows.NewCallback(func(code, wp, lp uintptr) uintptr {
		if int32(code) == 3 /* HCBT_CREATEWND */ {
			buf := make([]uint16, 32)
			n, _, _ := getClassName.Call(wp, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
			if n > 0 && windows.UTF16ToString(buf[:n]) == "webview" {
				if brush != 0 {
					_, _, _ = setClassLong.Call(wp, ^uintptr(9) /* GCLP_HBRBACKGROUND, -10 */, brush)
				}
				titleBar(wp, light)
				if cbt := (*struct{ cs *createStruct })(asPtr(lp)); cbt.cs != nil {
					cbt.cs.Style |= 0x01000000 // WS_MAXIMIZE
				}
			}
		}
		r, _, _ := nextHook.Call(h, code, wp, lp)
		return r
	})
	h, _, _ = setHook.Call(5 /* WH_CBT */, cb, 0, uintptr(windows.GetCurrentThreadId()))
	return func() {
		if h != 0 {
			_, _, _ = unhook.Call(h)
		}
	}
}

func ptr(s string) *uint16 { p, _ := windows.UTF16PtrFromString(s); return p }

func fatal(err error) {
	_, _ = windows.MessageBox(0, ptr("The dashboard could not start.\n\n"+err.Error()), ptr(appName), windows.MB_ICONERROR)
	os.Exit(1)
}

// singleInstance: opening the app twice shows the window that is already open.
func singleInstance() bool {
	h, err := windows.CreateMutex(nil, false, ptr("Local\\PoE2DashboardApp"))
	if errors.Is(err, windows.ERROR_ALREADY_EXISTS) {
		if h != 0 {
			_ = windows.CloseHandle(h)
		}
		w, _, _ := findWindow.Call(0, uintptr(unsafe.Pointer(ptr(appName))))
		if w == 0 { // a window of the version before the name changed
			w, _, _ = findWindow.Call(0, uintptr(unsafe.Pointer(ptr(oldName))))
		}
		if w != 0 {
			if min, _, _ := isIconic.Call(w); min != 0 {
				_, _, _ = showWindow.Call(w, windows.SW_RESTORE)
			}
			_, _, _ = setForegroud.Call(w)
		}
		return false
	}
	mutex = h
	return true
}

func releaseInstance() {
	if mutex != 0 {
		_ = windows.CloseHandle(mutex)
		mutex = 0
	}
}

func openURL(u string) error {
	return windows.ShellExecute(0, ptr("open"), ptr(u), nil, nil, windows.SW_SHOWNORMAL)
}

func startDetached(exe string, args ...string) error {
	c := exec.Command(exe, args...)
	c.Dir = filepath.Dir(exe)
	return c.Start()
}

func runWindow(s *server, start, webviewData string) {
	if v, err := webviewloader.GetInstalledVersion(); err == nil && v != "" {
		look := s.store.savedLook()
		light := look == "light" || (look != "dark" && windowsLight())
		// the page's colour under everything, so there is no flash before the loading screen paints
		under := "0xFF090C11"
		if light {
			under = "0xFFF8F7F9"
		}
		_ = os.Setenv("WEBVIEW2_DEFAULT_BACKGROUND_COLOR", under)
		// with the game in front this window is covered: Edge would slow its page to a crawl, and answers about copied items would come late
		_ = os.Setenv("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows")
		stop := colourFromTheStart(light)
		w := webview2.NewWithOptions(webview2.WebViewOptions{
			Debug:         true, // keeps the right-click menu (paste a build code) and F12
			AutoFocus:     true,
			DataPath:      webviewData,
			WindowOptions: webview2.WindowOptions{Title: appName, Width: 1440, Height: 920, IconId: 1, Center: true},
		})
		stop()
		if w != nil {
			titleBar(uintptr(w.Window()), light)
			s.look = func(l bool) { w.Dispatch(func() { titleBar(uintptr(w.Window()), l) }) }
			w.SetSize(900, 600, webview2.HintMin)
			_, _, _ = showWindow.Call(uintptr(w.Window()), windows.SW_MAXIMIZE)
			s.quit = func() { w.Dispatch(func() { w.Terminate() }) }
			w.Navigate(start)
			w.Run()
			return
		}
	}
	// no WebView2 on this PC: the same page in the normal browser, until it has been closed for a few minutes
	windowKind = "browser"
	if err := openURL(start); err != nil {
		fatal(err)
	}
	for time.Now().Unix()-s.lastSeen.Load() < 300 {
		time.Sleep(10 * time.Second)
	}
}

func hasClaude() bool {
	// the claude:// link handler, whether from the normal installer or the Store-style package
	n := uint32(260)
	buf := make([]uint16, n)
	hr, _, _ := assocQuery.Call(0, 4 /* ASSOCSTR_FRIENDLYAPPNAME */, uintptr(unsafe.Pointer(ptr("claude"))), 0, uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&n)))
	if hr == 0 && strings.Contains(strings.ToLower(windows.UTF16ToString(buf)), "claude") {
		return true
	}
	k, err := registry.OpenKey(registry.CLASSES_ROOT, `claude\shell\open\command`, registry.QUERY_VALUE)
	if err != nil {
		return false
	}
	_ = k.Close()
	return true
}

// hasTool looks in PATH as it is now (from the registry), not as it was when this app started, so a tool installed a
// moment ago is seen.
func hasTool(name string) bool { return toolPath(name) != "" }

func toolPath(name string) string {
	if p, err := exec.LookPath(name); err == nil {
		return p
	}
	for _, d := range filepath.SplitList(freshPath()) {
		p := filepath.Join(d, name+".exe")
		if st, err := os.Stat(p); err == nil && !st.IsDir() {
			return p
		}
	}
	return ""
}

// freshPath is this app's PATH plus anything added to the registry's since it started.
func freshPath() string {
	dirs := filepath.SplitList(os.Getenv("PATH"))
	for _, k := range []struct {
		root registry.Key
		path string
	}{{registry.CURRENT_USER, `Environment`}, {registry.LOCAL_MACHINE, `SYSTEM\CurrentControlSet\Control\Session Manager\Environment`}} {
		if h, err := registry.OpenKey(k.root, k.path, registry.QUERY_VALUE); err == nil {
			if v, _, err := h.GetStringValue("Path"); err == nil {
				if x, err := registry.ExpandString(v); err == nil {
					v = x
				}
				dirs = append(dirs, filepath.SplitList(v)...)
			}
			_ = h.Close()
		}
	}
	return strings.Join(dirs, string(os.PathListSeparator))
}

// inBackground: no console window, and at low priority so a running game keeps the processor.
func inBackground(c *exec.Cmd) {
	c.SysProcAttr = &syscall.SysProcAttr{CreationFlags: windows.CREATE_NO_WINDOW | windows.BELOW_NORMAL_PRIORITY_CLASS}
}

// freeSpace: what this player may still write on the drive a folder is on.
func freeSpace(dir string) (uint64, error) {
	p, err := windows.UTF16PtrFromString(dir)
	if err != nil {
		return 0, err
	}
	var n uint64
	err = windows.GetDiskFreeSpaceEx(p, &n, nil, nil)
	return n, err
}

func killTree(c *exec.Cmd) {
	k := exec.Command("taskkill", "/T", "/F", "/PID", strconv.Itoa(c.Process.Pid))
	inBackground(k)
	_ = k.Run()
}

// installTool opens a normal console running winget, so the player sees what is installed and answers its questions.
func installTool(name string) error {
	id := map[string]string{"git": "Git.Git", "uv": "astral-sh.uv"}[name]
	if id == "" {
		return errors.New("unknown tool")
	}
	if !hasTool("winget") {
		return errors.New("Windows' installer (winget) was not found: get App Installer from the Microsoft Store first")
	}
	return windows.ShellExecute(0, ptr("open"), ptr("cmd.exe"), ptr("/k winget install --id "+id+" -e --source winget"), nil, windows.SW_SHOWNORMAL)
}

// filterPlaces: where the game reads loot filters from. Documents may have been moved to OneDrive or another drive.
func filterPlaces() []string {
	const game = "Path of Exile 2"
	var out []string
	if p := os.Getenv("POE2_DASHBOARD_FILTERS"); p != "" { // tests
		return []string{p}
	}
	if d, err := windows.KnownFolderPath(windows.FOLDERID_Documents, 0); err == nil {
		out = append(out, filepath.Join(d, "My Games", game))
	}
	if h, err := os.UserHomeDir(); err == nil {
		out = append(out, filepath.Join(h, "Documents", "My Games", game), filepath.Join(h, "OneDrive", "Documents", "My Games", game))
	}
	return out
}

// pobPlaces: where Path of Building (PoE2) keeps its settings and builds. Installed, that is the Documents folder, which
// Windows may have moved to OneDrive or another drive; unpacked to a folder (portable), it is that folder.
func pobPlaces() []string {
	var out []string
	if d, err := windows.KnownFolderPath(windows.FOLDERID_Documents, 0); err == nil {
		out = append(out, filepath.Join(d, pobData))
	}
	if h, err := os.UserHomeDir(); err == nil {
		out = append(out, filepath.Join(h, "Documents", pobData), filepath.Join(h, "OneDrive", "Documents", pobData))
	}
	const app = "Path of Building Community (PoE2)"
	for _, k := range []string{"APPDATA", "LOCALAPPDATA", "ProgramFiles", "ProgramFiles(x86)"} {
		if b := os.Getenv(k); b != "" {
			out = append(out, filepath.Join(b, app), filepath.Join(b, "Programs", app))
		}
	}
	for _, d := range []string{"C:", "D:", "E:", "F:"} {
		out = append(out, d+`\`+app, d+`\Games\`+app)
	}
	return out
}

func onlineOnly(st os.FileInfo) bool {
	const offline, onOpen, onRead = 0x1000, 0x40000, 0x400000 // FILE_ATTRIBUTE_OFFLINE, _RECALL_ON_OPEN, _RECALL_ON_DATA_ACCESS
	a, ok := st.Sys().(*syscall.Win32FileAttributeData)
	return ok && a.FileAttributes&(offline|onOpen|onRead) != 0
}
