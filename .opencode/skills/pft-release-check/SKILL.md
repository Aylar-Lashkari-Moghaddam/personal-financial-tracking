---
name: PFT Release Check
description: Verify PFT before committing or pushing changes, or when asked whether the project meets its requirements; runs tests, build, privacy scan, and remote tree checks
---

# PFT Release Check

Use this skill before committing or pushing changes to
`Aylar-Lashkari-Moghaddam/personal-financial-tracking`, after any feature or
fix, or when the supervisor asks whether the project is complete/secure.

## Steps (Windows PowerShell, run from the repo root)

1. Read `AGENT.md`, `docs/spec.md`, and `docs/requirements-checklist.md`;
   confirm scope (v1 core features only unless the supervisor approved more).
2. Backend tests (50+ expected):
   ```powershell
   Push-Location backend; .\.venv\Scripts\python.exe -m pytest -q; Pop-Location
   ```
3. Frontend tests and production build (23+ tests expected):
   ```powershell
   Push-Location frontend; cmd /c "npm test"; cmd /c "npm run build"; Pop-Location
   ```
4. Live smoke test when UI, API, or launcher changed: start with
   `cmd /c "start-pft.bat -NoBrowser"`, open `http://127.0.0.1:5173` in a
   browser, exercise the changed feature or the full flow (record income and
   expense, check balance cards, report presets/custom range, delete with
   confirmation, fa/en toggle), then close the last tab and confirm auto-stop
   (ports 8000/5173 closed within ~10 s). See the `pft-windows-launcher` skill.
5. Privacy and security gate before committing to this PUBLIC repo:
   - Inspect `git status --short` and `git diff --cached --name-only`.
   - These must never be tracked: `backend/data/` (`pft.sqlite3`), `logs/`,
     `backend/.venv/`, `frontend/node_modules/`, `frontend/dist/`, `*.env`,
     `*.lnk`, `__pycache__`, `.pytest_cache`, `.archify/*/*.json` (contains
     local absolute paths).
   - Scan tracked files for personal paths/usernames/tokens (for example
     Windows user-profile absolute paths, token prefixes such as `gho_` or
     `github_pat_`, or PEM private-key headers) before pushing.
   - Commits must use the GitHub noreply identity
     `358656579+Aylar-Lashkari-Moghaddam@users.noreply.github.com` (configured
     locally in this repo so the personal email is not exposed).
   - Never write tokens into the `origin` URL, git config, scripts, or docs.
     Use a short-lived in-memory credential/askpass and delete temp files
     afterwards.
6. After pushing, verify the remote tree through the GitHub API: file count
   matches `git ls-files`, forbidden paths are absent, and `main` HEAD equals
   local `git rev-parse HEAD`.
7. Update `CHANGELOG.md` (dated section) and, when relevant,
   `docs/qa-report.md`, `docs/requirements-checklist.md`, and
   `docs/architecture.md`; report tests run, results, and residual risks.

## Expected baseline

- Backend: 50 passed (one harmless `httpx`/`TestClient` deprecation warning).
- Frontend: 23 Vitest tests passed; Vite build passes (27 modules).
- Remote top level: code, docs, scripts, `.opencode`, `opencode.json`, and one
  Archify HTML diagram; no data, logs, dependencies, or secrets.
