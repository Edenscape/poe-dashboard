package main

import (
	"crypto/sha256"
	"encoding/hex"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// kept remembers what was worked out from a file and works it out again only when the file has changed. The page asks how the analyses
// are doing every four seconds, and each time every timing log and every waiting result was read and parsed again.
type kept[T any] struct {
	mu sync.Mutex
	m  map[string]keptFile[T]
}

type keptFile[T any] struct {
	mod  time.Time
	size int64
	val  T
}

// of gives work's answer for the file. What it returns is shared: a caller that changes it copies it first.
func (k *kept[T]) of(file string, work func([]byte) T) (T, error) {
	var none T
	st, err := os.Stat(file)
	k.mu.Lock()
	defer k.mu.Unlock()
	if err != nil {
		delete(k.m, file)
		return none, err
	}
	if had, ok := k.m[file]; ok && had.mod.Equal(st.ModTime()) && had.size == st.Size() {
		return had.val, nil
	}
	b, err := os.ReadFile(file)
	if err != nil {
		return none, err
	}
	v := work(b)
	if time.Since(st.ModTime()) > 2*time.Second { // one still being written can change within the same tick of the clock
		if k.m == nil {
			k.m = map[string]keptFile[T]{}
		}
		k.m[file] = keptFile[T]{st.ModTime(), st.Size(), v}
	}
	return v, nil
}

type fileAt struct {
	rel string
	mod time.Time
}

// filesUnder: the files in a folder, down to depth, 6000 entries at most. The tools' own copies of other programs are left out.
func filesUnder(root string, depth int) (out []fileAt) {
	n := 0
	_ = filepath.WalkDir(root, func(f string, d fs.DirEntry, err error) error {
		if n++; n > 6000 {
			return fs.SkipAll
		}
		if err != nil {
			return nil
		}
		rel, _ := filepath.Rel(root, f)
		if d.IsDir() {
			if name := d.Name(); f != root && (strings.Count(rel, string(filepath.Separator))+1 >= depth || name == "poe2brain" || name == "pob" || name == ".git") {
				return fs.SkipDir
			}
			return nil
		}
		if st, err := d.Info(); err == nil {
			out = append(out, fileAt{rel, st.ModTime()})
		}
		return nil
	})
	return out
}

// walks keeps a folder's list for a few seconds. The page shows when a run last did something to the nearest 20 seconds, and every run
// that is going looks through the same two folders.
type walks struct {
	keep time.Duration
	mu   sync.Mutex
	m    map[string]walked
}

type walked struct {
	at    time.Time
	files []fileAt
}

func (w *walks) under(root string, depth int) []fileAt {
	w.mu.Lock()
	defer w.mu.Unlock()
	if had, ok := w.m[root]; ok && time.Since(had.at) < w.keep {
		return had.files
	}
	if w.m == nil {
		w.m = map[string]walked{}
	}
	w.m[root] = walked{time.Now(), filesUnder(root, depth)}
	return w.m[root].files
}

// pageMark is a page file's fingerprint. The window may keep the file, but asks each time whether it is still the same one: a new version
// of the app shows its own files at once, and an unchanged one is neither sent nor compiled again.
func (s *server) pageMark(p string) string {
	p = strings.TrimPrefix(path.Clean("/"+p), "/")
	if p == "" {
		p = "index.html"
	}
	if m, ok := s.marks.Load(p); ok {
		return m.(string)
	}
	b, err := fs.ReadFile(s.web, p)
	if err != nil {
		return ""
	}
	h := sha256.Sum256(b)
	m := `"` + hex.EncodeToString(h[:12]) + `"`
	s.marks.Store(p, m)
	return m
}
