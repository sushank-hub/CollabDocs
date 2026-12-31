# Ajaia assignment submission checklist

## Included
- backend/ — Python FastAPI app, SQLAlchemy models, structured content validation/import, demo identity, role checks, tests.
- frontend/ — React/Vite/TipTap/Tailwind workspace, package lock, Playwright tests.
- README.md — Windows and other local run/test instructions, hosting path, reviewer flow and seeded accounts.
- ARCHITECTURE.md — approach, model, tradeoffs, limits and next steps.
- AI_WORKFLOW.md — AI use and honest verification notes.
- TEST_RESULTS.md — actual local checks.
- Dockerfile, compose.yaml, render.yaml, .env.example, .github/workflows/ci.yml — build/deployment and CI configuration.
- sample_files/ — TXT/Markdown examples and rejected CSV sample.
- screenshots/ — actual locally captured browser screenshots, when generated.
- WALKTHROUGH_SCRIPT.md — 4-minute recording plan.
- LIVE_URL.txt, WALKTHROUGH_URL.txt — explicit pending markers until real URLs are available.

## Reviewer credentials
Alice Morgan (alice@example.com), Bob Chen (bob@example.com), Casey Rivera (casey@example.com), use the sidebar account picker. No password. Public demo identity is intentionally impersonable; do not add sensitive data.

## Working / incomplete
Local create, rename, format, autosave, reopen, TXT/MD import and permission flows are implemented. See TEST_RESULTS.md for executed verification. Desktop/mobile layouts are included. PostgreSQL connection support is implemented and tested locally using PostgreSQL 16.2. Cloud deployment and durable hosted restart behavior are not verified. Public URL and video are outstanding. No Google Drive folder was created; the submitter must upload the extracted project and supply a shared folder link. No real-time collaborative editing, real authentication, comments or version history.

## Before sending
1. Run locally and verify the tests; read and customize the AI workflow note.
2. Deploy with a persistent database, exercise the hosted reviewer flow and update LIVE_URL.txt.
3. Record the walkthrough and update WALKTHROUGH_URL.txt.
4. Upload the contents of this project (excluding generated caches, databases, dependency folders and secrets) into one Google Drive folder. Grant reviewer view access and validate links in a private browser.
5. Provide folder link, actual live link, demo accounts and local run notes.
