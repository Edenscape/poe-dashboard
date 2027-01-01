//go:build !windows

package main

import (
	"fmt"
	"os"
	"strings"
)

// Tests and development: the "clipboard" is the file named by POE2_DASHBOARD_CLIP, and answers are written beside it.
func clipSeq() uint32 {
	st, err := os.Stat(os.Getenv("POE2_DASHBOARD_CLIP"))
	if err != nil {
		return 0
	}
	return uint32(st.ModTime().UnixMilli())
}

func clipText() string {
	b, _ := os.ReadFile(os.Getenv("POE2_DASHBOARD_CLIP"))
	return string(b)
}

func markCopy() {}

func watchKeys(bool) {}

func setBoxKey(string) {}

func copiedByHand() bool { return true }

func showToast(t toast) {
	if p := os.Getenv("POE2_DASHBOARD_CLIP"); p != "" {
		t = t.clean()
		if f, err := os.OpenFile(p+".toast", os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644); err == nil {
			_, _ = fmt.Fprintf(f, "%s | %s | %s | %s | %s | %d of %d pictures | %s | %s | %s | %v | %s | %s | %s | %s | %s\n", t.Kind, t.Title, t.Step, t.Add, t.Text, len(t.art), len(t.Pics), t.Yours, t.Gain, t.Tone, t.Late, strings.TrimSpace(fmt.Sprint(t.Pills)+" "+t.Best), strings.Join(t.Facts, ", "), strings.Join(t.Good, ", "), t.Odds, strings.Join(t.Goal, ", "))
			_ = f.Close()
			sawBox(func(c *boxCount) {
				if t.Late {
					c.Late++
				} else if t.Kind != "wait" {
					c.Shown++
				}
			})
		}
	}
}
