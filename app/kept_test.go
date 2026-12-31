package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestPageFilesAreKeptUntilTheyChange(t *testing.T) {
	s, _ := testServer(t)
	get := func(path, mark string) *httptest.ResponseRecorder {
		r := httptest.NewRequest("GET", "http://"+s.host+path, nil)
		r.AddCookie(&http.Cookie{Name: "k", Value: s.key})
		if mark != "" {
			r.Header.Set("If-None-Match", mark)
		}
		w := httptest.NewRecorder()
		s.ServeHTTP(w, r)
		return w
	}
	first := get("/", "")
	mark := first.Header().Get("ETag")
	if first.Code != 200 || first.Body.String() != "page" || mark == "" || first.Header().Get("Cache-Control") != "no-cache" {
		t.Fatalf("first: %d %q %q", first.Code, mark, first.Header().Get("Cache-Control"))
	}
	if again := get("/", mark); again.Code != 304 || again.Body.Len() != 0 {
		t.Errorf("the same file was sent again: %d, %d bytes", again.Code, again.Body.Len())
	}
	if other := get("/", `"another version"`); other.Code != 200 || other.Body.String() != "page" {
		t.Errorf("a changed file was not sent: %d", other.Code)
	}
	if a := get("/api/store", ""); a.Header().Get("Cache-Control") != "no-store" || a.Header().Get("ETag") != "" {
		t.Error("saved characters may not be kept by the browser")
	}
	if g := get("/not-there.js", ""); g.Code != 404 || g.Header().Get("ETag") != "" {
		t.Errorf("a missing file: %d", g.Code)
	}
}

func TestAFileIsReadAgainOnlyWhenItChanged(t *testing.T) {
	f := filepath.Join(t.TempDir(), "a")
	var k kept[string]
	n := 0
	read := func() string {
		v, err := k.of(f, func(b []byte) string { n++; return string(b) })
		if err != nil {
			return "gone"
		}
		return v
	}
	put := func(v string, age time.Duration) {
		_ = os.WriteFile(f, []byte(v), 0o644)
		at := time.Now().Add(-age)
		_ = os.Chtimes(f, at, at)
	}
	put("one", time.Minute)
	if a, b := read(), read(); a != "one" || b != "one" || n != 1 {
		t.Errorf("read %d times: %s %s", n, a, b)
	}
	put("two", 30*time.Second)
	if v := read(); v != "two" || n != 2 {
		t.Errorf("after a change: %s, read %d times", v, n)
	}
	put("new", 0) // just written: it may not be whole yet
	read()
	if read(); n != 4 {
		t.Errorf("a file still being written was read %d times", n-2)
	}
	_ = os.Remove(f)
	if v := read(); v != "gone" {
		t.Errorf("removed: %s", v)
	}
}

// busyWork: thirty characters with a log each, a result nobody took, the engine's folder, and one run going.
func busyWork(t testing.TB, s *server) {
	h := filepath.Join(s.work, "home")
	s.home = h
	old := time.Now().Add(-time.Hour)
	put := func(p, v string, at time.Time) {
		_ = os.MkdirAll(filepath.Dir(p), 0o755)
		if err := os.WriteFile(p, []byte(v), 0o644); err != nil {
			t.Fatal(err)
		}
		_ = os.Chtimes(p, at, at)
	}
	log := ""
	for i := range 12 {
		log += old.Add(time.Duration(i)*time.Minute).Format("=== 2006-01-02 15:04:05") + "  x\n" + strings.Repeat("02:24:25    1:13  app     lineage gems               0:50\n", 60)
	}
	for i := range 30 {
		put(filepath.Join(h, "poe2-analysis", "runs", fmt.Sprint("c", i), "timing.log"), log, old)
		for j := range 120 {
			put(filepath.Join(h, "poe2-analysis", "runs", fmt.Sprint("c", i), "mods", fmt.Sprint(j, ".json")), "{}", old)
		}
	}
	big, _ := json.Marshal(M{"kind": "x", "text": strings.Repeat("a line of an analysis ", 15000)})
	for i := range 3 {
		put(filepath.Join(s.work, "analyses", fmt.Sprint("gone", i), "result.json"), string(big), old)
	}
	now := time.Now()
	put(filepath.Join(s.work, "analyses", "c1", "request.json"), "{}", now.Add(-time.Minute))
	put(filepath.Join(s.work, "analyses", "c1", "progress.json"), `{"stage":"x"}`, now)
}

func TestTheTimeLeftDoesNotDriftWithEveryLook(t *testing.T) {
	s, _ := testServer(t)
	busyWork(t, s)
	dir := filepath.Join(s.work, "analyses", "c1")
	start := time.Now().Add(-90 * time.Second)
	_ = os.Chtimes(filepath.Join(dir, "request.json"), start, start)
	f := filepath.Join(s.runsDir(), "c1", "timing.log")
	_ = os.WriteFile(f, []byte(start.Add(20*time.Second).Format("=== 2006-01-02 15:04:05")+"  x\n02:00:05    0:05  app     tools                      0:05\n02:00:20    0:20  app     build check                0:15\n"), 0o644)
	at := time.Now().Add(-10 * time.Second)
	_ = os.Chtimes(f, at, at) // old enough to be kept
	first := s.eta("c1", dir)["left"].(int)
	for range 5 {
		s.eta("c1", dir)
	}
	if last := s.eta("c1", dir)["left"].(int); last > first || last < first-2 {
		t.Errorf("the time left went from %d to %d s by looking at it", first, last)
	}
	if runs, _ := s.logs.of(f, parseTiming); runs[0].steps[0].end != 5 {
		t.Errorf("the kept log was changed: %v", runs[0].steps[0].end)
	}
}

func BenchmarkHowAreTheAnalyses(b *testing.B) {
	h := b.TempDir()
	s := &server{work: filepath.Join(h, "work")}
	s.trees.keep = 10 * time.Second
	busyWork(b, s)
	b.ResetTimer()
	for b.Loop() {
		s.deepList()
	}
}
