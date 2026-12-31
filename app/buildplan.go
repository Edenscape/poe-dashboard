package main

// A plan the game shows on its own passive tree: a .build file in Documents\My Games\Path of Exile 2\BuildPlanner, which the game
// watches (pathofexile.com/developer/docs/game, Build Planner). The page makes the file (src/planner.js); this only looks it over
// and saves it. A plan sent again takes the place of the one with the same name.

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"regexp"
)

const maxPlan = 1 << 20

const planAuthor = "Exile Desk" // "Poe Dashboard" until 31 Dec 2026: a plan of that name is ours too

var buildName = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9 _.-]{0,63}\.build$`)

func (s *server) buildPlanWrite(name, text string) (any, error) {
	dir := filterFolder() // the same folder the loot filters are in
	if dir == "" {
		return nil, errors.New("the game's folder was not found (Documents, My Games, Path of Exile 2). Open the game once, then try again")
	}
	var b struct {
		Name, Author string
		Passives     []struct{ ID string }
	}
	if !buildName.MatchString(name) || len(text) > maxPlan || json.Unmarshal([]byte(text), &b) != nil || b.Name == "" || b.Author != planAuthor || len(b.Passives) == 0 {
		return nil, errors.New("that is not one of the dashboard's plans")
	}
	dir = filepath.Join(dir, "BuildPlanner")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, errors.New("the game's BuildPlanner folder could not be made: " + err.Error())
	}
	dst := filepath.Join(dir, name)
	if old, err := os.ReadFile(dst); err == nil { // a build of the player's own that has the same name stays
		var o struct{ Author string }
		if json.Unmarshal(trimBOM(old), &o) != nil || o.Author != planAuthor && o.Author != "Poe Dashboard" {
			return nil, errors.New("a build called " + name + " that is not from the dashboard is in that folder already")
		}
	}
	tmp := dst + ".tmp"
	if err := os.WriteFile(tmp, []byte(text), 0o644); err != nil {
		return nil, errors.New("the plan could not be saved: " + err.Error())
	}
	if err := os.Rename(tmp, dst); err != nil {
		_ = os.Remove(tmp)
		return nil, errors.New("the plan could not be saved: " + err.Error())
	}
	return M{"ok": true, "file": name, "folder": dir}, nil
}
