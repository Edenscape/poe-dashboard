package main

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// What a full drive leaves behind (3 Jan 2027): a state that says it is running, and a log that broke off.
const fullDrive = "Exception in thread Thread-1 (beat):\nOSError: [Errno 28] No space left on device\n\nDuring handling of the above exception, another exception occurred:\n\nobject type name: OSError\nobject repr     : \nlost sys.stderr\n"

func TestWhyItStopped(t *testing.T) {
	at := time.Now().Add(-5 * time.Minute).UTC()
	state := func(more string) string {
		return `{"state":"running","stage":"Choosing upgrades","done":3,"total":9,"started_at":"` + at.Add(-331*time.Second).Format(time.RFC3339) + `","at":"` + at.Format(time.RFC3339) + `"` + more + `}`
	}
	failed := func(why string) string {
		b, _ := json.Marshal(why)
		return strings.Replace(state(`,"error":`+string(b)), "running", "failed", 1)
	}
	for name, c := range map[string]struct {
		state, log  string
		room        uint64
		alive, ends bool
		want, not   []string // want[0]: in the first line
	}{
		"full drive":           {state(""), fullDrive, 12 << 20, false, true, []string{"is full (12 MB free)", "Claude would stop in the same way", "Step: Choosing upgrades, 3 of 9 done", "5 min 31 s after", "Errno 28", "Exit code: 1", "analyses/abc/ahead.log"}, nil},
		"full, log empty":      {state(""), "", 5 << 20, false, false, []string{"is full (5 MB free)"}, []string{"Full log"}},
		"full, room again":     {state(""), fullDrive, 40 << 30, false, false, []string{"has 40 GB free now, so you can run it again"}, []string{"Claude would"}},
		"full, script said so": {failed("OSError: [Errno 28] No space left on device"), "", 40 << 30, false, true, []string{"was full"}, nil},
		"memory":               {failed("run_modules.py failed: MemoryError"), "", 40 << 30, false, true, []string{"ran out of memory during", "run_modules.py failed"}, nil},
		"the script's words":   {failed("Path of Building reads no damage for Smash. Choose another main skill."), "", 40 << 30, false, true, []string{"Path of Building reads no damage for Smash"}, []string{"Error:"}},
		"an error":             {failed("prep_build.py failed: KeyError: 'x'"), "", 40 << 30, false, true, []string{`an error during "Choosing upgrades"`, "KeyError: 'x'"}, nil},
		"an error in the log":  {state(""), "Traceback\nValueError: bad tree\n", 40 << 30, false, true, []string{"ran into an error", "Error: ValueError: bad tree"}, nil},
		"held file":            {state(""), "PermissionError: [WinError 32] in use\n", 40 << 30, false, true, []string{"Windows did not let it"}, nil},
		"silent but there":     {state(""), "", 40 << 30, true, false, []string{"stopped answering"}, []string{"Exit code"}},
		"gone without a word":  {state(""), "", 40 << 30, false, true, []string{"closed by itself"}, nil},
		"the app was closed":   {state(""), "", 40 << 30, false, false, []string{"app or the PC was closed"}, nil},
	} {
		s, do := testServer(t)
		s.home = t.TempDir()
		s.room = func(string) (uint64, error) { return c.room, nil }
		if c.alive {
			s.aheadRun = map[string]*exec.Cmd{"abc": exec.Command("true")}
		}
		if c.ends {
			s.aheadEnd = map[string]int{"abc": 1}
		}
		dir := filepath.Join(s.work, "analyses", "abc")
		_ = os.MkdirAll(dir, 0o755)
		_ = os.WriteFile(filepath.Join(dir, "ahead.json"), []byte(c.state), 0o644)
		if c.log != "" {
			_ = os.WriteFile(filepath.Join(dir, "ahead.log"), []byte(c.log), 0o644)
		}
		_, b := do("GET", "/api/deep", "", nil)
		var r struct {
			Analyses []struct{ Ahead struct{ State, Error string } }
		}
		if err := json.Unmarshal([]byte(b), &r); err != nil || len(r.Analyses) != 1 || r.Analyses[0].Ahead.State != "failed" {
			t.Fatalf("%s: %v %s", name, err, b)
		}
		why := r.Analyses[0].Ahead.Error
		head, _, _ := strings.Cut(why, "\n")
		if !strings.Contains(head, c.want[0]) {
			t.Errorf("%s: first line %q", name, head)
		}
		for _, w := range c.want {
			if !strings.Contains(why, w) {
				t.Errorf("%s: no %q in\n%s", name, w, why)
			}
		}
		for _, w := range append(c.not, "it stopped") {
			if strings.Contains(why, w) {
				t.Errorf("%s: %q in\n%s", name, w, why)
			}
		}
	}
}

// With the drive full nothing is started, and what the last analysis left is not touched.
func TestNoRoomToStart(t *testing.T) {
	s, do := testServer(t)
	s.room = func(string) (uint64, error) { return 300 << 20, nil }
	dir := filepath.Join(s.work, "analyses", "abc")
	_ = os.MkdirAll(dir, 0o755)
	_ = os.WriteFile(filepath.Join(dir, "result.json"), []byte("{}"), 0o644)
	c, b := do("POST", "/api/deep", `{"id":"abc","name":"X","request":{"id":"abc","by":"claude"}}`, nil)
	if c == 200 || !strings.Contains(b, "only 300 MB free") {
		t.Errorf("%d %s", c, b)
	}
	if _, err := os.Stat(filepath.Join(dir, "result.json")); err != nil {
		t.Error(err)
	}
	if n, err := freeSpace(t.TempDir()); err != nil || n == 0 {
		t.Errorf("free space: %d %v", n, err)
	}
}
