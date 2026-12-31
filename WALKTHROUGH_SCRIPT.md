# 4-minute walkthrough recording guide

Record your screen (browser and optionally editor), speak in your own words. Use a clean demo database and fictional data. Do not show deployment credentials or private files.

- **0:00–0:25 | Product goal.** “CollabDocs is a deliberately scoped team document workspace. I focused on create, edit, persist, import and share, rather than recreating Google Docs.” Show dashboard and seeded account.
- **0:25–1:10 | Create/edit/save.** As Alice, create a document titled “Release review.” Add a heading and bold/italic/underlined text and a short list. Point out autosave and explicit Save. Refresh and reopen.
- **1:10–1:40 | Import.** Import sample_files/release-plan.md. Show preserved headings, lists and bold. Mention UTF-8 TXT/MD and 64 KB limit.
- **1:40–2:35 | Sharing.** Share the imported document with bob@example.com as Viewer. Switch to Bob and open Shared with me. Show read-only state. Switch to Alice, grant Editor, switch back to Bob and add an item. Switch back to Alice to see the saved change. Revoke access if time.
- **2:35–3:20 | Engineering.** Briefly show backend/main.py access checks and revision compare-and-swap, content validation, SQLAlchemy tables, and test output. Explain SQLite locally, PostgreSQL configuration and one-service deployment. Seeded accounts are openly selectable; not real authentication.
- **3:20–4:00 | Tradeoffs / AI.** Explain why real-time editing/version history/auth were deferred. Describe AI assistance and what you personally reviewed or changed; show actual build/tests. If deployed, show the live URL and explain any cold start. If not deployed, explicitly say so.

Upload an unlisted Loom/YouTube recording. Paste the verified share URL into WALKTHROUGH_URL.txt and test in a signed-out window.
