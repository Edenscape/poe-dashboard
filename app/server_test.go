package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
	"time"
)

func testServer(t *testing.T) (*server, func(method, path, body string, edit func(*http.Request)) (int, string)) {
	t.Helper()
	h := t.TempDir()
	t.Setenv("POE2_DASHBOARD_OPENED", filepath.Join(h, "opened"))
	web := fstest.MapFS{"index.html": {Data: []byte("page")}, "claude-kit/DEEP_ANALYSIS.md": {Data: []byte("guide")}, "claude-kit/scripts/a.py": {Data: []byte("x")}}
	s, err := newServer(web, filepath.Join(h, "data"), filepath.Join(h, "work"), "2026.12.22.1", "o/r")
	if err != nil {
		t.Fatal(err)
	}
	s.host = "127.0.0.1:5"
	s.noAhead = true
	s.room = func(string) (uint64, error) { return 50 << 30, nil }
	return s, func(method, path, body string, edit func(*http.Request)) (int, string) {
		r := httptest.NewRequest(method, "http://"+s.host+path, strings.NewReader(body))
		r.AddCookie(&http.Cookie{Name: "k", Value: s.key})
		if method == "POST" {
			r.Header.Set("Origin", "http://"+s.host)
			r.Header.Set("Content-Type", "application/json")
		}
		if edit != nil {
			edit(r)
		}
		w := httptest.NewRecorder()
		s.ServeHTTP(w, r)
		b, _ := io.ReadAll(w.Result().Body)
		return w.Code, string(b)
	}
}

func TestOnlyThePageGetsIn(t *testing.T) {
	_, do := testServer(t)
	for name, edit := range map[string]func(*http.Request){
		"no key":       func(r *http.Request) { r.Header.Del("Cookie") },
		"other host":   func(r *http.Request) { r.Host = "evil.example" },
		"other origin": func(r *http.Request) { r.Header.Set("Origin", "https://evil.example") },
		"form post":    func(r *http.Request) { r.Header.Set("Content-Type", "text/plain") },
	} {
		if c, _ := do("POST", "/api/store", `{"path":"a/b","data":{}}`, edit); c != 403 {
			t.Errorf("%s: got %d", name, c)
		}
	}
	if c, _ := do("GET", "/", "", nil); c != 200 {
		t.Errorf("page: %d", c)
	}
	for _, u := range []string{"http://x.example", "file:///c:/windows/system32/calc.exe", "calc.exe", "claude://x"} {
		if c, _ := do("POST", "/api/open", `{"url":"`+u+`"}`, nil); c != 400 {
			t.Errorf("opened %s", u)
		}
	}
}

func TestStoreSurvivesRestartAndDamage(t *testing.T) {
	s, do := testServer(t)
	p := "data/users/me/dashboard/characters/abc"
	if c, b := do("POST", "/api/store", `{"path":"`+p+`","data":{"name":"Tést"}}`, nil); c != 200 {
		t.Fatal(b)
	}
	do("POST", "/api/store", `{"path":"x/gone","data":{}}`, nil)
	do("POST", "/api/store", `{"path":"x/gone","data":null}`, nil)
	if err := os.WriteFile(filepath.Join(s.store.dir, "bad.json"), []byte("{half"), 0o644); err != nil {
		t.Fatal(err)
	}
	st, err := openStore(s.store.dir)
	if err != nil || len(st.docs) != 1 || !strings.Contains(string(st.docs[p]), "Tést") {
		t.Fatalf("%v %v", err, st.docs)
	}
	if c, _ := do("POST", "/api/store", `{"path":"../../x","data":{}}`, nil); c != 200 {
		t.Fatal("a path is only a name")
	}
	if ents, _ := os.ReadDir(filepath.Dir(s.store.dir)); len(ents) != 1 {
		t.Fatal("wrote outside the store")
	}
}

func TestLookFollowsThePage(t *testing.T) {
	s, do := testServer(t)
	if c, _ := do("POST", "/api/look", `{"light":true}`, nil); c != 200 { // no window (yet): nothing to do, no error
		t.Fatal(c)
	}
	got := []bool{}
	s.look = func(l bool) { got = append(got, l) }
	do("POST", "/api/look", `{"light":true}`, nil)
	do("POST", "/api/look", `{"light":false}`, nil)
	if len(got) != 2 || !got[0] || got[1] {
		t.Fatal(got)
	}
	if s.store.savedLook() != "" {
		t.Fatal("nothing saved yet")
	}
	do("POST", "/api/store", `{"path":"data/users/me/settings","data":{"look":"light"}}`, nil)
	if s.store.savedLook() != "light" {
		t.Fatal(s.store.savedLook())
	}
}

func TestDeepHandOff(t *testing.T) {
	s, do := testServer(t)
	if c, _ := do("POST", "/api/deep", `{"id":"../x","name":"n","request":{}}`, nil); c != 400 {
		t.Fatal("bad id accepted")
	}
	if c, b := do("POST", "/api/deep", `{"id":"abc","name":"My \"Duelist\" & co","request":{"id":"abc"}}`, nil); c != 200 {
		t.Fatal(b)
	}
	opened, _ := os.ReadFile(os.Getenv("POE2_DASHBOARD_OPENED"))
	u, err := url.Parse(strings.TrimSpace(string(opened)))
	if err != nil || u.Scheme != "claude" || u.Host != "code" || u.Path != "/new" || u.Query().Get("folder") != s.work || !strings.Contains(u.Query().Get("q"), "My Duelist  co. Read") {
		t.Fatalf("link: %v %s", err, opened)
	}
	dir := filepath.Join(s.work, "analyses", "abc")
	if _, err := os.Stat(filepath.Join(s.work, "claude-kit", "scripts", "a.py")); err != nil {
		t.Fatal(err)
	}
	w := func(n, v string) { _ = os.WriteFile(filepath.Join(dir, n), []byte(v), 0o644) }
	w("progress.json", "\xef\xbb\xbf{\"step\":1}")
	w("result.json", `{"half`)
	if _, b := do("GET", "/api/deep", "", nil); !strings.Contains(b, `"step":1`) || !strings.Contains(b, `"result":"none"`) {
		t.Fatal(b)
	}
	w("result.json", `{"kind":"x"}`)
	if _, b := do("GET", "/api/deep", "", nil); !strings.Contains(b, `"ready"`) {
		t.Fatal(b)
	}
	if _, b := do("GET", "/api/deep/result?id=abc", "", nil); b != `{"kind":"x"}` {
		t.Fatal(b)
	}
	do("POST", "/api/deep/done", `{"id":"abc"}`, nil)
	if _, b := do("GET", "/api/deep", "", nil); !strings.Contains(b, `"analyses":[]`) {
		t.Fatal(b)
	}
}

func TestUpdateChecks(t *testing.T) {
	s, _ := testServer(t)
	exe := []byte("new version")
	sum := sha256.Sum256(exe)
	tag, digest := "v2026.12.22.1", ""
	var srv *httptest.Server
	srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, ".exe") {
			_, _ = w.Write(exe)
			return
		}
		_ = json.NewEncoder(w).Encode(M{"tag_name": tag, "assets": []M{{"name": exeAsset, "browser_download_url": srv.URL + "/a.exe", "digest": digest}}})
	}))
	defer srv.Close()
	old := githubAPI
	githubAPI = srv.URL
	defer func() { githubAPI = old }()
	want := func(part string) {
		t.Helper()
		if err := s.applyUpdate(); err == nil || !strings.Contains(err.Error(), part) {
			t.Fatalf("want %q, got %v", part, err)
		}
	}
	want("already")
	tag = "v2026.12.23"
	want("no checksum")
	digest = "sha256:" + strings.Repeat("0", 64)
	want("did not match")
	githubAPI = old
	_ = hex.EncodeToString(sum[:]) // the matching case swaps the running file: tested with the real .exe
	for _, c := range []struct {
		a, b string
		n    bool
	}{{"2026.12.23", "2026.12.22.1", true}, {"2026.12.22.1", "2026.12.22", true}, {"2026.12.22", "2026.12.22", false}, {"2026.9.1", "2026.12.1", false}} {
		if newer(c.a, c.b) != c.n {
			t.Error(fmt.Sprint(c))
		}
	}
}

// Claude's own times are not trusted, and a long step counts as alive while its files keep changing.
func TestProgressShowsRealActivity(t *testing.T) {
	s, do := testServer(t)
	s.trees.keep = 0 // looks again at once, not after ten seconds
	s.home = t.TempDir()
	do("POST", "/api/deep", `{"id":"abc","name":"n","request":{"id":"abc"}}`, nil)
	dir := filepath.Join(s.work, "analyses", "abc")
	old := time.Now().Add(-30 * time.Minute)
	if err := os.WriteFile(filepath.Join(dir, "progress.json"), []byte(`{"stage":"poe2brain modules","step":2,"steps":4,"started_at":"2020-01-01T00:00:00Z","updated_at":"2020-01-01T00:00:00Z"}`), 0o644); err != nil {
		t.Fatal(err)
	}
	for f, at := range map[string]time.Time{"request.json": old, "progress.json": old.Add(2 * time.Minute)} {
		if err := os.Chtimes(filepath.Join(dir, f), at, at); err != nil {
			t.Fatal(err)
		}
	}
	quiet := func() (time.Duration, float64) {
		_, b := do("GET", "/api/deep", "", nil)
		var r struct {
			Analyses []struct{ Progress map[string]any }
		}
		if err := json.Unmarshal([]byte(b), &r); err != nil || len(r.Analyses) != 1 {
			t.Fatal(b)
		}
		at, err := time.Parse(time.RFC3339, r.Analyses[0].Progress["updated_at"].(string))
		if err != nil {
			t.Fatal(err)
		}
		return time.Since(at), r.Analyses[0].Progress["checks"].(float64)
	}
	if q, n := quiet(); q < 27*time.Minute || q > 30*time.Minute || n != 0 {
		t.Errorf("stuck run: quiet %v, %v checks", q, n)
	}
	mods := filepath.Join(s.home, "poe2-analysis", "runs", "abc", "mods")
	_ = os.MkdirAll(mods, 0o755)
	_ = os.WriteFile(filepath.Join(mods, "audit.json"), []byte("{}"), 0o644)
	_ = os.WriteFile(filepath.Join(mods, "_index.json"), []byte("{}"), 0o644)
	if q, n := quiet(); q > time.Minute || n != 1 {
		t.Errorf("working run: quiet %v, %v checks", q, n)
	}
}

func TestAheadState(t *testing.T) {
	s, _ := testServer(t)
	at := func(d time.Duration) string { return time.Now().Add(-d).UTC().Format(time.RFC3339) }
	for in, want := range map[string]any{
		`{"state":"running","stage":"Measuring","done":3,"total":47,"at":"` + at(0) + `"}`: "running",
		`{"state":"running","stage":"Measuring","at":"` + at(5*time.Minute) + `"}`:         "failed",
		`{"state":"ready","at":"` + at(5*time.Hour) + `"}`:                                 "ready",
	} {
		if a := s.aheadState([]byte(in), "abc", "x"); a == nil || a["state"] != want {
			t.Errorf("%s: %v", in, a)
		}
	}
	if s.aheadState([]byte("{"), "abc", "x") != nil {
		t.Error("half a file was accepted")
	}
}

func TestPathOfBuildingSaves(t *testing.T) {
	s, do := testServer(t)
	s.pobHome = t.TempDir()
	if _, b := do("GET", "/api/pob", "", nil); !strings.Contains(b, `"found":false`) {
		t.Fatal(b)
	}
	put := func(f, v string) {
		_ = os.MkdirAll(filepath.Dir(f), 0o755)
		if err := os.WriteFile(f, []byte(v), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	build := `<?xml version="1.0"?><PathOfBuilding2><Build level="95" className="Duelist" ascendClassName="Master at Arms" viewMode="TREE"/></PathOfBuilding2>`
	put(filepath.Join(s.pobHome, "Builds", "League", "Main & alt.xml"), build)
	put(filepath.Join(s.pobHome, "Builds", "notes.txt"), "x")
	put(filepath.Join(s.pobHome, "Builds", "other.xml"), "<PathOfBuilding/>")
	put(filepath.Join(s.pobHome, "secret.xml"), build)
	_, b := do("GET", "/api/pob", "", nil)
	if !strings.Contains(b, `"level":"95","class":"Master at Arms"`) || !strings.Contains(b, `"total":2`) || strings.Contains(b, "notes") || strings.Contains(b, "secret") {
		t.Fatal(b)
	}
	if c, b := do("GET", "/api/pob/build?file="+url.QueryEscape("League/Main & alt.xml"), "", nil); c != 200 || !strings.Contains(b, "Duelist") {
		t.Fatal(b)
	}
	for _, f := range []string{"../secret.xml", "notes.txt", "other.xml", "/etc/passwd", "gone.xml", ""} {
		if c, b := do("GET", "/api/pob/build?file="+url.QueryEscape(f), "", nil); c != 400 {
			t.Errorf("%q was read: %s", f, b)
		}
	}
	// a folder chosen in Path of Building's options wins
	other := t.TempDir()
	put(filepath.Join(other, "Moved.xml"), build)
	put(filepath.Join(s.pobHome, "Settings.xml"), `<PathOfBuilding2><Misc buildPath="`+strings.ReplaceAll(filepath.ToSlash(other), "&", "&amp;")+`/"/></PathOfBuilding2>`)
	if _, b := do("GET", "/api/pob", "", nil); !strings.Contains(b, "Moved") || strings.Contains(b, "alt") {
		t.Fatal(b)
	}
}

// The loot filter copy: our rules on top, the player's filter unchanged below, their own file untouched, and nothing
// outside the game's folder can be named.
func TestFilterCopy(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("POE2_DASHBOARD_FILTERS", dir)
	own := "Show\r\n\tBaseType == \"Mirror of Kalandra\"\r\n"
	if err := os.WriteFile(filepath.Join(dir, "NeverSink 1.filter"), []byte(own), 0o644); err != nil {
		t.Fatal(err)
	}
	_ = os.WriteFile(filepath.Join(dir, "notes.txt"), []byte("x"), 0o644)
	_, do := testServer(t)
	code, body := do("GET", "/api/filter", "", nil)
	if code != 200 || !strings.Contains(body, `"NeverSink 1.filter"`) || strings.Contains(body, "notes.txt") || !strings.Contains(body, `"made":false`) {
		t.Fatalf("list: %d %s", code, body)
	}
	rules := "#==== Exile Desk: crafting bases ====\nShow\n\tBaseType == \"Warlord Cuirass\"\n#==== Exile Desk: end ===="
	post := func(name, r string) (int, string) {
		b, _ := json.Marshal(map[string]string{"name": name, "rules": r})
		return do("POST", "/api/filter", string(b), nil)
	}
	if code, body = post("NeverSink 1.filter", rules); code != 200 || !strings.Contains(body, "NeverSink 1 + Dashboard.filter") {
		t.Fatalf("write: %d %s", code, body)
	}
	got, _ := os.ReadFile(filepath.Join(dir, "NeverSink 1 + Dashboard.filter"))
	if want := strings.ReplaceAll(rules, "\n", "\r\n") + "\r\n\r\n" + own; string(got) != want {
		t.Fatalf("copy is %q, want %q", got, want)
	}
	if b, _ := os.ReadFile(filepath.Join(dir, "NeverSink 1.filter")); string(b) != own {
		t.Fatal("the player's own filter was changed")
	}
	if code, body = do("GET", "/api/filter", "", nil); strings.Contains(body, "+ Dashboard.filter\"") || !strings.Contains(body, `"made":true`) {
		t.Fatalf("our copy is offered as a filter, or not marked made: %s", body)
	}
	for _, bad := range []string{"../x.filter", `..\x.filter`, "notes.txt", "NeverSink 1 + Dashboard.filter", "gone.filter", ""} {
		if code, _ = post(bad, rules); code == 200 {
			t.Fatalf("%q was accepted", bad)
		}
	}
	if code, _ = post("NeverSink 1.filter", "Hide\n"); code == 200 {
		t.Fatal("rules that are not the dashboard's were accepted")
	}
}

func TestCheckTheWeights(t *testing.T) {
	s, do := testServer(t)
	s.home = t.TempDir()
	get := func() map[string]any {
		c, b := do("GET", "/api/weights?id=abc", "", nil)
		var m map[string]any
		if c != 200 || json.Unmarshal([]byte(b), &m) != nil {
			t.Fatalf("%d %s", c, b)
		}
		return m
	}
	if m := get(); m["state"] != "none" || m["can"] != false {
		t.Errorf("nothing there: %v", m)
	}
	if c, b := do("POST", "/api/weights", `{"id":"abc"}`, nil); c == 200 || !strings.Contains(b, "again first") {
		t.Errorf("an analysis with nothing kept was checked: %d %s", c, b)
	}
	if c, _ := do("GET", "/api/weights?id=../x", "", nil); c == 200 {
		t.Error("a bad id was accepted")
	}
	run := filepath.Join(s.home, "poe2-analysis", "runs", "abc")
	if err := os.MkdirAll(run, 0o755); err != nil {
		t.Fatal(err)
	}
	os.WriteFile(filepath.Join(run, "ahead_kept.json"), []byte("{}"), 0o644)
	if m := get(); m["can"] != true {
		t.Errorf("kept, but cannot: %v", m)
	}
	dir := filepath.Join(s.work, "analyses", "abc")
	os.MkdirAll(dir, 0o755)
	f := filepath.Join(dir, "weights.json")
	at := func(d time.Duration) string { return time.Now().Add(-d).UTC().Format(time.RFC3339) }
	os.WriteFile(f, []byte(`{"state":"running","stage":"Defence counted double","done":2,"total":11,"at":"`+at(0)+`"}`), 0o644)
	if m := get(); m["state"] != "running" || m["done"] != float64(2) || m["total"] != float64(11) {
		t.Errorf("running: %v", m)
	}
	os.WriteFile(f, []byte(`{"state":"running","at":"`+at(5*time.Minute)+`"}`), 0o644)
	if m := get(); m["state"] != "failed" {
		t.Errorf("a dead check still runs: %v", m)
	}
	os.WriteFile(f, []byte(`{"state":"ready","at":"`+at(time.Hour)+`","result":{"steps":16,"firm":11}}`), 0o644)
	if m := get(); m["state"] != "ready" || m["result"].(map[string]any)["firm"] != float64(11) {
		t.Errorf("ready: %v", m)
	}
	if c, b := do("POST", "/api/weights", `{"id":"abc","stop":true}`, nil); c != 200 {
		t.Fatal(b)
	}
	if m := get(); m["state"] != "none" {
		t.Errorf("stopped, and still there: %v", m)
	}
	// a new analysis takes the old check with it
	os.WriteFile(f, []byte(`{"state":"ready","at":"`+at(0)+`","result":{}}`), 0o644)
	if c, b := do("POST", "/api/deep", `{"id":"abc","name":"x","request":{"by":"claude"}}`, nil); c != 200 {
		t.Fatal(b)
	}
	if m := get(); m["state"] != "none" {
		t.Errorf("a new analysis kept the old check: %v", m)
	}
}

func TestMeasureAnItem(t *testing.T) {
	s, do := testServer(t)
	s.home = t.TempDir()
	get := func() map[string]any {
		c, b := do("GET", "/api/item?id=abc", "", nil)
		var m map[string]any
		if c != 200 || json.Unmarshal([]byte(b), &m) != nil {
			t.Fatalf("%d %s", c, b)
		}
		return m
	}
	ask := `{"id":"abc","key":"k1","text":"Rarity: Rare","slots":["Ring 1","Ring 2"]}`
	if m := get(); m["state"] != "none" || m["can"] != false {
		t.Errorf("nothing there: %v", m)
	}
	if c, b := do("POST", "/api/item", ask, nil); c == 200 || !strings.Contains(b, "again first") {
		t.Errorf("an analysis with nothing kept was measured on: %d %s", c, b)
	}
	run := filepath.Join(s.home, "poe2-analysis", "runs", "abc")
	if err := os.MkdirAll(run, 0o755); err != nil {
		t.Fatal(err)
	}
	os.WriteFile(filepath.Join(run, "ahead_kept.json"), []byte("{}"), 0o644)
	if m := get(); m["can"] != false {
		t.Errorf("an older analysis has no measure.json, so it cannot: %v", m)
	}
	os.WriteFile(filepath.Join(run, "measure.json"), []byte("{}"), 0o644)
	if m := get(); m["can"] != true {
		t.Errorf("kept, but cannot: %v", m)
	}
	for _, bad := range []string{`{"id":"abc","key":"k1","text":"x","slots":["--out"]}`, `{"id":"abc","key":"../x","text":"x","slots":["Ring 1"]}`, `{"id":"../abc","key":"k1","text":"x","slots":["Ring 1"]}`,
		`{"id":"abc","key":"k1","text":"","slots":["Ring 1"]}`, `{"id":"abc","key":"k1","text":"x","slots":[]}`, `{"id":"abc","key":"k1","text":"` + strings.Repeat("x", 9000) + `","slots":["Ring 1"]}`} {
		if c, _ := do("POST", "/api/item", bad, nil); c == 200 {
			t.Errorf("accepted: %.80s", bad)
		}
	}
	dir := filepath.Join(s.work, "analyses", "abc")
	os.MkdirAll(dir, 0o755)
	f := filepath.Join(dir, "item.json")
	at := func(d time.Duration) string { return time.Now().Add(-d).UTC().Format(time.RFC3339) }
	os.WriteFile(f, []byte(`{"state":"running","key":"k1","at":"`+at(4*time.Minute)+`"}`), 0o644)
	if m := get(); m["state"] != "failed" {
		t.Errorf("a dead one still runs: %v", m)
	}
	os.WriteFile(f, []byte(`{"state":"ready","key":"k1","at":"`+at(time.Hour)+`","slots":{"Ring 1":{"dps":4.2}}}`), 0o644)
	if m := get(); m["state"] != "ready" || m["key"] != "k1" || m["slots"].(map[string]any)["Ring 1"].(map[string]any)["dps"] != 4.2 {
		t.Errorf("ready: %v", m)
	}
	if c, b := do("POST", "/api/deep", `{"id":"abc","name":"x","request":{"by":"claude"}}`, nil); c != 200 {
		t.Fatal(b)
	}
	if m := get(); m["state"] != "none" {
		t.Errorf("a new analysis kept the old item: %v", m)
	}
}

func TestLevelPlan(t *testing.T) {
	s, do := testServer(t)
	get := func() map[string]any {
		c, b := do("GET", "/api/levelplan", "", nil)
		var m map[string]any
		if c != 200 || json.Unmarshal([]byte(b), &m) != nil {
			t.Fatalf("%d %s", c, b)
		}
		return m
	}
	if m := get(); m["state"] != "none" {
		t.Errorf("nothing there: %v", m)
	}
	for _, bad := range []string{`{"asc":"--out","skill":"Sunder","act":1}`, `{"asc":"Titan","skill":"x; y","act":1}`, `{"asc":"Titan","skill":"Sunder","act":9}`, `{"asc":"Titan","skill":"Sunder","act":2,"code":"<xml>"}`, `{}`} {
		if c, b := do("POST", "/api/levelplan", bad, nil); c == 200 || !strings.Contains(b, "not something") {
			t.Errorf("%s was accepted: %d %s", bad, c, b)
		}
	}
	s.aheadRun = map[string]*exec.Cmd{"abc": exec.Command("true")}
	if c, b := do("POST", "/api/levelplan", `{"asc":"Titan","skill":"Sunder","act":1}`, nil); c == 200 || !strings.Contains(b, "an analysis is running") {
		t.Errorf("beside an analysis: %d %s", c, b)
	}
	s.aheadRun = nil
	f := s.levelFile("plan.json")
	os.MkdirAll(filepath.Dir(f), 0o755)
	at := func(d time.Duration) string { return time.Now().Add(-d).UTC().Format(time.RFC3339) }
	os.WriteFile(f, []byte(`{"state":"running","stage":"Act 2","done":1,"total":6,"asc":"Titan","at":"`+at(0)+`"}`), 0o644)
	if m := get(); m["state"] != "running" || m["stage"] != "Act 2" || m["asc"] != "Titan" {
		t.Errorf("running: %v", m)
	}
	os.WriteFile(f, []byte(`{"state":"running","at":"`+at(5*time.Minute)+`"}`), 0o644)
	if m := get(); m["state"] != "failed" {
		t.Errorf("a dead plan still runs: %v", m)
	}
	os.WriteFile(f, []byte(`{"state":"ready","at":"`+at(time.Hour)+`","result":{"acts":[1]}}`), 0o644)
	if m := get(); m["state"] != "ready" || m["result"] == nil {
		t.Errorf("ready: %v", m)
	}
	if c, b := do("POST", "/api/levelplan", `{"stop":true}`, nil); c != 200 {
		t.Fatal(b)
	}
	if m := get(); m["state"] != "none" {
		t.Errorf("cleared, and still there: %v", m)
	}
}

func TestBuildPlan(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("POE2_DASHBOARD_FILTERS", dir)
	_, do := testServer(t)
	good := `{"name":"Titan Sunder","author":"Exile Desk","passives":[{"id":"strength37","additional_text":"<b>{Act 1}"}]}`
	post := func(name, text string) (int, string) {
		b, _ := json.Marshal(map[string]string{"name": name, "text": text})
		return do("POST", "/api/buildplan", string(b), nil)
	}
	if code, body := post("Titan Sunder.build", good); code != 200 {
		t.Fatalf("write: %d %s", code, body)
	}
	if got, _ := os.ReadFile(filepath.Join(dir, "BuildPlanner", "Titan Sunder.build")); string(got) != good {
		t.Fatalf("the file is %q", got)
	}
	if code, body := post("Titan Sunder.build", good); code != 200 {
		t.Fatalf("sent again: %d %s", code, body)
	}
	for _, x := range [][2]string{{"../x.build", good}, {"x.txt", good}, {"x/y.build", good}, {"a.build", "{}"}, {"a.build", `{"name":"a","author":"me","passives":[{"id":"x"}]}`}, {"a.build", "not json"}} {
		if code, _ := post(x[0], x[1]); code == 200 {
			t.Fatalf("%q with %q was taken", x[0], x[1])
		}
	}
	own := filepath.Join(dir, "BuildPlanner", "Mine.build")
	_ = os.WriteFile(own, []byte(`{"name":"Mine","author":"someone"}`), 0o644)
	if code, _ := post("Mine.build", good); code == 200 {
		t.Fatal("a build that is not ours was written over")
	}
}

// The new name (31 Dec 2026): who had the app before keeps the folder with the characters in it, and a release is found under either name.
func TestTheNewName(t *testing.T) {
	d := t.TempDir()
	if g := named(d, "characters"); g != filepath.Join(d, "Exile Desk") {
		t.Fatalf("nothing there yet: %s", g)
	}
	_ = os.MkdirAll(filepath.Join(d, "PoE2 Dashboard", "characters"), 0o755)
	if g := named(d, "characters"); g != filepath.Join(d, "PoE2 Dashboard") {
		t.Fatalf("the characters of the old name are lost: %s", g)
	}
	_ = os.MkdirAll(filepath.Join(d, "Exile Desk"), 0o755) // an empty folder of the new name is not in use yet
	if g := named(d, "characters"); g != filepath.Join(d, "PoE2 Dashboard") {
		t.Fatalf("an empty folder won: %s", g)
	}
	_ = os.MkdirAll(filepath.Join(d, "Exile Desk", "characters"), 0o755) // started new, and an old copy was opened later
	if g := named(d, "characters"); g != filepath.Join(d, "Exile Desk") {
		t.Fatalf("the characters of the new name are lost: %s", g)
	}
	for in, want := range map[string]string{`["PoE2-Dashboard.exe","Exile-Desk.exe"]`: exeAsset, `["Exile-Desk.exe","PoE2-Dashboard.exe"]`: exeAsset, `["PoE2-Dashboard.exe"]`: oldAsset, `["notes.txt"]`: ""} {
		var names []string
		_ = json.Unmarshal([]byte(in), &names)
		b, _ := json.Marshal(M{"assets": func() (a []M) {
			for _, n := range names {
				a = append(a, M{"name": n})
			}
			return
		}()})
		var r release
		_ = json.Unmarshal(b, &r)
		if g := r.exe(); g != want {
			t.Fatalf("%s gives %q, want %q", in, g, want)
		}
	}
	if oldAsset != "PoE2-Dashboard.exe" {
		t.Fatal("copies from before the new name look for PoE2-Dashboard.exe alone")
	}
}
