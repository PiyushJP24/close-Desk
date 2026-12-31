# SignOff

Freelancers and small agencies use SignOff to turn proposals (often written by Claude) into client approvals and payment requests.
Stack: React (CRA + Tailwind), FastAPI, MongoDB. The MCP server uses the official Python `mcp` SDK (Streamable HTTP, stateless) and runs at `/api/mcp/{user_key}`.

## Environment variables

### Backend (`backend/.env`)
| Variable | Purpose |
|---|---|
| `MONGO_URL` | MongoDB connection string |
| `DB_NAME` | Database name |
| `CORS_ORIGINS` | Allowed browser origins, comma separated (e.g. `https://signoff.example.com`) |
| `PUBLIC_APP_URL` | Public URL of the app with no trailing slash. Used for every editor, client and MCP link. The frontend and `/api` must be served from this host. |
| `JWT_SECRET` | Long random string used to sign login tokens |
| `DEMO_PASSWORD` | Password for the seeded demo user `demo@signoff.app` |

### Frontend (`frontend/.env`)
| Variable | Purpose |
|---|---|
| `REACT_APP_BACKEND_URL` | Public base URL of the backend (usually the same as `PUBLIC_APP_URL`). The app calls `${REACT_APP_BACKEND_URL}/api/...` |

## Run locally
```bash
# backend
cd backend
pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8001

# frontend
cd frontend
yarn install
yarn start
```
On startup the backend creates its indexes, removes blank proposals and seeds the demo user with 3 sample proposals if that user has none.
Reset the demo data: `cd backend && python seed.py reset`.

## Deploy
1. Provision MongoDB and set the backend env variables. `PUBLIC_APP_URL` is your public domain.
2. Run the backend with `uvicorn server:app --host 0.0.0.0 --port 8001` (one worker is fine because MCP is stateless).
3. Build the frontend with `REACT_APP_BACKEND_URL` set: `yarn build`. Serve `frontend/build` as a single-page app: unknown paths such as `/p/<token>` and `/proposals/<id>` must fall back to `index.html`.
4. Route `/api/*` on the same domain to the backend, and everything else to the static build.
5. In Claude, go to Settings → Connectors → Add custom connector, paste the URL from the app's Connect Claude page, and choose "No sign-in".

## Notes
- No email is sent and no payment gateway is used. Clients pay by UPI directly (INR proposals only). The owner marks a payment as Paid.
- A payment becomes Overdue automatically once its due date (UTC) has passed.
