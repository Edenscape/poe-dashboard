package main

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"
)

/* ---------- how much longer the deep analysis takes ----------
   An analysis goes through seven stages. What is left is: the rest of the stage it is in, plus the usual time of the stages still
   to come. "Usual" is learned from the timing logs of earlier runs on this PC (claude-kit/scripts/timelog.py), so it gets better
   with every run; the stages that count their work (modules, measuring the plan) use the real count. */

const (
	stTools = iota
	stCheck
	stModules
	stLineage
	stPlan    // Claude reads and plans
	stMeasure // the plan, what-ifs and live figures
	stWrite   // Claude writes it up
	stages
)

// what to expect before there are runs to learn from: a small refresh, and a full analysis (modules: seconds each)
var usualStage = [2][stages]float64{{6, 15, 5.7, 50, 40, 150, 85}, {10, 25, 5.7, 50, 120, 200, 130}}

// the app doing it all by itself chooses and writes in much less time than Claude does
var autoStage = [stages]float64{stPlan: 75, stWrite: 12}

const fullModules = 47

type step struct {
	end, took  float64 // seconds into the run, seconds it took
	name, note string
}
type timedRun struct {
	start time.Time
	steps []step
	total float64 // 0: not finished
	auto  bool    // done by the app, without Claude
}

var (
	headLine = regexp.MustCompile(`^=== (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)`)
	stepLine = regexp.MustCompile(`^\d\d:\d\d:\d\d\s+(\d+):(\d\d)  (\S+)\s+(.*?)\s{2,}(\d+):(\d\d)(?:\s\s(.*))?$`)
	doneLine = regexp.MustCompile(`the result is in the dashboard: (\d+):(\d\d)`)
	measured = regexp.MustCompile(`(\d+) measured`)
)

func minSec(m, s string) float64 {
	a, _ := strconv.Atoi(m)
	b, _ := strconv.Atoi(s)
	return float64(a*60 + b)
}

func parseTiming(b []byte) (runs []timedRun) {
	for _, l := range strings.Split(string(b), "\n") {
		l = strings.TrimRight(l, "\r ")
		if m := headLine.FindStringSubmatch(l); m != nil {
			t, _ := time.ParseInLocation("2006-01-02 15:04:05", m[1], time.Local)
			runs = append(runs, timedRun{start: t, auto: strings.HasSuffix(l, ", by the app")})
			continue
		}
		if len(runs) == 0 {
			continue
		}
		r := &runs[len(runs)-1]
		if m := doneLine.FindStringSubmatch(l); m != nil {
			r.total = minSec(m[1], m[2])
		} else if m := stepLine.FindStringSubmatch(l); m != nil && m[3] != "behind" {
			r.steps = append(r.steps, step{minSec(m[1], m[2]), minSec(m[5], m[6]), strings.TrimSpace(m[4]), m[7]})
		}
	}
	return runs
}

// marks: when each stage ended, in seconds into the run (-1: not yet), and how many modules were measured (-1: not known).
func (r timedRun) marks() (end [stages]float64, modules int) {
	for i := range end {
		end[i] = -1
	}
	modules = -1
	for _, s := range r.steps {
		switch s.name {
		case "tools":
			end[stTools] = s.end
		case "main skill", "build check", "check with conditions":
			if end[stModules] < 0 {
				end[stCheck] = s.end
			}
		case "modules":
			if end[stPlan] < 0 {
				end[stModules] = s.end
				if m := measured.FindStringSubmatch(s.note); m != nil {
					modules, _ = strconv.Atoi(m[1])
				}
			}
		case "ready for Claude", "lineage gems":
			if end[stPlan] < 0 {
				end[stLineage] = s.end
			}
		case "measuring the plan": // the full one ends the planning; a quick look at the plan alone (--only stack) is part of it
			if end[stMeasure] < 0 && strings.Contains(s.note, "whatif") {
				end[stPlan], end[stMeasure] = s.end-s.took, s.end
			}
		}
	}
	if r.total > 0 {
		end[stWrite] = r.total
	}
	return end, modules
}

func class(modules int) int {
	if modules >= 0 && modules <= 10 {
		return 0
	}
	return 1
}

// usual: the typical time of each stage on this PC, for a small refresh or a big run.
func usual(runs []timedRun, big int, auto bool) [stages]float64 {
	var seen [stages][]float64
	for _, r := range runs {
		end, n := r.marks()
		at := 0.0
		for i := 0; i < stages; i++ {
			if end[i] < 0 {
				break
			}
			d := end[i] - at
			at = end[i]
			if d < 0 || d > 1500 { // left alone, or a clock that jumped
				continue
			}
			switch {
			case i == stModules:
				if n >= 10 {
					seen[i] = append(seen[i], d/float64(n))
				}
			case i <= stLineage || i == stMeasure && class(n) == big || class(n) == big && r.auto == auto:
				seen[i] = append(seen[i], d)
			}
		}
	}
	u := usualStage[big]
	if auto {
		u[stPlan], u[stWrite] = autoStage[stPlan], autoStage[stWrite]
	}
	for i, v := range seen {
		if len(v) > 7 {
			v = v[len(v)-7:]
		}
		if len(v) == 0 {
			continue
		}
		if len(v) < 3 { // one or two runs: the first guess still counts for one
			sum := u[i]
			for _, x := range v {
				sum += x
			}
			u[i] = sum / float64(len(v)+1)
			continue
		}
		v = append([]float64{}, v...)
		sort.Float64s(v)
		u[i] = (v[(len(v)-1)/2] + v[len(v)/2]) / 2
	}
	return u
}

// rest: what is left of a stage that usually takes m seconds and has been going for t. A stage that runs over is not "0 left".
func rest(m, t float64) float64 {
	if t < 0 {
		t = 0
	}
	return max(m-t, 0.15*max(m, t)+3)
}

type etaIn struct {
	runs        []timedRun // earlier runs on this PC, oldest first
	cur         *timedRun  // this run, as far as it is
	now         float64    // seconds since the button was pressed
	stage       string     // what the app's own part is doing (ahead.json)
	done, total int
	auto        bool    // the app does it all: nobody has to press Send
	claude      float64 // when Claude started, -1: not yet
	expect      int     // modules this run will probably measure
	measuring   *struct {
		Started, At, Left float64
		Full              bool
	} // times as seconds into the run
}

// timeLeft gives the seconds left and which stage it is in.
func timeLeft(in etaIn) (float64, int) {
	var end [stages]float64
	n := -1
	if in.cur != nil {
		end, n = in.cur.marks()
	} else {
		for i := range end {
			end[i] = -1
		}
	}
	if n < 0 {
		n = in.expect
		if in.total > 0 {
			n = in.total
		}
	}
	u := usual(in.runs, class(n), in.auto)
	per := u[stModules]
	u[stModules] = 2 + per*float64(n)
	at := 0
	for i := stWrite; i >= 0; i-- {
		if end[i] >= 0 {
			at = i + 1
			break
		}
	}
	since := 0.0
	if at > 0 {
		since = end[min(at, stages)-1]
	}
	if at == stCheck && in.stage == "Measuring" {
		at = stModules
	} else if at == stModules && in.stage == "Checking the build" { // one of its checks is done, not all
		at, since = stCheck, max(0, end[stTools])
	}
	m := in.measuring
	if at == stPlan && m != nil && m.Full {
		at = stMeasure
	}
	if at > stWrite {
		return 0, stWrite
	}
	t, left := in.now-since, 0.0
	switch at {
	case stModules:
		left = rest(u[at], t)
		if in.total > 0 && in.done > 0 { // the real speed of this run, more and more as it goes on
			left = float64(max(0, in.total-in.done))*(max(0, t-6)+8*per)/float64(in.done+8) + 1 // 6 s to get going
		}
	case stPlan:
		if in.auto {
			left = rest(u[at], t)
		} else if in.claude < 0 { // waiting for the player to press Send: Claude's part has not begun
			left = u[at]
		} else {
			left = rest(u[at], in.now-max(since, in.claude))
		}
		if m != nil {
			left = max(left, m.Left+15)
		}
	case stMeasure:
		left = max(1, m.Left-(in.now-m.At))
	case stWrite:
		left = rest(u[at], t)
		if m != nil && m.Full { // measured again after a change
			left = max(1, m.Left-(in.now-m.At)) + u[at]*0.7
		}
	default:
		left = rest(u[at], t)
	}
	for i := at + 1; i < stages; i++ {
		left += u[i]
	}
	return left, at
}

func (s *server) runsDir() string {
	home := s.home
	if home == "" {
		home, _ = os.UserHomeDir()
	}
	return filepath.Join(home, "poe2-analysis", "runs")
}

// eta reads what the run has written so far. nil when there is nothing to go on.
func (s *server) eta(id, dir string) M {
	req, err := os.Stat(filepath.Join(dir, "request.json"))
	if err != nil {
		return nil
	}
	start := req.ModTime()
	secs := func(t time.Time) float64 { return t.Sub(start).Seconds() }
	in := etaIn{now: secs(time.Now()), claude: -1, expect: s.expectModules(id, dir, start)}
	logs, _ := filepath.Glob(filepath.Join(s.runsDir(), "*", "timing.log"))
	for _, f := range logs {
		runs, err := s.logs.of(f, parseTiming)
		if err != nil {
			continue
		}
		if filepath.Base(filepath.Dir(f)) == id && len(runs) > 0 && runs[len(runs)-1].start.After(start.Add(-3*time.Second)) {
			c := runs[len(runs)-1]
			c.steps = slices.Clone(c.steps) // the ones in s.logs stay as the log has them
			d := secs(c.start)              // the log counts from a moment later than the button
			for i := range c.steps {
				c.steps[i].end += d
			}
			in.cur, in.auto, runs = &c, c.auto, runs[:len(runs)-1]
		}
		in.runs = append(in.runs, runs...)
	}
	sort.SliceStable(in.runs, func(i, j int) bool { return in.runs[i].start.Before(in.runs[j].start) })
	if b, err := os.ReadFile(filepath.Join(dir, "ahead.json")); err == nil {
		var a struct {
			State, Stage string
			Done, Total  int
		}
		if json.Unmarshal(trimBOM(b), &a) == nil && a.State == "running" {
			in.stage, in.done, in.total = a.Stage, a.Done, a.Total
		}
	}
	if st, err := os.Stat(filepath.Join(dir, "progress.json")); err == nil {
		s.etaMu.Lock()
		if s.claudeAt == nil {
			s.claudeAt = map[string]time.Time{}
		}
		if t := s.claudeAt[id]; t.Before(start) {
			s.claudeAt[id] = st.ModTime()
		}
		in.claude = secs(s.claudeAt[id])
		s.etaMu.Unlock()
	}
	var m struct {
		Started, At, Left float64
		Full              bool
	}
	if b, err := os.ReadFile(filepath.Join(s.runsDir(), id, "measuring.json")); err == nil && json.Unmarshal(b, &m) == nil {
		off := float64(start.UnixNano()) / 1e9
		m.Started, m.At = m.Started-off, m.At-off
		if m.Started > -3 && in.now-m.At < 20 {
			in.measuring = &m
		}
	}
	left, at := timeLeft(in)
	s.etaMu.Lock()
	if s.guess == nil {
		s.guess = map[string]guess{}
	}
	if g := s.guess[id]; !g.start.Equal(start) && in.now < 30 {
		s.guess[id] = guess{start, in.now + left}
	}
	s.etaMu.Unlock()
	return M{"left": int(left + 0.5), "elapsed": int(in.now + 0.5), "stage": at, "run": start.Unix()}
}

type guess struct {
	start time.Time
	total float64
}

// expectModules: how many modules this run will measure, before the app has worked it out.
func (s *server) expectModules(id, dir string, at time.Time) int {
	s.etaMu.Lock()
	defer s.etaMu.Unlock()
	if e, ok := s.expect[id]; ok && e.start.Equal(at) {
		return int(e.total)
	}
	n := fullModules
	var r struct {
		Mode, Code string
		Previous   *struct {
			Code any `json:"code_analysed"`
			Plan any
		}
	}
	if b, err := os.ReadFile(filepath.Join(dir, "request.json")); err == nil && json.Unmarshal(bytes.TrimSpace(trimBOM(b)), &r) == nil && r.Mode != "full" && r.Previous != nil && r.Previous.Plan != nil {
		n = 15 // some sections
		if c, _ := r.Previous.Code.(string); r.Mode == "smart" && strings.TrimSpace(c) == strings.TrimSpace(r.Code) {
			n = 0
		}
	}
	if s.expect == nil {
		s.expect = map[string]guess{}
	}
	s.expect[id] = guess{at, float64(n)}
	return n
}
