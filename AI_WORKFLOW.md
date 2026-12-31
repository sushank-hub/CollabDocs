# AI-native workflow note

## Tools and impact

ChatGPT assisted in interpreting the assignment, selecting a small product slice, generating the initial React/TipTap and FastAPI/SQLAlchemy implementation, writing validation and authorization tests, and drafting documentation/deployment configuration. It also ran local commands to install dependencies, build the frontend and execute automated tests. No paid AI API is needed by the product.

## What changed or was rejected

- Rejected a Google Docs clone and simultaneous real-time collaboration; prioritized a coherent asynchronous create/save/share flow.
- Chose structured TipTap JSON with an allowlist over saving arbitrary HTML. Rejected embedding unsafe HTML from imports.
- Chose TXT/Markdown instead of trying to support arbitrary documents and attachments. Format limits are explicit.
- Added server-side role enforcement and atomic revision checks instead of trusting frontend permissions or overwriting stale versions.
- Corrected an invalid icon import after the initial production build failed. Used the real build and automated tests instead of assuming generated code worked.
- Kept demo authentication explicit rather than presenting seeded identities as production-grade login.
- Extended the test harness to run the same API suite against SQLite or a disposable PostgreSQL database. Checked both database engines and added a PostgreSQL CI job.
- Did not invent a deployment, walkthrough recording, or test outcome.

## Verification and ownership

See TEST_RESULTS.md for actually executed checks and limitations. The source is AI-assisted, and a human submitter should review the implementation, run it locally, test the complete flow, and record a walkthrough in their own words. They should update this note to accurately identify their own changes, verification and decisions after review; do not claim unperformed human work. Deployment credentials and a public video were not provided.
