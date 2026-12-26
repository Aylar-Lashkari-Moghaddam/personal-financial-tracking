---
name: PFT Windows Launcher
description: Start, stop, test, or troubleshoot the PFT Windows launcher (start-pft.bat / stop-pft.bat), desktop shortcut, SSE presence stream, and auto-stop watchdog
---

# PFT Windows Launcher

Use this skill when working on or verifying the one-click Windows experience of
Personal Financial Tracking (PFT): `start-pft.bat`, `stop-pft.bat`,
`scripts/*.ps1`, the desktop shortcut `PFT.lnk`, `GET /api/session/stream`,
`GET /api/session/status`, or the auto-stop watchdog.

## Quick map

- `start-pft.bat` -> `scripts/start-pft.ps1`: starts uvicorn (`127.0.0.1:8000`)
  and Vite (`127.0.0.1:5173`) hidden, redirects output to `logs/backend*.log`
  and `logs/frontend*.log`, waits for `/api/health` and the Vite URL, starts
  the hidden watchdog `scripts/watch-pft.ps1` (PID in `logs/watchdog.pid`),
  and opens the browser unless `-NoBrowser` is passed.
- `scripts/watch-pft.ps1`: polls `http://127.0.0.1:8000/api/session/status`
  once per second. Once at least one tab has been seen, zero `active_clients`
  for 6 seconds stops both services. After ~5 failed polls (manual stop or
  dead backend) it exits quietly. It removes the PID file only if it still
  owns it.
- `stop-pft.bat` -> `scripts/stop-pft.ps1`: dot-sources
  `scripts/pft-processes.ps1`, stops the watchdog named in
  `logs/watchdog.pid` (after checking its command line contains
  `watch-pft.ps1`), then stops the listeners on 8000/5173 only when their
  command line identifies uvicorn / vite.
- `frontend/src/App.tsx`: one `EventSource` per open tab to
  `${API_BASE_URL}/api/session/stream`. Refresh reconnects inside the 6 s
  grace; multiple tabs each hold their own stream.
- `backend/app/api/session.py` + `backend/app/services/session_tracker.py`:
  in-memory presence tracker; the stream sends `: connected` then `: ping`
  every 2 s; Starlette cancels the generator on client disconnect.

## Safe operation rules

- Keep `.ps1` and `.bat` files ASCII-only (Windows PowerShell 5.1 mis-decodes
  non-ASCII text in BOM-less files).
- Never use `$pid` as a variable name in PowerShell; it is read-only. Existing
  helpers use `$ownerPid` / `$watchPid`.
- Never edit or delete `backend/data/pft.sqlite3`; it is the user's real
  financial data and is handled only by the backend.
- Only stop processes identified by port AND command line pattern
  (`uvicorn`, `vite`, `watch-pft.ps1`). Never stop other programs that happen
  to listen on 8000/5173.
- In automation, bypass the `pause` in the `.bat` wrappers with
  `cmd /c "stop-pft.bat < nul"` or call the `.ps1` files directly.

## Verify a launcher change (run from the project root)

1. Ports must be free:
   `Get-NetTCPConnection -LocalPort 8000,5173 -State Listen -ErrorAction SilentlyContinue`
   should return nothing.
2. Start hidden: `cmd /c "start-pft.bat -NoBrowser"`. Check
   `http://127.0.0.1:8000/api/health` -> `{"status":"ok"}`,
   `http://127.0.0.1:5173` -> 200, and `logs/watchdog.pid` exists.
3. Open an app tab in Chromium and poll `GET /api/session/status`: it should
   become `{"active_clients":1}` and stay non-zero after 9+ seconds.
4. Reload the tab: still `1`, no stop. Open a second tab: `2`; close one:
   `1` and still running after 9 seconds.
5. Close the last tab: within ~10 seconds both ports must be closed,
   `logs/watchdog.pid` gone, and the watchdog process exited.
6. While running, `cmd /c "stop-pft.bat < nul"` must stop services and
   watchdog; a second run reports "not running".
7. Run backend `pytest -q` (includes `tests/test_session.py`) and frontend
   `npm test` + `npm run build`.

## Troubleshooting

- Startup failures print tails of `logs/backend.err.log` /
  `logs/frontend.err.log`; read those files first.
- If auto-stop does not trigger, check: the backend exposes
  `/api/session/status`; `logs/watchdog.pid` points to a live
  `powershell.exe ... watch-pft.ps1`; the page opened an `EventSource` to
  `/api/session/stream` (browser console/network); and the tab is not a
  long-idle discarded tab (a discarded tab counts as closed by design).
- Manual dev mode (`uvicorn` + `npm run dev` without the launcher) has no
  watchdog and never auto-stops.
