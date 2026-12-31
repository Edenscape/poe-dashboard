// Exile Desk: the desktop app (PoE2 Dashboard until 31 Dec 2026).
//
// One .exe that shows the dashboard page in its own window (Windows' built-in WebView2) and gives it what a plain
// page cannot have: characters saved in a normal folder, a direct hand-off to the player's own Claude for the deep
// analysis (no files to save, find or import), and updates from this repository's GitHub releases.
//
// The page is the dashboard from dashboard/ (local/build_download.py writes it to app/web, which is
// embedded here). It talks to this program over 127.0.0.1 only, with a one-time key per run (server.go).
package main

import (
	"embed"
	"encoding/json"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

//go:embed all:web
var webFS embed.FS

const appName = "Exile Desk"

// oldName: what the app was called before. Its folders keep that name where they are already there, and an old window is still found.
const oldName = "PoE2 Dashboard"

func main() {
	args := map[string]bool{}
	for _, a := range os.Args[1:] {
		args[a] = true
	}
	if args["--updated"] {
		time.Sleep(1500 * time.Millisecond) // let the old version close first
	}
	serveOnly := args["--serve"] // tests: no window, print the address
	if !serveOnly && !singleInstance() {
		return // the running window was brought to the front
	}
	web, err := fs.Sub(webFS, "web")
	if err != nil {
		fatal(err)
	}
	var ver struct{ Version, Repo string }
	b, err := fs.ReadFile(web, "app-version.json")
	if err != nil {
		fatal(fmt.Errorf("this copy was built without its page files: %w", err))
	}
	if err := json.Unmarshal(b, &ver); err != nil {
		fatal(err)
	}
	dataDir, workDir := folders()
	s, err := newServer(web, dataDir, workDir, ver.Version, ver.Repo)
	if err != nil {
		fatal(err)
	}
	removeOldExe()

	// the same port each time, so small per-page settings (localStorage) are found again; any free one if it is taken
	ln, err := net.Listen("tcp", "127.0.0.1:47653")
	if err != nil {
		if ln, err = net.Listen("tcp", "127.0.0.1:0"); err != nil {
			fatal(err)
		}
	}
	s.host = ln.Addr().String()
	go func() { _ = (&http.Server{Handler: s, ReadHeaderTimeout: 10 * time.Second}).Serve(ln) }()
	start := "http://" + s.host + "/start?k=" + s.key
	if serveOnly {
		fmt.Println(start)
		select {}
	}
	runWindow(s, start, filepath.Join(dataDir, "webview"))
}

// folders: where characters are saved, and the folder Claude works in.
// POE2_DASHBOARD_HOME moves both (used by the tests).
func folders() (data, work string) {
	if h := os.Getenv("POE2_DASHBOARD_HOME"); h != "" {
		return filepath.Join(h, "appdata"), filepath.Join(h, "work")
	}
	home, err := os.UserHomeDir()
	if err != nil {
		fatal(err)
	}
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		base = filepath.Join(home, ".local", "share")
	}
	return named(base, "characters"), named(home, "")
}

// named: the app's folder under dir. Someone who had the app before keeps the one that is there (nothing is moved, so nothing can be
// lost). has: what makes the new one count as in use.
func named(dir, has string) string {
	now, old := filepath.Join(dir, appName), filepath.Join(dir, oldName)
	if _, err := os.Stat(filepath.Join(now, has)); err == nil {
		return now
	}
	if st, err := os.Stat(old); err == nil && st.IsDir() {
		return old
	}
	return now
}
