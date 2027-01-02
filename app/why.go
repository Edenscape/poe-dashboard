package main

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

/* ---------- why a background job stopped ----------
   A script that dies cannot always say why: with the drive full, the reason does not fit on it either. So the app works it out from
   what is left: the last state it wrote, its log, how its process ended and the room on the drive. The first line says what
   happened and what to do; the lines under it are the details. */

// lowRoom: no analysis is started with less than this free. Our own figure: a run writes well under 100 MB, but the first one also
// installs its tools, and Windows needs room to grow its memory on the same drive.
const lowRoom = 1 << 30

const quietFor = 2 * time.Minute // a job writes every few seconds: silent this long, it has died

// job is what a script last wrote about itself.
type job struct {
	State, Stage, At, Error string
	Started                 string `json:"started_at"`
	Done, Total             int
}

func (j job) died() bool {
	t, err := time.Parse(time.RFC3339, j.At)
	return j.State == "running" && (err != nil || time.Since(t) > quietFor)
}

var (
	diskFull  = regexp.MustCompile(`(?i)Errno 28\b|No space left on device|not enough space on the disk|WinError 112\b|disk is full`)
	memFull   = regexp.MustCompile(`(?i)\bMemoryError\b|paging file is too small|WinError 1455\b|not enough memory|Cannot allocate memory`)
	refused   = regexp.MustCompile(`(?i)\bPermissionError\b|WinError (5|32)\b|Access is denied`)
	technical = regexp.MustCompile(`\.py\b|Error\b|Exception\b|Traceback|SKILL\.md`)
	errorLine = regexp.MustCompile(`^(\w+\.)*\w*(Error|Exception|Exit|Interrupt)\b.*`)
)

func size(n uint64) string {
	if n < 1<<30 {
		return fmt.Sprintf("%d MB", n>>20)
	}
	return strings.Replace(fmt.Sprintf("%.1f GB", float64(n)/(1<<30)), ".0 ", " ", 1)
}

// tightest: of the drives an analysis writes to, the one with the least room. ok is false when none could be asked.
func (s *server) tightest() (drive string, room uint64, ok bool) {
	home := s.home
	if home == "" {
		home, _ = os.UserHomeDir()
	}
	ask := s.room
	if ask == nil {
		ask = freeSpace
	}
	for _, p := range []string{home, filepath.Dir(s.work), os.TempDir()} {
		n, err := ask(p)
		if err != nil || ok && n >= room {
			continue
		}
		drive, room, ok = "The drive", n, true
		if v := filepath.VolumeName(p); v != "" {
			drive = "Your " + v + " drive"
		}
	}
	return
}

func (s *server) roomToStart() error {
	if drive, room, ok := s.tightest(); ok && room < lowRoom {
		return fmt.Errorf("%s has only %s free, and this needs at least %s. Free up some space first", strings.ToLower(drive[:1])+drive[1:], size(room), size(lowRoom))
	}
	return nil
}

// logTail: the end of a job's log, and the last error named in it.
func logTail(path string) (tail, last string) {
	b, err := os.ReadFile(path)
	if err != nil {
		return "", ""
	}
	if len(b) > 8192 {
		b = b[len(b)-8192:]
	}
	tail = strings.ToValidUTF8(string(b), "")
	for _, l := range strings.Split(tail, "\n") {
		if l = strings.TrimSpace(l); errorLine.MatchString(l) {
			last = l
		}
	}
	return tail, last
}

// whyStopped: id is what stopAhead knows the job by, name its log in the work folder, without .log.
func (s *server) whyStopped(id, name string, j job) string {
	tail, last := logTail(filepath.Join(s.work, name+".log"))
	s.aheadMu.Lock()
	alive := s.aheadRun[id] != nil
	code, ended := s.aheadEnd[id]
	s.aheadMu.Unlock()
	drive, room, asked := s.tightest()
	said := j.Error + "\n" + tail
	during := ""
	if j.Stage != "" {
		during = ` during "` + j.Stage + `"`
	}
	head := ""
	switch {
	case diskFull.MatchString(said) || asked && room < 100<<20:
		switch {
		case !asked:
			head = "The drive is full, so it could not save its work. Free up some space, then run it again."
		case room < lowRoom:
			head = fmt.Sprintf("%s is full (%s free), so it could not save its work. Free up at least %s, then run it again. Claude would stop in the same way.", drive, size(room), size(2*lowRoom))
		default:
			head = fmt.Sprintf("%s was full, so it could not save its work. It has %s free now, so you can run it again.", drive, size(room))
		}
	case memFull.MatchString(said):
		head = "This PC ran out of memory" + during + ". Close the game and other big programs, then run it again."
	case j.Error != "" && !technical.MatchString(j.Error):
		head = strings.TrimSpace(strings.ReplaceAll(j.Error, "\n", " ")) // the script's own words, written for the player
	case refused.MatchString(said):
		head = "Windows did not let it use one of its files" + during + ". Another program, such as an antivirus, may have been holding it. Run it again."
	case j.Error != "" || last != "":
		head = "It ran into an error" + during + ". Run it again; if it stops at the same place, have Claude do it."
	case alive:
		head = "It stopped answering" + during + ". That also happens when the PC goes to sleep. Run it again."
	case ended:
		head = "It closed by itself" + during + " without saying why. Run it again; if it stops at the same place, have Claude do it."
	default:
		head = "The app or the PC was closed while it was running" + during + ". Run it again."
	}
	out := []string{head}
	add := func(f string, a ...any) { out = append(out, fmt.Sprintf(f, a...)) }
	if j.Stage != "" {
		n := ""
		if j.Total > 0 {
			n = fmt.Sprintf(", %d of %d done", min(j.Done, j.Total), j.Total)
		}
		add("Step: %s%s", j.Stage, n)
	}
	if at, err := time.Parse(time.RFC3339, j.At); err == nil {
		ran := ""
		if from, err := time.Parse(time.RFC3339, j.Started); err == nil && !at.Before(from) {
			d := int(at.Sub(from).Seconds())
			ran = fmt.Sprintf(", %d min %d s after it started", d/60, d%60)
		}
		add("Last heard from: %s%s", at.Local().Format("3:04:05 pm"), ran)
	}
	if asked {
		add("Free space now: %s", size(room))
	}
	if ended {
		add("Exit code: %d", code)
	}
	if e := strings.TrimSpace(j.Error); e != "" && e != head {
		if len(e) > 700 {
			e = strings.ToValidUTF8(e[len(e)-700:], "")
		}
		add("Error: %s", e)
	} else if last != "" {
		add("Error: %s", last[:min(len(last), 400)])
	}
	if tail != "" {
		add("Full log: %s.log in the folder %s", filepath.ToSlash(name), filepath.Base(s.work))
	}
	return strings.Join(out, "\n")
}

// whyShort: the first line alone, for the places that have room for one.
func (s *server) whyShort(id, name string, j job) string {
	h, _, _ := strings.Cut(s.whyStopped(id, name, j), "\n")
	return h
}
