# Verification report

Local execution on 2026-12-30. Test database was disposable SQLite. Python 3.12, Node 24, npm 11 in the provided environment. Python 3.11/3.12 and Node 22 are documented for reviewer setup; those exact Windows/Node 22 environments were not run here.

| Check | Actual result |
|---|---|
| Python dependency installation | Succeeded |
| npm dependency installation | Succeeded |
| npm run build | Succeeded (Vite 6.4.6; main JS 672.35 KB / 212.41 KB gzip) |
| pytest backend/tests -q | **10 passed** in 1.69s (1 dependency deprecation warning) |
| Playwright browser suite | **4 passed** in 10.5s using built app, HTTP FastAPI, isolated SQLite |
| /api/health | HTTP 200 |
| PostgreSQL 16.2 API suite | **10 passed** in 2.20s |
| PostgreSQL 16.2 browser suite | **4 passed** in 12.0s |
| Visual inspection | Dashboard, editor, sharing dialog, viewer and mobile screenshots captured; mobile drawer transition was corrected and retested |

Backend cases cover formatted data and grant persistence after application restart; viewer, editor and owner permissions; unauthorized access; grant revocation; stale save conflict; text and Markdown imports; invalid file types, empty file, encoding and size; title/identity/structure validation.

Browser cases cover real editing (heading, bold, italic, underline, bullet list), revision saving, refresh/reopen, share as viewer, read-only mode, role change to editor, editor changes visible to owner, revocation, Markdown ordered list import and invalid file, mobile create, stale-write rejection and reload retaining the committed remote version. Screenshots in screenshots/ are from actual tests, not design mockups.

Execution history: initial Vite build failed on a missing icon export; fixed and rebuilt. The installed Chromium launcher had no executable, and Playwright CDN download was blocked. A temporary npm-distributed Chromium executable enabled the browser tests. The first passing browser run had 3 tests; the final run had 4 and used the updated UI. The temporary browser package is not a project dependency.

PostgreSQL follow-up: ran the same ten API tests against a temporary local PostgreSQL 16.2 instance, then ran all four browser tests against FastAPI with PostgreSQL. All passed; the SQLite API suite was also rerun (10 passed in 1.63s). The first local database startup attempts encountered Unix-socket restrictions and an encoding mismatch; using loopback TCP, UTF-8 and a disposable local database resolved these environment issues. No production credentials were used. A PostgreSQL CI job was added but not run on GitHub.

Not verified: public hosting, Docker container build (Docker unavailable in environment), Windows execution, Safari/Firefox, accessibility audit, security/load testing, Google Drive delivery, video publication. The Vite large-chunk warning is accepted for this scope, and the UI uses demo authentication, not real accounts.
