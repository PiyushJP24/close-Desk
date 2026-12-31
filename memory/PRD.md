# SignOff — PRD

## Problem statement
A web app where freelancers and small agencies turn proposals Claude writes into client approvals and payments. React + FastAPI + MongoDB, config from env vars (it can be deployed outside Emergent). No AI/LLM features, no email, no payment gateway. Build order: 1 Core + MCP, 2 Users, 3 Payments, 4 Version history.

## User choices
- Email and password sign-in (own JWT, bcrypt). Demo user: demo@signoff.app / Demo@1234
- UPI shown as an ID with a copy button plus a scannable QR code with the amount (INR only)
- A payment becomes Overdue automatically once its due date passes (UTC date)
- Dummy UPI ID demo@signoffdemo in the sample data

## Architecture
- backend/core.py: database, proposal rules (create/update/lock/versions/reminder, payment status)
- backend/mcp_app.py: MCP server on mcp 2.x MCPServer, stateless Streamable HTTP with JSON responses, mounted at /api/mcp/{user_key}. Tools: create_proposal, list_proposals, get_proposal, update_proposal, get_pipeline, save_reminder
- backend/server.py: REST API (auth, proposals, publish, payment, reminder, versions, public client endpoints)
- backend/seed.py: demo user and 3 sample proposals
- Env: MONGO_URL, DB_NAME, CORS_ORIGINS, PUBLIC_APP_URL, DEMO_PASSWORD, JWT_SECRET
- Frontend pages: Login/Signup, Dashboard, Editor, Client page /p/:token, Connect Claude

## Implemented (Dec 2026)
- Phase 1: proposal status flow (Draft → Sent → Viewed / Changes Requested → Accepted). Drafts are private. Accepted proposals are locked. The dashboard refreshes every 5 seconds. The editor shows a live preview. The client page works like a printed document.
- Phase 2: signup and login, each user sees only their own data, a personal MCP URL that can be regenerated, and the Connect Claude page
- Phase 3: payment requests (amount, due date, UPI) on accepted proposals, Unpaid/Overdue/Paid status, mark as paid, UPI QR code on the client page, editable reminders
- Phase 4: version history with old vs new values for each edit made after publishing (source: Editor or Claude)
- Fixes after testing: removed emergentintegrations and litellm from requirements; accepting checks the revision the client saw; atomic conditional writes on edit, accept and request changes

## Fix round 2 (Dec 2026)
- New proposal opens an empty editor at /proposals/new. The record is created on the first Save or Publish, and only if something has been entered.
- Publishing requires a title, client name, at least one deliverable and a price above 0. This is checked in the backend for the web app and for MCP create/update, and the editor lists what is missing.
- After publishing, the editor shows a "Published. Copy the link and send it to your client." notice with a Copy Link button.
- Proposals can be deleted from the editor after a confirmation, except accepted ones.
- Blank proposals are removed on startup.
- UPI payment requests are allowed on INR proposals only. Totals are shown per currency on the dashboard and in get_pipeline. Unpaid totals use payment amounts.
- Money shows without .00, and counts use singular/plural correctly. The Connect Claude copy and example prompt are updated, and "New proposal" is removed from the sidebar.
- Saving from the editor sends the revision it loaded, so a stale form cannot overwrite newer changes.
- Added README.md and `python seed.py reset`.

## Backlog (from test report)
- P1: Revoke sessions on the server at logout; group get_pipeline totals by currency; block or warn on UPI requests for non-INR proposals; conditional writes for payment edits
- P1: Password reset (needs an email provider, which is out of scope today)
- P2: Keyboard-focusable dashboard rows; a delete-draft button; reordering deliverables; a "needs follow-up" filter tab; a local-timezone due date; warning before leaving with unsaved edits; clear session and redirect on 401
- Deploying outside Emergent: remove @emergentbase packages and the Emergent scripts in public/index.html; serve the SPA with a deep-link fallback; use a separate API base URL for MCP if the API runs on a different host
