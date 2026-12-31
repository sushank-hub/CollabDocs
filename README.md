# CollabDocs

A small collaborative document workspace for the Ajaia AI-Native Full Stack Developer assignment. Create and format documents, import UTF-8 text or Markdown, persist changes, and grant teammates viewer or editor access. This is asynchronous collaboration, not concurrent editing.

## Quick reviewer walkthrough

1. Start the application using the instructions below. Open http://127.0.0.1:8000.
2. Select **Alice Morgan** in the account picker. Open the welcome document or create a new one. Rename it, try the formatting toolbar, and wait for “All changes saved.”
3. Refresh and reopen the document to verify persistence.
4. Select Import file and choose `sample_files/release-plan.md`. Heading, emphasis and lists are converted to editable content.
5. Open Share, enter `bob@example.com`, choose Viewer, and select Grant access.
6. Close the dialog, switch to Bob Chen, then select Shared with me. Open the document; editing controls are unavailable.
7. Switch to Alice, share the same document again as Editor. Switch to Bob, edit, and wait for autosave. Switch back to Alice to see the change.
8. Alice can revoke Bob's access from the Share dialog. Casey has no access unless explicitly granted.

| Account | Email | Purpose |
|---|---|---|
| Alice Morgan | alice@example.com | Seeded owner of welcome document |
| Bob Chen | bob@example.com | Sharing recipient |
| Casey Rivera | casey@example.com | Third user / negative authorization case |

No passwords are needed. Demo identity is selected in the sidebar and sent as an `X-Demo-User` header. Anyone who can access the deployment can impersonate any demo identity; use fictional data only. The backend enforces document roles for the selected identity, but this is **not production authentication**.

## Windows setup (PowerShell)

Install Python 3.11 or 3.12 and Node.js 22 LTS. On Windows, enable “Add Python to PATH” during installation. Extract the ZIP, then open PowerShell in the extracted **CollabDocs** folder (the folder containing Dockerfile).

Check prerequisites:
```powershell
py --version
node --version
npm.cmd --version
```

### Recommended single-server mode

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
cd frontend
npm.cmd ci
npm.cmd run build
cd ..
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

If you have Python 3.11, replace `py -3.12` with `py -3.11`. No activation or execution-policy changes are necessary.

Open http://127.0.0.1:8000 (app), http://127.0.0.1:8000/docs (OpenAPI), and http://127.0.0.1:8000/api/health (health). First startup creates `data/collabdocs.db` and seeds the accounts and welcome document. Ctrl+C stops the server. Restart using the last command; documents and grants persist.

### Development mode (hot reload)

From the project root in terminal 1:
```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --port 8000
```
In terminal 2:
```powershell
cd frontend
npm.cmd run dev
```
Open http://127.0.0.1:5173. Vite proxies /api to port 8000. Avoid running multiple servers on the same port. Rebuild when switching back to the production/static mode.

### macOS/Linux

```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements-dev.txt
(cd frontend && npm ci && npm run build)
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

### Docker alternative

With Docker Desktop / Compose installed, run `docker compose up --build` and open http://localhost:8000. A named volume retains SQLite across container restarts. `docker compose down -v` deletes this demo database; don't use it unless intending to reset the application.

## Test instructions

API tests create isolated temporary SQLite databases:
```powershell
.\.venv\Scripts\python.exe -m pytest backend/tests -q
```

Browser tests exercise the real built UI and API. They create demo documents and update grants, so **use a disposable database**, not your personal workspace. Stop the ordinary server, then in terminal 1:
```powershell
$testDb = (Join-Path $env:TEMP ("collabdocs-ui-" + [guid]::NewGuid() + ".db")).Replace('\','/')
$env:DATABASE_URL = "sqlite:///$testDb"
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --port 8000
```
In terminal 2:
```powershell
cd frontend
npx.cmd playwright install chromium
npm.cmd test
```
The browser tests save screenshots into the project screenshots directory. To reset terminal 1 after stopping the test server: `Remove-Item Env:DATABASE_URL`. Test database files can be deleted after the server stops. On Linux, set `CHROMIUM_PATH=/usr/bin/chromium` if using system Chromium instead of Playwright's bundled browser.

### PostgreSQL integration tests

The same API suite can run against PostgreSQL. Provision a **disposable** empty database (not the live reviewer workspace) and set the following variable in your shell. The tests create demo records and do not delete them. Do not commit real connection credentials.

PowerShell:
```powershell
$env:TEST_POSTGRES_URL = "postgresql+psycopg://USER:PASSWORD@HOST:5432/TEST_DB"
.\.venv\Scripts\python.exe -m pytest backend/tests -q
Remove-Item Env:TEST_POSTGRES_URL
```

GitHub Actions includes a separate PostgreSQL 16 service job. Its configuration has not been run on GitHub yet.

## Import behavior

Only UTF-8 `.txt` and `.md` files of up to 64 KB are supported. Plain text becomes paragraphs. Markdown supports headings, paragraphs, bold, italic, lists, blockquotes, code and horizontal rules. Link labels and image alt text become text; external resources and raw HTML are not rendered. No DOCX, PDF, arbitrary attachments or binary parsing. Unsupported, empty and invalid-encoding files return actionable errors. Documents have a 250 KB JSON content limit.

## Hosting / live deployment (not yet published)

The repository contains a multi-stage Dockerfile and a Render blueprint. The frontend and backend are served on a single origin by FastAPI. For a persistent cloud database, set `DATABASE_URL` to a PostgreSQL URL (both `postgresql://` and `postgresql+psycopg://` accepted). SQLAlchemy auto-creates tables and seeds on initial startup. SQLite is fine locally but ephemeral filesystem storage on many free hosts can disappear after redeployment.

Suggested path using your own hosting accounts:

1. Make a Git repository containing the project root (do not commit the SQLite database, .venv or node_modules).
2. Provision PostgreSQL with a provider's no-cost option if available (for example Neon or Supabase; confirm their current plan and limits). Copy the secure connection URL.
3. Create a Docker web service from the repository on Render, choosing a no-cost instance if available, or use the included render.yaml as a blueprint. Provide the DATABASE_URL in the host's secret/environment configuration, not in source. The container listens on the host-provided PORT, defaults to 8000.
4. After build, visit /api/health and the root URL. Create a document and verify it survives a service restart, then test sharing across demo accounts. Only then put that actual public URL in LIVE_URL.txt.
5. Share the live URL and source folder only after reviewing the demo-auth limitation. Free-tier cold starts/quotas vary; do not require payment from reviewers. If the provider offers only paid options to you, use another host or supply local setup and explain the limitation.

The API and browser suite were exercised locally with a real PostgreSQL 16.2 database. The public cloud service and hosted restart behavior still need verification. See TEST_RESULTS.md and SUBMISSION.md.

## Troubleshooting

- “Address already in use”: stop the old server; Vite proxy assumes 8000.
- API works but root gives 404: run npm ci and npm run build from frontend, then restart FastAPI.
- Save failed: preserve unsaved text; Retry or Reload (reload explicitly discards unsaved changes). When two editors save from the same revision, the second update is rejected rather than overwriting the first.
- Invalid file: choose sample_files/release-plan.md or meeting-notes.txt and ensure the file is UTF-8.
- If local demo data must be reset, stop the server and delete data/collabdocs.db (destructive).
- If npm or pip fails, verify internet connectivity and tool versions.

## More project material

ARCHITECTURE.md, AI_WORKFLOW.md, SUBMISSION.md, WALKTHROUGH_SCRIPT.md, TEST_RESULTS.md, screenshots and sample files. No AI API subscription is required to run the app.
