//go:build !windows

package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"time"
)

// Not a shipped version: lets the server and the page be built and tested on Linux or macOS (go run . --serve).
var windowKind = "browser"

func fatal(err error)       { fmt.Fprintln(os.Stderr, "error:", err); os.Exit(1) }
func singleInstance() bool  { return true }
func releaseInstance()      {}
func hasClaude() bool       { return false }
func hasTool(n string) bool { return toolPath(n) != "" }
func toolPath(n string) string {
	p, _ := exec.LookPath(n)
	return p
}
func freshPath() string                              { return "" }
func inBackground(c *exec.Cmd)                       { c.SysProcAttr = &syscall.SysProcAttr{Setpgid: true} }
func killTree(c *exec.Cmd)                           { _ = syscall.Kill(-c.Process.Pid, syscall.SIGTERM) }
func installTool(string) error                       { return errors.New("only on Windows") }
func startDetached(exe string, args ...string) error { return exec.Command(exe, args...).Start() }

func freeSpace(dir string) (uint64, error) {
	var st syscall.Statfs_t
	if err := syscall.Statfs(dir, &st); err != nil {
		return 0, err
	}
	return uint64(st.Bavail) * uint64(st.Bsize), nil
}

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

func pobPlaces() []string {
	h, _ := os.UserHomeDir()
	if p := os.Getenv("POE2_DASHBOARD_POB"); p != "" { // tests
		return []string{p}
	}
	return []string{filepath.Join(h, "Documents", pobData)}
}
func onlineOnly(os.FileInfo) bool { return false }

func filterPlaces() []string {
	if p := os.Getenv("POE2_DASHBOARD_FILTERS"); p != "" { // tests
		return []string{p}
	}
	h, _ := os.UserHomeDir()
	return []string{filepath.Join(h, "Documents", "My Games", "Path of Exile 2")}
}
