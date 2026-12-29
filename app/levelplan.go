package main

import (
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"time"
)

/* A levelling plan for a character that is not made yet (claude-kit/scripts/levelplan.py): ten minutes or so of measuring in the
   background, one plan at a time. The page asks for the state, saves the plan with the player's own files (src/level.js) and clears it. */

const levelJob = "l:plan" // what stopAhead knows it by: no character has a colon in its id

var (
	planName = regexp.MustCompile(`^[A-Za-z][A-Za-z ,:'-]{1,59}$`)
	planCode = regexp.MustCompile(`^[A-Za-z0-9+/=_-]+$`)
)

func (s *server) levelFile(name string) string { return filepath.Join(s.work, "levelling", name) }

// topBuild: a top player's build the player copied from poe.ninja, as the page read it: who it is of stays out.
type topBuild struct {
	Asc   string   `json:"asc"`
	Cls   string   `json:"cls"`
	Level int      `json:"level"`
	Nodes []int    `json:"nodes"`
	Sup   []string `json:"sup"`
}

// levelHave: what a plan being checked has taken by now, in place of a build code.
type levelHave struct {
	Nodes []int `json:"nodes"`
	Level int   `json:"level"`
}

func (s *server) levelStart(asc, skill, weapon, code string, act int, top []topBuild, have *levelHave) error {
	if len(top) > 20 {
		top = top[:20]
	}
	if !planName.MatchString(asc) || !planName.MatchString(skill) || (weapon != "" && !planName.MatchString(weapon)) || act < 1 || act > 6 || (code != "" && (len(code) > 300000 || !planCode.MatchString(code))) {
		return errors.New("that is not something a plan can be made for")
	}
	s.aheadMu.Lock()
	busy := false
	for k := range s.aheadRun {
		busy = busy || k != levelJob
	}
	s.aheadMu.Unlock()
	if busy {
		return errors.New("an analysis is running: make the plan when it is done")
	}
	if err := s.writeKit(); err != nil {
		return err
	}
	if err := os.MkdirAll(s.levelFile(""), 0o755); err != nil {
		return err
	}
	if err := s.levelStop(); err != nil {
		return err
	}
	args := []string{"--asc", asc, "--skill", skill, "--act", strconv.Itoa(act), "--state", s.levelFile("plan.json")}
	if weapon != "" {
		args = append(args, "--weapon", weapon)
	}
	if code != "" {
		if err := os.WriteFile(s.levelFile("code.txt"), []byte(code), 0o644); err != nil {
			return err
		}
		args = append(args, "--code-file", s.levelFile("code.txt"))
	}
	for _, f := range []struct {
		on         bool
		flag, name string
		v          any
	}{{len(top) > 0, "--top-file", "top.json", top}, {code == "" && have != nil && len(have.Nodes) > 0, "--have-file", "have.json", have}} {
		if !f.on {
			continue
		}
		b, err := json.Marshal(f.v)
		if err != nil {
			return err
		}
		if err := os.WriteFile(s.levelFile(f.name), b, 0o644); err != nil {
			return err
		}
		args = append(args, f.flag, s.levelFile(f.name))
	}
	return s.startScript(levelJob, filepath.Join("levelling", "plan"), "levelplan.py", args...)
}

// levelStop: stopped by the player, or the plan is saved.
func (s *server) levelStop() error {
	s.stopAhead(levelJob)
	for _, f := range []string{"plan.json", "code.txt", "top.json", "have.json"} {
		if err := os.Remove(s.levelFile(f)); err != nil && !errors.Is(err, fs.ErrNotExist) {
			return err
		}
	}
	return nil
}

// levelState: a plan that has written nothing for two minutes has died (levelplan.py writes every five seconds).
func (s *server) levelState() (any, error) {
	s.aheadMu.Lock()
	on := s.aheadRun[levelJob] != nil
	s.aheadMu.Unlock()
	b, err := os.ReadFile(s.levelFile("plan.json"))
	if err != nil {
		if on {
			return M{"state": "running", "stage": "Getting ready"}, nil
		}
		return M{"state": "none"}, nil
	}
	var w struct {
		State, Stage, At, Error, Asc, Skill string
		Done, Total                         int
		Result                              json.RawMessage
	}
	if json.Unmarshal(trimBOM(b), &w) != nil || w.State == "" {
		return M{"state": "running", "stage": "Getting ready"}, nil
	}
	if t, err := time.Parse(time.RFC3339, w.At); w.State == "running" && (err != nil || time.Since(t) > 2*time.Minute) {
		w.State, w.Error = "failed", "it stopped"
	}
	out := M{"state": w.State, "stage": w.Stage, "done": w.Done, "total": w.Total, "error": w.Error, "asc": w.Asc, "skill": w.Skill}
	if w.State == "ready" && json.Valid(w.Result) {
		out["result"] = w.Result
	}
	return out, nil
}
