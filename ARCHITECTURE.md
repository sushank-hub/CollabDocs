# Architecture and scope decisions

## Product slice

CollabDocs focuses on the everyday create → edit → save → share → reopen loop. A single workspace with explicit owned/shared documents and three demo identities makes review quick. Formatting controls use familiar semantics in an original workspace design. File import produces a new editable document, rather than an attachment silo. Role-based sharing and safe stale-write rejection were chosen over real-time editing because they demonstrate useful behavior with bounded complexity.

## Architecture

```mermaid
flowchart LR
  Browser["React / Vite / Tailwind / TipTap"] -->|JSON / multipart / demo identity| API["FastAPI REST API"]
  API --> ACL["Owner / editor / viewer checks"]
  API --> Import["Text / Markdown conversion + JSON validation"]
  ACL --> DB["SQLAlchemy → SQLite or PostgreSQL"]
  Import --> DB
```

One service serves both the Vite production bundle and API, so production does not need CORS configuration or two hosting accounts. Vite's development proxy preserves the same URL shape. React keeps the current draft and uses TipTap StarterKit for ProseMirror editing. The API stores structured JSON rather than unsanitized HTML; supported nodes and marks are validated, with limits on nesting and payload size. MarkdownIt tokenizes Markdown to an allowlisted document tree; raw HTML is not injected.

## Data model

- users: stable demo ID, display name, unique email
- documents: UUID (welcome seed has a stable ID), owner FK, title, JSON, revision, updated_at
- permissions: composite PK document ID + user ID, role constrained to viewer or editor

Ownership is immutable. Document reads/listing and writes are checked server-side; only the owner can manage permission rows. An unshared document returns 404 even to a valid demo identity. The demo header is intentionally not authentication; hardening requires verified sessions, real registration or SSO, CSRF/security review and audit logs before accepting sensitive data.

## Saving and concurrency

The editor debounces changes for 700 ms and serializes writes. It flushes before navigation/account changes. Save errors retain the draft in memory and show retry/reload options. The browser prompts before leaving with unsaved changes. Server saves use UPDATE with a revision precondition and write authorization in the predicate. If another writer has advanced the revision, the API returns 409, preserving the committed document. The user must copy unsaved text and reload; no automatic merge is attempted. A sudden crash before autosave may lose in-memory edits. Refresh/reopen discovers external edits, not a live push.

## Import

UTF-8 TXT/MD only, 64 KB maximum; parsed content has its own 250 KB limit. Files are read into memory only up to the accepted limit plus one byte, and not retained. Server's multipart parser may spool incoming bodies before application validation; production needs gateway request-size and rate limits. Unsupported Markdown elements are flattened; links/images are not interactive. No DOCX/PDF conversion.

## API

GET /api/users; GET/POST /api/documents; GET/PUT /api/documents/{id}; POST /api/import; GET/PUT /api/documents/{id}/shares; DELETE /api/documents/{id}/shares/{user}; GET /api/health. FastAPI generates interactive docs. API tests target authorization, data persistence, validation and optimistic locking. Browser tests run on the production-built frontend with a real HTTP server.

## Persistence and deployment

SQLAlchemy supports SQLite for local review and a psycopg PostgreSQL connection for hosting. The FK and uniqueness checks are in the database. Automatic create_all is appropriate for a demo, not migrations. Docker builds a single service and uses a non-root user. The hosted configuration expects external durable PostgreSQL; a local named Docker volume supports SQLite. A deployed public environment must be treated as a shared fictional-data sandbox. The PostgreSQL integration was verified locally against PostgreSQL 16.2; hosted deployment and persistence across hosted restarts are not yet verified. See TEST_RESULTS.md.

## Deliberate cuts

No simultaneous cursor presence, CRDT/OT, comments, email notifications, document deletion, version history, PDF export, real login, or complex organization hierarchy. No runtime LLM: the assignment evaluates AI-enabled development, not an AI feature.

If another 2–4 hours were available: publish and verify on a durable hosted database first; add per-reviewer isolation/authentication and rate limiting; add conflict recovery UI allowing copying/downloading a local draft. Further time could add version history and real-time collaboration.
