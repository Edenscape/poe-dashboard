package main

import (
	"encoding/json"
	"errors"
	"html"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

// The player's own Path of Building saves: listed so a character can be added or updated without copying a code.
// Everything here only reads, and only .xml files inside the one builds folder Path of Building itself uses.

const (
	pobData     = "Path of Building (PoE2)"
	maxBuild    = 8 << 20
	maxListed   = 500
	pobHeadSize = 16 << 10
)

type pobBuild struct {
	File  string `json:"file"` // inside the builds folder, with forward slashes
	Name  string `json:"name"`
	At    string `json:"at"`
	Level string `json:"level,omitempty"`
	Class string `json:"class,omitempty"`
	mod   time.Time
	size  int64
}

type pobCache struct {
	mu   sync.Mutex
	seen map[string]pobBuild
}

var (
	buildPathRe = regexp.MustCompile(`\bbuildPath="([^"]*)"`)
	buildTagRe  = regexp.MustCompile(`<Build\b[^>]*>`)
	attrRe      = regexp.MustCompile(`\b(level|className|ascendClassName)="([^"]*)"`)
)

// pobFolder finds the builds folder: the one set in Path of Building's options, else the default next to its settings.
func (s *server) pobFolder() string {
	isDir := func(p string) bool { st, err := os.Stat(p); return err == nil && st.IsDir() }
	for _, base := range s.pobBases() {
		if b, err := os.ReadFile(filepath.Join(base, "Settings.xml")); err == nil && len(b) < maxBuild {
			if m := buildPathRe.FindSubmatch(b); m != nil {
				if p := filepath.FromSlash(html.UnescapeString(string(m[1]))); filepath.IsAbs(p) && isDir(p) {
					return filepath.Clean(p)
				}
			}
		}
		if p := filepath.Join(base, "Builds"); isDir(p) {
			return p
		}
	}
	return ""
}

func (s *server) pobBases() []string {
	if s.pobHome != "" {
		return []string{s.pobHome}
	}
	return pobPlaces()
}

func (s *server) pobList() any {
	dir := s.pobFolder()
	if dir == "" {
		return M{"found": false, "builds": []pobBuild{}}
	}
	s.pob.mu.Lock()
	defer s.pob.mu.Unlock()
	if s.pob.seen == nil {
		s.pob.seen = map[string]pobBuild{}
	}
	list, n := []pobBuild{}, 0
	_ = filepath.WalkDir(dir, func(p string, d fs.DirEntry, err error) error {
		if n++; n > 5000 {
			return fs.SkipAll
		}
		if err != nil || d.IsDir() || !d.Type().IsRegular() || !strings.EqualFold(filepath.Ext(p), ".xml") {
			return nil
		}
		st, err := d.Info()
		if err != nil || st.Size() > maxBuild {
			return nil
		}
		rel, _ := filepath.Rel(dir, p)
		b := pobBuild{File: filepath.ToSlash(rel), Name: strings.TrimSuffix(d.Name(), filepath.Ext(p)), At: st.ModTime().UTC().Format(time.RFC3339), mod: st.ModTime(), size: st.Size()}
		if old, ok := s.pob.seen[p]; ok && old.mod.Equal(b.mod) && old.size == b.size {
			b.Level, b.Class = old.Level, old.Class
		} else if !onlineOnly(st) { // a file that is only in OneDrive is not downloaded just to list it
			b.Level, b.Class = pobHead(p)
			s.pob.seen[p] = b
		}
		list = append(list, b)
		return nil
	})
	sort.Slice(list, func(i, j int) bool { return list[i].mod.After(list[j].mod) })
	total := len(list)
	if total > maxListed {
		list = list[:maxListed]
	}
	return M{"found": true, "folder": dir, "total": total, "builds": list}
}

func pobHead(p string) (level, class string) {
	f, err := os.Open(p)
	if err != nil {
		return "", ""
	}
	defer f.Close()
	b, _ := io.ReadAll(io.LimitReader(f, pobHeadSize))
	for _, m := range attrRe.FindAllSubmatch(buildTagRe.Find(b), -1) {
		v := html.UnescapeString(string(m[2]))
		switch string(m[1]) {
		case "level":
			level = v
		case "ascendClassName":
			if v != "" && v != "None" {
				class = v
			}
		case "className":
			if class == "" {
				class = v
			}
		}
	}
	return level, class
}

func (s *server) pobRead(file string) (any, error) {
	dir := s.pobFolder()
	if dir == "" {
		return nil, errors.New("Path of Building's builds folder was not found")
	}
	if !filepath.IsLocal(filepath.FromSlash(file)) || !strings.EqualFold(filepath.Ext(file), ".xml") {
		return nil, errors.New("not a saved build")
	}
	root, err := os.OpenRoot(dir) // links that lead out of the folder are refused
	if err != nil {
		return nil, errors.New("the builds folder could not be opened")
	}
	defer root.Close()
	f, err := root.Open(filepath.FromSlash(file))
	if err != nil {
		return nil, errors.New("that build could not be opened: it may have been moved or renamed")
	}
	defer f.Close()
	b, err := readAll(f, maxBuild)
	if err != nil {
		return nil, err
	}
	st, err := f.Stat()
	if err != nil {
		return nil, err
	}
	b = trimBOM(b)
	if !strings.Contains(string(b[:min(len(b), pobHeadSize)]), "<PathOfBuilding2") {
		return nil, errors.New("that file is not a Path of Building (PoE2) build")
	}
	x, _ := json.Marshal(string(b))
	return M{"xml": json.RawMessage(x), "at": st.ModTime().UTC().Format(time.RFC3339)}, nil
}
