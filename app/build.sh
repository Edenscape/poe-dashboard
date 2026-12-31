#!/usr/bin/env bash
# Builds app/Exile-Desk.exe (Windows, 64-bit) on Linux, macOS or Windows (Git Bash). Needs Go and Python 3.
# Run `python3 build.py` first if src/ changed.
set -euo pipefail
cd "$(dirname "$0")"
PY=$(command -v python3 || command -v python)
"$PY" ../local/build_download.py
for m in github.com/jchv/go-webview2 github.com/jchv/go-winloader golang.org/x/sys golang.org/x/image golang.org/x/text; do
  go mod download "$m"; echo "== $m"; cat "$(go list -m -f '{{.Dir}}' "$m")"/LICENSE*; echo
done > web/LICENSES.txt
VER=$("$PY" -c "import json;print(json.load(open('web/app-version.json'))['version'])")
# Windows version numbers have exactly four parts
V4=$("$PY" -c "import sys;p=sys.argv[1].split('.');print('.'.join((p+['0']*4)[:4]))" "$VER")
go run github.com/tc-hib/go-winres@v0.3.3 make --arch amd64 --file-version "$V4" --product-version "$V4"
go vet ./...
go test ./...
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H windowsgui" -o Exile-Desk.exe .
cp Exile-Desk.exe PoE2-Dashboard.exe   # the name copies from before 31 Dec 2026 update from (app/update.go)
ls -l Exile-Desk.exe PoE2-Dashboard.exe
