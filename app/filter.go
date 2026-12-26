package main

// The loot filter rules the crafting page writes (crafting bases worth picking up) go on top of a copy of the player's own
// filter. The game reads filters from Documents\My Games\Path of Exile 2 and stops at the first rule that matches an item, so
// the copy is: our rules, then the chosen filter unchanged. The player's own file is never written to.

import (
	"errors"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

const (
	filterMark = " + Dashboard.filter"  // the end of every file this app writes: those are never offered as a filter to copy
	filterTop  = "#==== PoE2 Dashboard" // every block of rules starts and ends with a line that begins like this
	maxFilter  = 8 << 20
)

// filterFolder: the first of the game's filter folders that exists.
func filterFolder() string {
	for _, p := range filterPlaces() {
		if st, err := os.Stat(p); err == nil && st.IsDir() {
			return p
		}
	}
	return ""
}

func (s *server) filterList() any {
	dir := filterFolder()
	type one struct {
		Name string `json:"name"`
		At   string `json:"at"`
		Made bool   `json:"made"` // a copy with the dashboard's rules already exists next to it
	}
	out := []one{}
	if dir == "" {
		return M{"folder": "", "filters": out}
	}
	ents, _ := os.ReadDir(dir)
	for _, e := range ents {
		n := e.Name()
		if e.IsDir() || !strings.HasSuffix(strings.ToLower(n), ".filter") || strings.HasSuffix(n, filterMark) {
			continue
		}
		st, err := e.Info()
		if err != nil || st.Size() > maxFilter {
			continue
		}
		_, err = os.Stat(filepath.Join(dir, filterCopyName(n)))
		out = append(out, one{Name: n, At: st.ModTime().UTC().Format(time.RFC3339), Made: err == nil})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].At > out[j].At }) // the newest first: usually the one in use
	return M{"folder": dir, "filters": out}
}

func filterCopyName(n string) string { return strings.TrimSuffix(n, filepath.Ext(n)) + filterMark }

// filterWrite puts rules on top of a copy of the filter called name, and says what the copy is called.
func (s *server) filterWrite(name, rules string) (any, error) {
	dir := filterFolder()
	if dir == "" {
		return nil, errors.New("the game's filter folder was not found (Documents, My Games, Path of Exile 2). Open the game once, or copy the rules and paste them at the top of your filter")
	}
	if name == "" || name != filepath.Base(name) || strings.ContainsAny(name, `/\:`) || !strings.HasSuffix(strings.ToLower(name), ".filter") || strings.HasSuffix(name, filterMark) {
		return nil, errors.New("pick one of the filters in the list")
	}
	rules = strings.ReplaceAll(rules, "\r\n", "\n")
	if len(rules) == 0 || len(rules) > 256<<10 || !strings.HasPrefix(rules, filterTop) || strings.ContainsRune(rules, 0) {
		return nil, errors.New("those are not the dashboard's filter rules")
	}
	src := filepath.Join(dir, name)
	st, err := os.Stat(src)
	if err != nil || st.IsDir() || st.Size() > maxFilter {
		return nil, errors.New("that filter is no longer in the folder. Reload the list")
	}
	body, err := os.ReadFile(src)
	if err != nil {
		return nil, errors.New("that filter could not be read: " + err.Error())
	}
	nl := "\n"
	if strings.Contains(string(body), "\r\n") { // keep the file's own line ends
		nl = "\r\n"
	}
	text := strings.ReplaceAll(strings.TrimRight(rules, "\n"), "\n", nl) + nl + nl + string(body)
	dst := filepath.Join(dir, filterCopyName(name))
	tmp := dst + ".tmp"
	if err := os.WriteFile(tmp, []byte(text), 0o644); err != nil {
		return nil, errors.New("the copy could not be written: " + err.Error())
	}
	if err := os.Rename(tmp, dst); err != nil {
		_ = os.Remove(tmp)
		return nil, errors.New("the copy could not be written: " + err.Error())
	}
	return M{"ok": true, "file": filepath.Base(dst), "folder": dir}, nil
}
