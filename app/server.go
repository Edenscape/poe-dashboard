package main

import (
	"bytes"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

type server struct {
	web           fs.FS
	files         http.Handler
	store         *store
	work          string // the folder Claude works in: claude-kit/ and analyses/<id>/
	version, repo string
	host, key     string
	lastSeen      atomic.Int64
	home          string // where the analysis keeps its working files (tests set it)
	noAhead       bool   // tests: start nothing
	pob           pobCache
	pobHome       string // tests: Path of Building\'s own folder
	aheadMu       sync.Mutex
	aheadEnd      map[string]int               // how one that ended by itself ended, for why.go
	room          func(string) (uint64, error) // tests: the free space on a drive
	aheadRun      map[string]*exec.Cmd         // the measuring the app does itself, per character ("" = getting the tools ready)
	updateMu      sync.Mutex
	etaMu         sync.Mutex // the time left (eta.go)
	claudeAt      map[string]time.Time
	guess, expect map[string]guess
	quit          func()           // closes the window (set by runWindow)
	look          func(light bool) // the title bar light or dark, as the page is (set by runWindow)
	clip          *clipWatch
	marks         sync.Map         // page file -> its fingerprint (kept.go)
	logs          kept[[]timedRun] // the timing logs of every run
	whole         kept[bool]       // is a result complete?
	trees         walks
}

func newServer(web fs.FS, dataDir, workDir, version, repo string) (*server, error) {
	st, err := openStore(filepath.Join(dataDir, "characters"))
	if err != nil {
		return nil, err
	}
	k := make([]byte, 24)
	if _, err := rand.Read(k); err != nil {
		return nil, err
	}
	s := &server{web: web, files: http.FileServer(http.FS(web)), store: st, work: workDir, version: version, repo: repo, key: hex.EncodeToString(k), clip: newClipWatch()}
	s.trees.keep = 10 * time.Second
	s.lastSeen.Store(time.Now().Unix())
	return s, nil
}

// Every request must carry this run's key (a cookie set by /start), name this address as its host, and, when it
// changes something, come from the page itself. Other programs' web pages can reach 127.0.0.1 too; these checks keep them out.
func (s *server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Host != s.host {
		http.Error(w, "wrong host", http.StatusForbidden)
		return
	}
	if r.URL.Path == "/start" {
		if !same(r.URL.Query().Get("k"), s.key) {
			http.Error(w, "wrong key", http.StatusForbidden)
			return
		}
		http.SetCookie(w, &http.Cookie{Name: "k", Value: s.key, Path: "/", HttpOnly: true, SameSite: http.SameSiteStrictMode})
		// the loading screen paints at once, then goes on to the page itself (it shows the same screen until it is drawn)
		if b, err := fs.ReadFile(s.web, "boot.html"); err == nil {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			_, _ = w.Write(b)
			return
		}
		http.Redirect(w, r, "/", http.StatusSeeOther)
		return
	}
	c, err := r.Cookie("k")
	if err != nil || !same(c.Value, s.key) {
		http.Error(w, "Open the dashboard from the Exile Desk app.", http.StatusForbidden)
		return
	}
	s.lastSeen.Store(time.Now().Unix())
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("X-Frame-Options", "DENY")
	if !strings.HasPrefix(r.URL.Path, "/api/") {
		if m := s.pageMark(r.URL.Path); m != "" {
			w.Header().Set("Cache-Control", "no-cache") // kept, but asked about each time
			w.Header().Set("ETag", m)
		}
		s.files.ServeHTTP(w, r)
		return
	}
	if r.Method == http.MethodPost {
		if r.Header.Get("Origin") != "http://"+s.host || !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
			http.Error(w, "not from the dashboard page", http.StatusForbidden)
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 64<<20)
	}
	out, err := s.api(r)
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
		return
	}
	if raw, ok := out.(json.RawMessage); ok {
		_, _ = w.Write(raw)
		return
	}
	_ = json.NewEncoder(w).Encode(out)
}

func same(a, b string) bool { return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1 }

type M = map[string]any

func (s *server) api(r *http.Request) (any, error) {
	read := func(v any) error { return json.NewDecoder(r.Body).Decode(v) }
	switch r.Method + " " + r.URL.Path {
	case "GET /api/store":
		return s.store.all(), nil
	case "GET /api/damaged": // saved files that could not be read, set aside by openStore
		return M{"dir": s.store.dir, "files": s.store.damaged}, nil
	case "POST /api/store":
		var b struct {
			Path string
			Data json.RawMessage
		}
		if err := read(&b); err != nil {
			return nil, err
		}
		return M{"ok": true}, s.store.put(b.Path, b.Data)
	case "POST /api/open": // a link the player clicked: opened in their normal browser, where they are signed in
		var b struct{ URL string }
		if err := read(&b); err != nil {
			return nil, err
		}
		u, err := url.Parse(b.URL)
		if err != nil || u.Scheme != "https" || u.Host == "" {
			return nil, errors.New("only https links can be opened")
		}
		return M{"ok": true}, openURL(u.String())
	case "GET /api/deep":
		return s.deepList(), nil
	case "GET /api/deep/result":
		return s.deepResult(r.URL.Query().Get("id"))
	case "POST /api/deep":
		var b struct {
			ID, Name string
			Request  json.RawMessage
		}
		if err := read(&b); err != nil {
			return nil, err
		}
		return s.deepStart(b.ID, b.Name, b.Request)
	case "POST /api/deep/open":
		var b struct{ ID, Name string }
		if err := read(&b); err != nil {
			return nil, err
		}
		if !idOK.MatchString(b.ID) {
			return nil, errors.New("bad id")
		}
		return M{"ok": true}, openURL(s.claudeLink(b.ID, b.Name))
	case "POST /api/deep/done":
		var b struct{ ID string }
		if err := read(&b); err != nil {
			return nil, err
		}
		return M{"ok": true}, s.deepDone(b.ID)
	case "GET /api/weights": // the choosing again with each of our own weights moved (claude-kit/scripts/reweigh.py)
		return s.weightsState(r.URL.Query().Get("id"))
	case "POST /api/weights":
		var b struct {
			ID   string
			Stop bool
		}
		if err := read(&b); err != nil {
			return nil, err
		}
		if b.Stop {
			return M{"ok": true}, s.weightsStop(b.ID)
		}
		return M{"ok": true}, s.weightsStart(b.ID)
	case "GET /api/item": // one pasted item measured whole (claude-kit/scripts/measure_item.py)
		return s.itemState(r.URL.Query().Get("id"))
	case "POST /api/item":
		var b struct {
			ID, Key, Text string
			Slots         []string
		}
		if err := read(&b); err != nil {
			return nil, err
		}
		return M{"ok": true}, s.itemStart(b.ID, b.Key, b.Text, b.Slots)
	case "GET /api/levelplan": // a levelling plan for a character that is not made yet (levelplan.go)
		return s.levelState()
	case "POST /api/levelplan":
		var b struct {
			Asc, Skill, Weapon, Code string
			Act                      int
			Stop                     bool
			Top                      []topBuild
			Have                     *levelHave
		}
		if err := read(&b); err != nil {
			return nil, err
		}
		if b.Stop {
			return M{"ok": true}, s.levelStop()
		}
		return M{"ok": true}, s.levelStart(b.Asc, b.Skill, b.Weapon, b.Code, b.Act, b.Top, b.Have)
	case "GET /api/setup":
		return M{"claude": hasClaude(), "git": hasTool("git"), "uv": hasTool("uv"), "tools": s.toolsState(), "ahead": true, "characters": s.store.dir, "work": s.work, "window": windowKind}, nil
	case "POST /api/ready": // fetch the analysis tools now, so the first analysis does not have to
		if err := s.writeKit(); err != nil {
			return nil, err
		}
		_ = os.Remove(filepath.Join(s.work, "setup.json"))
		return M{"ok": true}, s.startAhead("", "--setup", filepath.Join(s.work, "setup.json"))
	case "POST /api/install":
		var b struct{ Tool string }
		if err := read(&b); err != nil {
			return nil, err
		}
		return M{"ok": true}, installTool(b.Tool)
	case "GET /api/filter": // the loot filters in the game's folder (filter.go)
		return s.filterList(), nil
	case "POST /api/filter": // a copy of one of them with the crafting page's rules on top
		var b struct{ Name, Rules string }
		if err := read(&b); err != nil {
			return nil, err
		}
		return s.filterWrite(b.Name, b.Rules)
	case "POST /api/buildplan": // a plan for the game's own build planner (buildplan.go)
		var b struct{ Name, Text string }
		if err := read(&b); err != nil {
			return nil, err
		}
		return s.buildPlanWrite(b.Name, b.Text)
	case "GET /api/pob": // the player's Path of Building saves (pob.go)
		return s.pobList(), nil
	case "GET /api/pob/build":
		return s.pobRead(r.URL.Query().Get("file"))
	case "POST /api/clip": // watch for copied items (clip.go), only while the player has it on
		var b struct {
			On  bool
			Key string // hides the box, or brings the last answer back
		}
		if err := read(&b); err != nil {
			return nil, err
		}
		s.clip.set(b.On)
		setBoxKey(b.Key)
		return s.clip.after(r.Context(), -1, 0), nil
	case "GET /api/clip":
		n, err := strconv.Atoi(r.URL.Query().Get("after"))
		if err != nil {
			return nil, errors.New("bad number")
		}
		return s.clip.after(r.Context(), n, 25*time.Second), nil
	case "POST /api/toast":
		var b toast
		if err := read(&b); err != nil {
			return nil, err
		}
		b.art = art.all(b.Pics, 1500*time.Millisecond)
		showToast(b)
		return M{"ok": true}, nil
	case "GET /api/box": // did the box come up, and did its key work (clip.go)
		return boxCounts(), nil
	case "POST /api/look": // the page is light or dark now: the window's title bar follows
		var b struct{ Light bool }
		if err := read(&b); err != nil {
			return nil, err
		}
		if s.look != nil {
			s.look(b.Light)
		}
		return M{"ok": true}, nil
	case "GET /api/update":
		return s.checkUpdate()
	case "POST /api/update":
		return M{"ok": true}, s.applyUpdate()
	}
	return nil, errors.New("unknown request")
}

/* ---------- the store: one file per document, so one damaged file never costs the rest ---------- */

type store struct {
	mu   sync.Mutex
	dir  string
	docs map[string]json.RawMessage
	// files that could not be read and were set aside (.damaged), with the name in them if there is one. Told on Home until the player moves them away
	damaged []M
}

func openStore(dir string) (*store, error) {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, err
	}
	st := &store{dir: dir, docs: map[string]json.RawMessage{}}
	ents, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}
	for _, e := range ents {
		if !e.IsDir() && strings.HasSuffix(e.Name(), ".json.damaged") {
			st.setAside(e.Name())
		}
		if e.IsDir() || !strings.HasSuffix(e.Name(), ".json") {
			continue
		}
		p, err := url.QueryUnescape(strings.TrimSuffix(e.Name(), ".json"))
		if err != nil {
			continue
		}
		full := filepath.Join(dir, e.Name())
		b, err := os.ReadFile(full)
		if err != nil {
			return nil, err // better not to start than to show a character as gone
		}
		if !json.Valid(b) {
			_ = os.Rename(full, full+".damaged")
			st.setAside(e.Name() + ".damaged")
			continue
		}
		st.docs[p] = b
	}
	return st, nil
}

var nameIn = regexp.MustCompile(`"name"\s*:\s*"([^"\\]{1,60})"`)

func (st *store) setAside(file string) {
	for _, d := range st.damaged {
		if d["file"] == file {
			return
		}
	}
	p, _ := url.QueryUnescape(strings.TrimSuffix(file, ".json.damaged"))
	d := M{"file": file, "path": p, "name": ""}
	if b, err := os.ReadFile(filepath.Join(st.dir, file)); err == nil {
		if m := nameIn.FindSubmatch(b); m != nil {
			d["name"] = string(m[1])
		}
	}
	st.damaged = append(st.damaged, d)
}

func (st *store) all() map[string]json.RawMessage {
	st.mu.Lock()
	defer st.mu.Unlock()
	out := make(map[string]json.RawMessage, len(st.docs))
	for k, v := range st.docs {
		out[k] = v
	}
	return out
}

// savedLook is what the player picked under Light or dark in Settings: "light", "dark", or "" for as Windows is.
func (st *store) savedLook() string {
	st.mu.Lock()
	defer st.mu.Unlock()
	var v struct{ Look string }
	_ = json.Unmarshal(st.docs["data/users/me/settings"], &v)
	return v.Look
}

func (st *store) put(path string, data json.RawMessage) error {
	name := url.QueryEscape(path)
	if path == "" || len(name) > 180 {
		return errors.New("bad document path")
	}
	st.mu.Lock()
	defer st.mu.Unlock()
	full := filepath.Join(st.dir, name+".json")
	if len(data) == 0 || bytes.Equal(data, []byte("null")) {
		if err := os.Remove(full); err != nil && !errors.Is(err, fs.ErrNotExist) {
			return err
		}
		delete(st.docs, path)
		return nil
	}
	if err := writeFile(full, data); err != nil {
		return err
	}
	st.docs[path] = data
	return nil
}

// writeFile replaces a file in one step, so a crash leaves the old one or the new one, never half of it.
func writeFile(full string, data []byte) error {
	tmp := full + ".tmp"
	f, err := os.Create(tmp)
	if err != nil {
		return err
	}
	_, err = f.Write(data)
	if err == nil {
		err = f.Sync()
	}
	if e := f.Close(); err == nil {
		err = e
	}
	if err != nil {
		return err
	}
	return os.Rename(tmp, full)
}

/* ---------- the deep analysis: a folder shared with the player's own Claude ----------
   <work>/claude-kit/              the analysis guide and scripts (refreshed at each request)
   <work>/analyses/<id>/request.json   written here; Claude writes progress.json and result.json beside it */

var idOK = regexp.MustCompile(`^[A-Za-z0-9_-]{1,64}$`)
var unsafeName = regexp.MustCompile(`[^\pL\pN _-]+`)

func (s *server) deepDir(id string) (string, error) {
	if !idOK.MatchString(id) {
		return "", errors.New("bad id")
	}
	return filepath.Join(s.work, "analyses", id), nil
}

func (s *server) message(id, name string) string {
	name = strings.TrimSpace(unsafeName.ReplaceAllString(name, ""))
	if r := []rune(name); len(r) > 40 {
		name = string(r[:40])
	}
	if name == "" {
		name = "my character"
	}
	return "Run the deep analysis of my Path of Exile 2 character " + name + ". Read claude-kit/DEEP_ANALYSIS.md in this folder and follow it. The request is analyses/" + id + "/request.json; write progress.json and result.json beside it. My dashboard loads the result by itself."
}

// Claude Desktop's documented link: opens a Code session in the folder with the message filled in, for the player to send.
func (s *server) claudeLink(id, name string) string {
	esc := func(v string) string { return strings.ReplaceAll(url.QueryEscape(v), "+", "%20") }
	return "claude://code/new?q=" + esc(s.message(id, name)) + "&folder=" + esc(s.work)
}

func (s *server) deepStart(id, name string, req json.RawMessage) (any, error) {
	dir, err := s.deepDir(id)
	if err != nil {
		return nil, err
	}
	if !json.Valid(req) {
		return nil, errors.New("bad request")
	}
	if err := s.roomToStart(); err != nil {
		return nil, err
	}
	if err := s.writeKit(); err != nil {
		return nil, err
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, err
	}
	var how struct{ By string }
	_ = json.Unmarshal(req, &how)
	s.stopAhead(id)
	s.stopAhead("w:" + id) // a check of the weights belongs to the analysis before this one
	s.stopAhead("i:" + id) // and so does an item being measured
	for _, f := range []string{"progress.json", "result.json", "ahead.json", "weights.json", "item.json"} {
		if err := os.Remove(filepath.Join(dir, f)); err != nil && !errors.Is(err, fs.ErrNotExist) {
			return nil, err
		}
	}
	if err := writeFile(filepath.Join(dir, "request.json"), req); err != nil {
		return nil, err
	}
	if how.By == "app" { // no Claude: autoplan.py chooses and writes the result too
		if err := s.startAhead(id, "--request", filepath.Join(dir, "request.json")); err != nil {
			return nil, err
		}
		return M{"by": "app", "folder": s.work, "ahead": true}, nil
	}
	// The measuring starts now, without waiting for Claude. If it cannot (no uv or Git yet), Claude does it, as before.
	out := M{"message": s.message(id, name), "folder": s.work, "opened": true, "ahead": s.startAhead(id, "--request", filepath.Join(dir, "request.json")) == nil}
	if err := openURL(s.claudeLink(id, name)); err != nil {
		out["opened"] = false
	}
	return out, nil
}

func (s *server) writeKit() error {
	return fs.WalkDir(s.web, "claude-kit", func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		to := filepath.Join(s.work, filepath.FromSlash(p))
		if d.IsDir() {
			return os.MkdirAll(to, 0o755)
		}
		b, err := fs.ReadFile(s.web, p)
		if err != nil {
			return err
		}
		if old, err := os.ReadFile(to); err == nil && bytes.Equal(old, b) {
			return nil
		}
		return writeFile(to, b)
	})
}

func (s *server) deepList() any {
	list := []M{}
	ents, _ := os.ReadDir(filepath.Join(s.work, "analyses"))
	for _, e := range ents {
		if !e.IsDir() || !idOK.MatchString(e.Name()) {
			continue
		}
		dir := filepath.Join(s.work, "analyses", e.Name())
		row := M{"id": e.Name(), "result": "none"}
		if st, err := os.Stat(filepath.Join(dir, "result.json")); err == nil {
			ok, err := s.whole.of(filepath.Join(dir, "result.json"), func(b []byte) bool { return json.Valid(trimBOM(b)) })
			if err == nil && ok {
				row["result"] = "ready"
			} else if time.Since(st.ModTime()) > time.Minute {
				row["result"] = "unreadable" // not just half-written
			}
		}
		if b, err := os.ReadFile(filepath.Join(dir, "progress.json")); err == nil && len(b) < 1<<16 && json.Valid(trimBOM(b)) {
			row["progress"] = s.realProgress(dir, trimBOM(b))
		}
		if b, err := os.ReadFile(filepath.Join(dir, "ahead.json")); err == nil && row["result"] == "none" {
			if a := s.aheadState(b, e.Name(), filepath.Join("analyses", e.Name(), "ahead")); a != nil {
				row["ahead"] = a
			}
		}
		if row["result"] == "none" && (row["progress"] != nil || row["ahead"] != nil) {
			if e := s.eta(e.Name(), dir); e != nil {
				row["eta"] = e
			}
		}
		if row["result"] != "none" || row["progress"] != nil || row["ahead"] != nil {
			list = append(list, row)
		}
	}
	return M{"analyses": list}
}

// realProgress keeps Claude's stage but not its times: it has no reliable clock, and it only writes at the start of a stage.
// The run counts as alive for as long as its working files keep changing, so a long step does not look like a dead one.
func (s *server) realProgress(dir string, b []byte) any {
	var p M
	if json.Unmarshal(b, &p) != nil || p == nil {
		return json.RawMessage(b)
	}
	req, err := os.Stat(filepath.Join(dir, "request.json"))
	if err != nil {
		return p
	}
	start, last, checks := req.ModTime(), req.ModTime(), 0
	seen := func(t time.Time) {
		if t.After(last) {
			last = t
		}
	}
	if st, err := os.Stat(filepath.Join(dir, "progress.json")); err == nil {
		seen(st.ModTime())
	}
	look := func(files []fileAt) {
		for _, f := range files {
			seen(f.mod)
		}
	}
	look(filesUnder(dir, 3))
	home := s.home
	if home == "" {
		home, _ = os.UserHomeDir()
	}
	// engine.py's folder (logs, and one folder per run with a JSON per finished check) and Path of Building's setup
	runs := s.trees.under(filepath.Join(home, "poe2-analysis"), 5)
	look(runs)
	for _, f := range runs {
		if f.mod.After(start) && strings.HasSuffix(f.rel, ".json") && filepath.Base(filepath.Dir(f.rel)) == "mods" && !strings.HasPrefix(filepath.Base(f.rel), "_") {
			checks++
		}
	}
	look(s.trees.under(filepath.Join(home, ".cache", "poe2brain"), 3))
	p["started_at"] = start.UTC().Format(time.RFC3339)
	p["updated_at"] = last.UTC().Truncate(20 * time.Second).Format(time.RFC3339)
	p["checks"] = checks
	return p
}

func trimBOM(b []byte) []byte { return bytes.TrimPrefix(b, []byte("\xef\xbb\xbf")) } // PowerShell adds one

func (s *server) deepResult(id string) (any, error) {
	dir, err := s.deepDir(id)
	if err != nil {
		return nil, err
	}
	b, err := os.ReadFile(filepath.Join(dir, "result.json"))
	if err != nil {
		return nil, err
	}
	if b = trimBOM(b); !json.Valid(b) {
		return nil, errors.New("the result file is not finished")
	}
	return json.RawMessage(b), nil
}

/* The app's own share of the analysis: claude-kit/scripts/ahead.py downloads the tools, checks the build and measures it, with
   no Claude and nothing to allow. Claude waits for it (ahead.py --wait) and goes straight to choosing and writing. */

func (s *server) startAhead(id string, args ...string) error {
	name := "setup"
	if id != "" {
		name = filepath.Join("analyses", id, "ahead")
	}
	return s.startScript(id, name, "ahead.py", args...)
}

// startScript runs one of the kit's scripts in the background, with its output in <work>/<name>.log. id is what stopAhead
// knows it by: a character's id for its analysis, "w:" + id for a check of the weights (an id has no colon).
func (s *server) startScript(id, name, script string, args ...string) error {
	uv, path := toolPath("uv"), freshPath()
	if uv == "" || !hasTool("git") || s.noAhead {
		return errors.New("this needs Git and uv first")
	}
	if err := s.roomToStart(); err != nil {
		return err
	}
	s.stopAhead(id)
	log, err := os.Create(filepath.Join(s.work, name+".log"))
	if err != nil {
		return err
	}
	defer log.Close()
	c := exec.Command(uv, append([]string{"run", "--no-project", "--python", "3.13", "python", "-X", "utf8", filepath.Join(s.work, "claude-kit", "scripts", script)}, args...)...)
	c.Dir, c.Stdout, c.Stderr = s.work, log, log
	if path != "" {
		c.Env = append(os.Environ(), "PATH="+path)
	}
	inBackground(c)
	if err := c.Start(); err != nil {
		return err
	}
	s.aheadMu.Lock()
	if s.aheadRun == nil {
		s.aheadRun = map[string]*exec.Cmd{}
	}
	s.aheadRun[id] = c
	s.aheadMu.Unlock()
	go func() {
		_ = c.Wait()
		s.aheadMu.Lock()
		if s.aheadRun[id] == c {
			delete(s.aheadRun, id)
			if s.aheadEnd == nil {
				s.aheadEnd = map[string]int{}
			}
			s.aheadEnd[id] = c.ProcessState.ExitCode()
		}
		s.aheadMu.Unlock()
	}()
	return nil
}

func (s *server) stopAhead(id string) {
	s.aheadMu.Lock()
	c := s.aheadRun[id]
	delete(s.aheadRun, id)
	delete(s.aheadEnd, id)
	s.aheadMu.Unlock()
	if c != nil {
		killTree(c)
	}
}

/* Check the weights: every analysis says which steps lean on our own weights, from what it measured. This runs the whole choosing
   again with each weight moved (claude-kit/scripts/reweigh.py), from the two files autoplan.py keeps in the run folder. */

func (s *server) weightsKept(id string) bool {
	_, err := os.Stat(filepath.Join(s.runsDir(), id, "ahead_kept.json"))
	return err == nil
}

func (s *server) weightsStart(id string) error {
	dir, err := s.deepDir(id)
	if err != nil {
		return err
	}
	s.aheadMu.Lock()
	busy := s.aheadRun[id] != nil
	s.aheadMu.Unlock()
	if busy {
		return errors.New("an analysis of this character is running")
	}
	if !s.weightsKept(id) {
		return errors.New("run the deep analysis again first: this one was made before the app kept what the check needs")
	}
	if err := s.writeKit(); err != nil {
		return err
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	s.stopAhead("w:" + id)
	_ = os.Remove(filepath.Join(dir, "weights.json"))
	return s.startScript("w:"+id, filepath.Join("analyses", id, "weights"), "reweigh.py", "--run", filepath.Join(s.runsDir(), id), "--state", filepath.Join(dir, "weights.json"))
}

// weightsStop: stopped by the player, or its result is saved with the character.
func (s *server) weightsStop(id string) error {
	dir, err := s.deepDir(id)
	if err != nil {
		return err
	}
	s.stopAhead("w:" + id)
	if err := os.Remove(filepath.Join(dir, "weights.json")); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return err
	}
	return nil
}

// weightsState: "can" says whether this character's last analysis can be checked at all. A check that has written nothing for
// two minutes has died (reweigh.py writes every five seconds).
func (s *server) weightsState(id string) (any, error) {
	dir, err := s.deepDir(id)
	if err != nil {
		return nil, err
	}
	out := M{"state": "none", "can": s.weightsKept(id)}
	b, err := os.ReadFile(filepath.Join(dir, "weights.json"))
	if err != nil {
		return out, nil
	}
	var w struct {
		job
		Result json.RawMessage
	}
	if json.Unmarshal(trimBOM(b), &w) != nil || w.State == "" {
		return out, nil
	}
	if w.died() {
		w.State = "failed"
	}
	if w.State == "failed" {
		w.Error = s.whyShort("w:"+id, filepath.Join("analyses", id, "weights"), w.job)
	}
	out["state"], out["stage"], out["done"], out["total"], out["error"] = w.State, w.Stage, w.Done, w.Total, w.Error
	if w.State == "ready" && json.Valid(w.Result) {
		out["result"] = w.Result
	}
	return out, nil
}

/* Found a drop? The page adds a pasted item up line by line from the analysis's live figures. This measures the same item whole in Path
   of Building, on the build of the last analysis (claude-kit/scripts/measure_item.py), and the page shows that figure in its place. */

var (
	slotOK = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9 ]{1,30}$`)
	keyOK  = regexp.MustCompile(`^[a-z0-9]{1,32}$`)
)

func (s *server) itemKept(id string) bool {
	_, err := os.Stat(filepath.Join(s.runsDir(), id, "measure.json"))
	return err == nil && s.weightsKept(id)
}

func (s *server) itemStart(id, key, text string, slots []string) error {
	dir, err := s.deepDir(id)
	if err != nil {
		return err
	}
	if !keyOK.MatchString(key) || len(text) == 0 || len(text) > 8192 || len(slots) == 0 || len(slots) > 4 {
		return errors.New("that is not an item this can measure")
	}
	for _, x := range slots {
		if !slotOK.MatchString(x) {
			return errors.New("that is not an item this can measure")
		}
	}
	s.aheadMu.Lock()
	busy := s.aheadRun[id] != nil
	s.aheadMu.Unlock()
	if busy {
		return errors.New("an analysis of this character is running")
	}
	if !s.itemKept(id) {
		return errors.New("run the deep analysis again first: this one was made before the app kept what this needs")
	}
	if err := s.writeKit(); err != nil {
		return err
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	s.stopAhead("i:" + id) // another item was pasted: the one before it is not wanted any more
	_ = os.Remove(filepath.Join(dir, "item.json"))
	if err := os.WriteFile(filepath.Join(dir, "item.txt"), []byte(text), 0o644); err != nil {
		return err
	}
	return s.startScript("i:"+id, filepath.Join("analyses", id, "item"), "measure_item.py", "--run", filepath.Join(s.runsDir(), id), "--item", filepath.Join(dir, "item.txt"),
		"--slots", strings.Join(slots, "|"), "--key", key, "--state", filepath.Join(dir, "item.json"))
}

// itemState: "can" says whether items can be measured for this character at all. One that has not answered in three minutes has died.
func (s *server) itemState(id string) (any, error) {
	dir, err := s.deepDir(id)
	if err != nil {
		return nil, err
	}
	out := M{"state": "none", "can": s.itemKept(id)}
	b, err := os.ReadFile(filepath.Join(dir, "item.json"))
	if err != nil {
		return out, nil
	}
	var w struct {
		State, Key, At, Error string
		Slots                 json.RawMessage
	}
	if json.Unmarshal(trimBOM(b), &w) != nil || w.State == "" {
		return out, nil
	}
	if t, err := time.Parse(time.RFC3339, w.At); w.State == "running" && (err != nil || time.Since(t) > 3*time.Minute) {
		w.State = "failed"
	}
	if w.State == "failed" {
		w.Error = s.whyShort("i:"+id, filepath.Join("analyses", id, "item"), job{State: w.State, At: w.At, Error: w.Error})
	}
	out["state"], out["key"], out["error"] = w.State, w.Key, w.Error
	if w.State == "ready" && json.Valid(w.Slots) {
		out["slots"] = w.Slots
	}
	return out, nil
}

// aheadState: the few fields the page shows. id and name: as startScript was given them.
func (s *server) aheadState(b []byte, id, name string) M {
	var a job
	if json.Unmarshal(trimBOM(b), &a) != nil || a.State == "" {
		return nil
	}
	if a.died() {
		a.State = "failed"
	}
	if a.State == "failed" {
		a.Error = s.whyStopped(id, name, a)
	}
	return M{"state": a.State, "stage": a.Stage, "done": a.Done, "total": a.Total, "error": a.Error}
}

// toolsState: is poe2brain already here, or on its way?
func (s *server) toolsState() any {
	if b, err := os.ReadFile(filepath.Join(s.work, "setup.json")); err == nil {
		if a := s.aheadState(b, "", "setup"); a != nil && a["state"] != "ready" {
			return a
		}
	}
	home := s.home
	if home == "" {
		home, _ = os.UserHomeDir()
	}
	for _, p := range []string{"Scripts/poe2.exe", "bin/poe2"} {
		if _, err := os.Stat(filepath.Join(home, "poe2-analysis", "poe2brain", ".venv", filepath.FromSlash(p))); err == nil {
			if _, err := os.Stat(filepath.Join(home, ".cache", "poe2brain", "pob2", "manifest.json")); err == nil {
				return M{"state": "ready"}
			}
		}
	}
	return M{"state": "none"}
}

// deepDone: the page has saved the result. The file stays, renamed, in case it is wanted again.
func (s *server) deepDone(id string) error {
	dir, err := s.deepDir(id)
	if err != nil {
		return err
	}
	s.stopAhead(id)
	s.timeDone(id, dir)
	_ = os.Remove(filepath.Join(dir, "progress.json"))
	_ = os.Remove(filepath.Join(dir, "ahead.json"))
	if _, e := os.Stat(filepath.Join(dir, "result.json")); errors.Is(e, fs.ErrNotExist) {
		_ = os.Remove(filepath.Join(dir, "request.json")) // stopped: a run this app no longer holds (it was closed since) ends by itself
	}
	err = os.Rename(filepath.Join(dir, "result.json"), filepath.Join(dir, "result-loaded.json"))
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	return err
}

// timeDone closes this run in the timing log the analysis scripts keep (claude-kit/scripts/timelog.py): the whole time, from
// pressing the button to the result on the page.
func (s *server) timeDone(id, dir string) {
	req, err := os.Stat(filepath.Join(dir, "request.json"))
	if err != nil {
		return
	}
	if _, err := os.Stat(filepath.Join(dir, "result.json")); err != nil {
		return
	}
	f, err := os.OpenFile(filepath.Join(s.runsDir(), id, "timing.log"), os.O_APPEND|os.O_WRONLY, 0o644)
	if err != nil {
		return // no log for this run
	}
	defer f.Close()
	t := int(time.Since(req.ModTime()).Seconds() + 0.5)
	s.etaMu.Lock()
	g := s.guess[id]
	s.etaMu.Unlock()
	said := ""
	if g.start.Equal(req.ModTime()) { // how good the time left was
		said = fmt.Sprintf(" (first estimate %d:%02d)", int(g.total)/60, int(g.total)%60)
	}
	fmt.Fprintf(f, "%s  the result is in the dashboard: %d:%02d from start to finish%s\n", time.Now().Format("15:04:05"), t/60, t%60, said)
}

func readAll(r io.Reader, max int64) ([]byte, error) {
	b, err := io.ReadAll(io.LimitReader(r, max+1))
	if err == nil && int64(len(b)) > max {
		err = errors.New("the answer was larger than expected")
	}
	return b, err
}
