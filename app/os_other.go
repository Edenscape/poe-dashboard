//go:build !windows

package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"time"
)

// Not a shipped version: lets the server and the page be built and tested on Linux or macOS (go run . --serve).
var windowKind = "browser"

func fatal(err error)      { fmt.Fprintln(os.Stderr, "error:", err); os.Exit(1) }
func singleInstance() bool { return true }
func releaseInstance()     {}
func hasClaude() bool      { return false }
func hasTool(n string) bool {
	_, err := exec.LookPath(n)
	return err == nil
}
func installTool(string) error                       { return errors.New("only on Windows") }
func startDetached(exe string, args ...string) error { return exec.Command(exe, args...).Start() }

// With POE2_DASHBOARD_OPENED set, links are written to that file instead of opened (tests).
func openURL(u string) error {
	if p := os.Getenv("POE2_DASHBOARD_OPENED"); p != "" {
		f, err := os.OpenFile(p, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
		if err != nil {
			return err
		}
		defer f.Close()
		_, err = fmt.Fprintln(f, u)
		return err
	}
	return exec.Command("xdg-open", u).Start()
}
func runWindow(s *server, start, _ string) {
	fmt.Println(start)
	_ = openURL(start)
	for time.Now().Unix()-s.lastSeen.Load() < 300 {
		time.Sleep(10 * time.Second)
	}
}
