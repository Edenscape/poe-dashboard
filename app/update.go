package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// Updates come from this repository's latest GitHub release: the page shows a notice, the player presses Update,
// the new .exe is downloaded, checked against the SHA-256 GitHub lists for it, swapped in, and the app restarts.

// The app was PoE2-Dashboard.exe until 31 Dec 2026, and copies from before look for that name alone: every release carries the same file
// under both (release.yml). Leaving the old one out would cut them off from updates for good.
const (
	exeAsset = "Exile-Desk.exe"
	oldAsset = "PoE2-Dashboard.exe"
)

var githubAPI = "https://api.github.com" // changed by the tests

type release struct {
	Tag    string `json:"tag_name"`
	Body   string `json:"body"`
	Page   string `json:"html_url"`
	Assets []struct {
		Name   string `json:"name"`
		URL    string `json:"browser_download_url"`
		Digest string `json:"digest"`
		Size   int64  `json:"size"`
	} `json:"assets"`
}

func get(url string, timeout time.Duration, max int64) ([]byte, error) {
	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "poe2-dashboard")
	res, err := (&http.Client{Timeout: timeout}).Do(req)
	if err != nil {
		return nil, errors.New("could not reach GitHub")
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return nil, fmt.Errorf("GitHub answered %d", res.StatusCode)
	}
	return readAll(res.Body, max)
}

// exe: which file of the release is the app, by its new name if it is there. "" when neither is.
func (r *release) exe() (name string) {
	for _, a := range r.Assets {
		if a.Name == exeAsset || a.Name == oldAsset && name == "" {
			name = a.Name
		}
	}
	return name
}

func (s *server) latest() (*release, error) {
	b, err := get(githubAPI+"/repos/"+s.repo+"/releases/latest", 15*time.Second, 1<<20)
	if err != nil {
		return nil, err
	}
	var rel release
	if err := json.Unmarshal(b, &rel); err != nil {
		return nil, err
	}
	return &rel, nil
}

func (s *server) checkUpdate() (any, error) {
	rel, err := s.latest()
	if err != nil {
		return nil, err
	}
	v := strings.TrimPrefix(rel.Tag, "v")
	return M{"version": v, "newer": rel.exe() != "" && newer(v, s.version), "download": rel.Page}, nil
}

func (s *server) applyUpdate() error {
	s.updateMu.Lock()
	defer s.updateMu.Unlock()
	rel, err := s.latest()
	if err != nil {
		return err
	}
	if !newer(strings.TrimPrefix(rel.Tag, "v"), s.version) {
		return errors.New("you already have the latest version")
	}
	name := rel.exe()
	for _, a := range rel.Assets {
		if a.Name != name {
			continue
		}
		if !strings.HasPrefix(a.URL, "https://github.com/"+s.repo+"/releases/download/") && githubAPI == "https://api.github.com" {
			return errors.New("the update is not from the dashboard's own GitHub page")
		}
		want := strings.TrimPrefix(a.Digest, "sha256:")
		if len(want) != 64 {
			return errors.New("GitHub lists no checksum for the update, so it was not installed")
		}
		b, err := get(a.URL, 10*time.Minute, 200<<20)
		if err != nil {
			return err
		}
		sum := sha256.Sum256(b)
		if !strings.EqualFold(hex.EncodeToString(sum[:]), want) {
			return errors.New("the download did not match its checksum, so it was not installed")
		}
		return s.swapExe(b)
	}
	return errors.New("the latest release has no app file")
}

// Windows lets a running .exe be renamed but not overwritten: move it aside, put the new one in its place, start that.
func (s *server) swapExe(b []byte) error {
	self, err := os.Executable()
	if err != nil {
		return err
	}
	fresh, old := self+".new", self+".old"
	if err := os.WriteFile(fresh, b, 0o755); err != nil {
		return fmt.Errorf("could not write next to the app (%s): move the app to a folder you own, such as Desktop or Documents", filepath.Dir(self))
	}
	_ = os.Remove(old)
	if err := os.Rename(self, old); err != nil {
		_ = os.Remove(fresh)
		return err
	}
	if err := os.Rename(fresh, self); err != nil {
		_ = os.Rename(old, self)
		return err
	}
	releaseInstance()
	if err := startDetached(self, "--updated"); err != nil {
		return fmt.Errorf("updated, but the new version did not start by itself: close this window and open the app again")
	}
	go func() { time.Sleep(700 * time.Millisecond); s.close() }()
	return nil
}

func (s *server) close() {
	if s.quit != nil {
		s.quit()
		return
	}
	os.Exit(0)
}

func removeOldExe() {
	if self, err := os.Executable(); err == nil {
		_ = os.Remove(self + ".old")
	}
}

func newer(a, b string) bool {
	pa, pb := strings.FieldsFunc(a, isSep), strings.FieldsFunc(b, isSep)
	for i := 0; i < len(pa) || i < len(pb); i++ {
		x, y := 0, 0
		if i < len(pa) {
			x, _ = strconv.Atoi(pa[i])
		}
		if i < len(pb) {
			y, _ = strconv.Atoi(pb[i])
		}
		if x != y {
			return x > y
		}
	}
	return false
}

func isSep(r rune) bool { return r == '.' || r == '-' }
