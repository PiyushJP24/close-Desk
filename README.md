# CloseDesk

Freelancers and small agencies use CloseDesk to turn proposals (often written by Claude) into client approvals, milestone payments and receipts.
Stack: React (CRA + Tailwind) on Vercel, FastAPI on Render, MongoDB Atlas. The MCP server uses the official Python `mcp` SDK (Streamable HTTP, stateless) and runs inside the API at `/api/mcp/{user_key}`.

## Environment variables

### Backend (Render, or `backend/.env` locally)
| Variable | Example | Purpose |
|---|---|---|
| `MONGO_URL` | `mongodb+srv://user:pass@cluster0.xxxx.mongodb.net/?retryWrites=true&w=majority` | MongoDB Atlas connection string |
| `DB_NAME` | `closedesk` | Database name |
| `PUBLIC_APP_URL` | `https://closedesk-sable.vercel.app/` | Public frontend URL. Used for editor, client, receipt links |
| `PUBLIC_API_URL` | `https://closedesk-api.onrender.com` | Public backend URL. Used for each user's MCP URL |
| `CORS_ORIGINS` | `https://closedesk.vercel.app` | Allowed browser origins, comma separated |
| `JWT_SECRET` | long random string | Signs login tokens |
| `DEMO_PASSWORD` | `Demo@1234` | Password for the seeded demo user `demo@signoff.app` |

### Frontend (Vercel, or `frontend/.env` locally)
| Variable | Example | Purpose |
|---|---|---|
| `REACT_APP_BACKEND_URL` | `https://closedesk-api.onrender.com` | Backend base URL. The app calls `${REACT_APP_BACKEND_URL}/api/...` |

No trailing slashes. URLs and secrets are not hardcoded anywhere in the code.

## Run locally
```bash
# backend (Python 3.11)
cd backend
pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8001

# frontend (Node 18+)
cd frontend
yarn install
yarn start
```
On startup the backend creates indexes, migrates older single payments into milestones, backfills activity timelines, removes blank proposals, and seeds the demo user with 3 sample proposals if that user has none.
Reset the demo data: `cd backend && python seed.py reset`.

## Deploy

### 1. MongoDB Atlas
1. Create a cluster (the free M0 tier is fine) and a database user.
2. Under Network Access, allow Render's outbound IPs (or `0.0.0.0/0` for a quick start).
3. Copy the `mongodb+srv://...` connection string to use as `MONGO_URL`.

### 2. Backend on Render
1. Push the repo to GitHub. In Render, choose **New → Blueprint** and select the repo. `render.yaml` creates the `closedesk-api` web service, or you can create a Python web service yourself:
   - Root directory: `backend`
   - Build command: `pip install -r requirements.txt`
   - Start command: `uvicorn server:app --host 0.0.0.0 --port $PORT`
   - Health check path: `/api/`
2. Set the backend env variables listed above. `PUBLIC_API_URL` is the service's `onrender.com` URL (or your custom domain).
3. Deploy and check that `https://<api>/api/` returns `{"app":"CloseDesk","ok":true}`.

### 3. Frontend on Vercel
1. Import the repo in Vercel and set **Root Directory** to `frontend`. `vercel.json` sets up the CRA build and the SPA rewrite, so deep links like `/p/<token>` and `/proposals/<id>` work.
2. Add `REACT_APP_BACKEND_URL` = your Render URL, then deploy.
3. Put the Vercel URL in `PUBLIC_APP_URL` and `CORS_ORIGINS` on Render, and redeploy the backend.

### 4. Connect Claude
Log in, open **Connect Claude**, and copy your personal MCP URL (`https://<api>/api/mcp/<key>`). In Claude, go to Settings → Connectors → Add custom connector, paste the URL and choose "No sign-in".

MCP tools: `create_proposal`, `list_proposals`, `get_proposal`, `update_proposal`, `get_pipeline`, `save_reminder`, `set_payment_milestones`, `get_payment_status`, `get_timeline`.

## Notes
- No email is sent and no payment gateway is used. Clients pay by UPI directly (INR proposals only), and the owner marks each milestone as paid, which issues a printable receipt.
- A milestone becomes Overdue automatically once its due date (UTC) has passed.
- Render free instances sleep when idle, so the first request (including the first MCP call from Claude) can take around 30 seconds.
