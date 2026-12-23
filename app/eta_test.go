package main

import (
	"math"
	"strings"
	"testing"
)

const smartRun = `=== 2026-12-24 02:23:12  Eviscerate duellist, smart analysis, app 2026.12.24.2
02:23:17    0:05  app     tools                      0:05
02:23:17    0:05  app     main skill                 0:00
02:23:29    0:17  app     build check                0:12
02:23:35    0:23  app     modules                    0:01  0 measured, 3 reused, 0 failed, 1 at once; slowest: -
02:24:25    1:13  app     lineage gems               0:50
02:24:25    1:13  app     ready for Claude           0:00
02:24:56    1:44  Claude  (between steps)            0:31  reading, planning, writing or waiting
02:27:38    4:27  Claude  measuring the plan         2:42  live 1:09, nodes 1:48, stack 1:50, whatif 2:42
02:28:51    5:40  Claude  (between steps)            1:13  reading, planning, writing or waiting
02:28:51    5:40  Claude  result put together        0:00
02:28:59  the result is in the dashboard: 5:48 from start to finish
`

func TestTimingLog(t *testing.T) {
	r := parseTiming([]byte(strings.ReplaceAll(smartRun, "\n", "\r\n") + "\n=== 2026-12-24 03:00:00  x\n03:00:04    0:04  app     tools                      0:04\n"))
	if len(r) != 2 || r[0].total != 348 || r[1].total != 0 {
		t.Fatalf("%+v", r)
	}
	end, n := r[0].marks()
	if want := [stages]float64{5, 17, 23, 73, 105, 267, 348}; end != want || n != 0 {
		t.Errorf("%v, %d modules", end, n)
	}
}

// Plays the real run again: at every moment the estimate must be close to what was really left.
func TestTimeLeftReplay(t *testing.T) {
	all := parseTiming([]byte(smartRun))[0]
	worst := func(history []timedRun) (w float64) {
		for now := 1.0; now < 340; now += 3 {
			cur := timedRun{start: all.start}
			for _, s := range all.steps {
				if s.end <= now {
					cur.steps = append(cur.steps, s)
				}
			}
			in := etaIn{runs: history, cur: &cur, now: now, claude: 10}
			if now > 17 && now <= 23 {
				in.stage = "Measuring"
			}
			if now > 105 && now < 267 {
				in.measuring = &struct {
					Started, At, Left float64
					Full              bool
				}{105, now, 267 - now, true}
			}
			left, _ := timeLeft(in)
			w = max(w, math.Abs(left-(348-now)))
		}
		return w
	}
	if w := worst(nil); w > 45 {
		t.Errorf("first run on a PC: %.0f s out", w)
	}
	if w := worst([]timedRun{all, all, all}); w > 20 {
		t.Errorf("after a few runs: %.0f s out", w)
	}
}

func TestTimeLeftCounts(t *testing.T) {
	cur := parseTiming([]byte("=== 2026-12-24 02:00:00  x\n02:00:05    0:05  app     tools                      0:05\n02:00:20    0:20  app     build check                0:15\n"))[0]
	at := func(now float64, done int) float64 {
		l, st := timeLeft(etaIn{cur: &cur, now: now, stage: "Measuring", done: done, total: 47, claude: -1, expect: fullModules})
		if st != stModules {
			t.Fatal(st)
		}
		return l
	}
	// a PC twice as slow as usual is noticed, and a stage that runs over never says 0
	if slow, normal := at(20+20*11.4, 20), at(20+20*5.7, 20); slow < normal+80 {
		t.Error(slow, normal)
	}
	if l, _ := timeLeft(etaIn{cur: &cur, now: 500, claude: 10, expect: 0}); l < 100 {
		t.Error(l)
	}
	// not sent yet: Claude's part does not count down
	ready := parseTiming([]byte(smartRun[:strings.Index(smartRun, "02:24:56")]))[0]
	a, _ := timeLeft(etaIn{cur: &ready, now: 100, claude: -1})
	b, _ := timeLeft(etaIn{cur: &ready, now: 900, claude: -1})
	if a != b {
		t.Error(a, b)
	}
}
