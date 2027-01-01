import os
import uuid
import secrets
from pathlib import Path
from datetime import datetime, timezone
from typing import Optional, List

from dotenv import load_dotenv
from fastapi import HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field

load_dotenv(Path(__file__).parent / ".env")

client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]
APP_URL = os.environ["PUBLIC_APP_URL"].rstrip("/")
API_URL = os.environ["PUBLIC_API_URL"].rstrip("/")
DEMO_EMAIL = "demo@signoff.app"

DRAFT, SENT, VIEWED, CHANGES, ACCEPTED = "Draft", "Sent", "Viewed", "Changes Requested", "Accepted"
EDITABLE = ["title", "client_name", "scope", "timeline", "price", "currency", "notes"]


class ProposalFields(BaseModel):
    title: Optional[str] = Field(None, max_length=200)
    client_name: Optional[str] = Field(None, max_length=200)
    scope: Optional[List[str]] = None
    timeline: Optional[str] = Field(None, max_length=500)
    price: Optional[float] = Field(None, ge=0)
    currency: Optional[str] = Field(None, min_length=3, max_length=3)
    notes: Optional[str] = Field(None, max_length=5000)
    revision: Optional[str] = Field(None, max_length=64)


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


def milestone_status(m: dict) -> str:
    if m["status"] == "Paid":
        return "Paid"
    return "Overdue" if m["due_date"] < datetime.now(timezone.utc).date().isoformat() else "Unpaid"


def decorate(p: dict) -> dict:
    ms = p.get("milestones")
    if not ms:
        return p
    ms = [{**m, "status": milestone_status(m)} for m in ms]
    open_ms = [m for m in ms if m["status"] != "Paid"]
    status = "Paid" if not open_ms else "Overdue" if any(m["status"] == "Overdue" for m in open_ms) else "Unpaid"
    paid_amount = round(sum(m["amount"] for m in ms if m["status"] == "Paid"), 2)
    summary = {"status": status, "amount": round(sum(m["amount"] for m in open_ms), 2),
               "overdue_amount": round(sum(m["amount"] for m in open_ms if m["status"] == "Overdue"), 2),
               "paid_amount": paid_amount, "total": round(float(p["price"]), 2),
               "balance": round(max(float(p["price"]) - paid_amount, 0), 2), "currency": p["currency"],
               "upi_id": p.get("upi_id"), "next_due_date": min((m["due_date"] for m in open_ms), default=None),
               "milestones_paid": len(ms) - len(open_ms), "milestones_count": len(ms)}
    return {**p, "milestones": ms, "payment": summary}


async def log_event(p: dict, type_: str, actor: str, detail: Optional[str] = None, at: Optional[str] = None):
    await db.proposal_events.insert_one({"id": new_id(), "proposal_id": p["id"], "owner_id": p["owner_id"],
                                         "type": type_, "actor": actor, "detail": detail, "at": at or now()})


async def list_events(owner_id: str, pid: str) -> list:
    await get_owned(owner_id, pid)
    return await db.proposal_events.find({"proposal_id": pid, "owner_id": owner_id}, {"_id": 0}).sort("at", 1).to_list(1000)


def actor_of(source: str) -> str:
    return "Claude" if source == "Claude" else "Owner"


def with_links(p: dict) -> dict:
    p = decorate(p)
    return {**p, "editor_url": f"{APP_URL}/proposals/{p['id']}", "client_url": f"{APP_URL}/p/{p['public_token']}"}


def clean_changes(data: dict) -> dict:
    out = {k: v for k, v in data.items() if k in EDITABLE and v is not None}
    if "scope" in out:
        out["scope"] = [s.strip() for s in out["scope"] if s and s.strip()]
    if "currency" in out:
        out["currency"] = out["currency"].upper()
    return out


def publish_problems(p: dict) -> list:
    missing = []
    if not (p.get("title") or "").strip():
        missing.append("a title")
    if not (p.get("client_name") or "").strip():
        missing.append("a client name")
    if not [s for s in p.get("scope") or [] if s and s.strip()]:
        missing.append("at least one deliverable")
    if not (p.get("price") or 0) > 0:
        missing.append("a price above 0")
    return missing


def check_publishable(p: dict):
    missing = publish_problems(p)
    if missing:
        raise HTTPException(422, "Cannot publish yet. Please add " + ", ".join(missing) + ".")


def has_content(d: dict) -> bool:
    return any([(d.get(k) or "").strip() for k in ("title", "client_name", "timeline", "notes")]) or \
        bool(d.get("scope")) or (d.get("price") or 0) > 0


async def get_owned(owner_id: str, pid: str) -> dict:
    p = await db.proposals.find_one({"id": pid, "owner_id": owner_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Proposal not found")
    return p


async def list_owned(owner_id: str, status: Optional[str] = None) -> list:
    q = {"owner_id": owner_id}
    if status:
        q["status"] = status
    return await db.proposals.find(q, {"_id": 0}).sort("last_activity_at", -1).to_list(1000)


async def create_proposal(owner_id: str, data: dict, publish: bool = False, source: str = "Editor",
                          note: Optional[str] = None) -> dict:
    ts = now()
    doc = {
        "id": new_id(), "owner_id": owner_id,
        "title": "", "client_name": "", "scope": [], "timeline": "",
        "price": 0.0, "currency": "INR", "notes": "",
        "status": DRAFT, "client_comment": None, "accepted_name": None, "accepted_at": None,
        "public_token": secrets.token_urlsafe(16),
        "created_at": ts, "updated_at": ts, "last_activity_at": ts,
        "published_at": None, "last_viewed_at": None,
    }
    changes = clean_changes(data)
    if not has_content(changes):
        raise HTTPException(422, "Add some details before saving this proposal.")
    doc.update(changes)
    if publish:
        check_publishable(doc)
        doc.update(status=SENT, published_at=ts)
    await db.proposals.insert_one(dict(doc))
    await log_event(doc, "created", actor_of(source), note, ts)
    if publish:
        await log_event(doc, "sent", actor_of(source), "Client link published", ts)
    return doc


async def save_version(p: dict, changes: dict, source: str, ts: str):
    n = await db.proposal_versions.count_documents({"proposal_id": p["id"]})
    await db.proposal_versions.insert_one({
        "id": new_id(), "proposal_id": p["id"], "owner_id": p["owner_id"], "version": n + 1, "source": source,
        "status_before": p["status"], "changed": list(changes), "created_at": ts,
        "before": {k: p.get(k) for k in changes}, "after": dict(changes),
    })


async def list_versions(owner_id: str, pid: str) -> list:
    await get_owned(owner_id, pid)
    return await db.proposal_versions.find({"proposal_id": pid, "owner_id": owner_id}, {"_id": 0}).sort("version", -1).to_list(500)


async def update_proposal(owner_id: str, pid: str, data: dict, publish: bool = False, source: str = "Editor") -> dict:
    p = await get_owned(owner_id, pid)
    if data.get("revision") and data["revision"] != p["updated_at"]:
        raise HTTPException(409, "This proposal changed while you were editing. Reload to see the latest version.")
    changes = {k: v for k, v in clean_changes(data).items() if p.get(k) != v}
    if p["status"] == ACCEPTED and changes:
        raise HTTPException(409, "This proposal has been accepted and its content is locked")
    ts = now()
    update = dict(changes)
    if changes and p["status"] == CHANGES:
        update["status"] = SENT
    if publish and p["status"] == DRAFT:
        update.update(status=SENT, published_at=ts)
    if update.get("status", p["status"]) != DRAFT:
        check_publishable({**p, **update})
    if not update:
        return p
    update.update(updated_at=ts, last_activity_at=ts)
    res = await db.proposals.update_one(
        {"id": pid, "status": p["status"], "updated_at": p["updated_at"]}, {"$set": update})
    if not res.modified_count:
        raise HTTPException(409, "This proposal changed while you were editing. Reload to see the latest version.")
    if changes and p["status"] != DRAFT:
        await save_version(p, changes, source, ts)
        await log_event(p, "revised", actor_of(source), "Changed " + ", ".join(changes), ts)
    if update.get("status") == SENT and p["status"] == DRAFT:
        await log_event(p, "sent", actor_of(source), "Client link published", ts)
    return {**p, **update}


async def get_public(token: str) -> dict:
    p = await db.proposals.find_one({"public_token": token}, {"_id": 0})
    if not p or p["status"] == DRAFT:
        raise HTTPException(404, "This proposal is not available")
    return p


def public_view(p: dict, owner: Optional[dict]) -> dict:
    keys = EDITABLE + ["status", "client_comment", "accepted_name", "accepted_at", "published_at", "updated_at"]
    out = {k: p.get(k) for k in keys}
    d = decorate(p)
    out["payment"] = d.get("payment")
    out["milestones"] = d.get("milestones") or []
    out["is_demo"] = (owner or {}).get("email") == DEMO_EMAIL
    out["from_name"] = (owner or {}).get("name", "")
    out["from_email"] = (owner or {}).get("email", "")
    return out


async def save_reminder(owner_id: str, pid: str, text: str) -> dict:
    p = await get_owned(owner_id, pid)
    reminder = {"text": text.strip(), "updated_at": now()}
    await db.proposals.update_one({"id": pid}, {"$set": {"reminder": reminder}})
    return {**p, "reminder": reminder}


async def backfill_events():
    have = set(await db.proposal_events.distinct("proposal_id"))
    async for p in db.proposals.find({"id": {"$nin": list(have)}}, {"_id": 0}):
        ev = [("created", "Owner", None, p["created_at"])]
        if p.get("published_at"):
            ev.append(("sent", "Owner", "Client link published", p["published_at"]))
        async for v in db.proposal_versions.find({"proposal_id": p["id"]}, {"_id": 0}):
            ev.append(("revised", "Claude" if v["source"] == "Claude" else "Owner", "Changed " + ", ".join(v["changed"]), v["created_at"]))
        if p.get("last_viewed_at"):
            ev.append(("viewed", "Client", None, p["last_viewed_at"]))
        if p.get("client_comment"):
            ev.append(("changes_requested", "Client", p["client_comment"], p.get("last_viewed_at") or p["updated_at"]))
        if p.get("accepted_at"):
            ev.append(("accepted", "Client", f"Signed by {p['accepted_name']}", p["accepted_at"]))
        for m in p.get("milestones") or []:
            if m.get("paid_at"):
                ev.append(("paid", "Owner", m["label"], m["paid_at"]))
        for t, actor, detail, at in ev:
            await log_event(p, t, actor, detail, at)
