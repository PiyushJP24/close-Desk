import os
import logging
import secrets
from contextlib import asynccontextmanager

import bcrypt
from fastapi import FastAPI, APIRouter, Depends, HTTPException
from datetime import date, datetime, timedelta, timezone

import jwt
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, EmailStr
from pymongo import ASCENDING, IndexModel
from starlette.middleware.cors import CORSMiddleware
from starlette.routing import Route

import core
from core import db, ProposalFields
from mcp_app import mcp, MCPEndpoint
from seed import seed_demo, hash_pw

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

INDEXES = {
    "users": [IndexModel([("id", ASCENDING)], unique=True), IndexModel([("email", ASCENDING)], unique=True),
              IndexModel([("mcp_key", ASCENDING)], unique=True)],
    "proposals": [IndexModel([("id", ASCENDING)], unique=True), IndexModel([("public_token", ASCENDING)], unique=True),
                  IndexModel([("owner_id", ASCENDING), ("last_activity_at", ASCENDING)])],
    "proposal_versions": [IndexModel([("proposal_id", ASCENDING), ("version", ASCENDING)], unique=True)],
}


async def ensure_indexes():
    for coll, models in INDEXES.items():
        try:
            await db[coll].create_indexes(models)
        except Exception as exc:
            logger.error("ensure_indexes(%s): %s", coll, exc)


@asynccontextmanager
async def lifespan(app):
    await ensure_indexes()
    await seed_demo()
    async with mcp.session_manager.run():
        yield
    core.client.close()


app = FastAPI(lifespan=lifespan)
api = APIRouter(prefix="/api")


bearer = HTTPBearer(auto_error=False)


def make_token(uid: str) -> str:
    exp = datetime.now(timezone.utc) + timedelta(days=14)
    return jwt.encode({"sub": uid, "exp": exp}, os.environ["JWT_SECRET"], algorithm="HS256")


async def get_owner(cred: HTTPAuthorizationCredentials = Depends(bearer)) -> dict:
    if not cred:
        raise HTTPException(401, "Not authenticated")
    try:
        uid = jwt.decode(cred.credentials, os.environ["JWT_SECRET"], algorithms=["HS256"])["sub"]
    except jwt.PyJWTError:
        raise HTTPException(401, "Session expired, please log in again")
    user = await db.users.find_one({"id": uid}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(401, "Not authenticated")
    return user


def public_user(u: dict) -> dict:
    return {"id": u["id"], "email": u["email"], "name": u["name"], "mcp_key": u["mcp_key"],
            "mcp_url": f"{core.APP_URL}/api/mcp/{u['mcp_key']}"}


class SignupIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


@api.post("/auth/signup")
async def signup(body: SignupIn):
    email = body.email.lower()
    if await db.users.find_one({"email": email}, {"_id": 1}):
        raise HTTPException(409, "An account with this email already exists")
    user = {"id": core.new_id(), "email": email, "name": body.name.strip(), "password_hash": hash_pw(body.password),
            "mcp_key": secrets.token_urlsafe(24), "created_at": core.now()}
    await db.users.insert_one(dict(user))
    return {"token": make_token(user["id"]), "user": public_user(user)}


@api.post("/auth/login")
async def login(body: LoginIn):
    user = await db.users.find_one({"email": body.email.lower()}, {"_id": 0})
    if not user or not bcrypt.checkpw(body.password.encode(), user["password_hash"].encode()):
        raise HTTPException(401, "Incorrect email or password")
    return {"token": make_token(user["id"]), "user": public_user(user)}


@api.post("/me/rotate-mcp-key")
async def rotate_key(user=Depends(get_owner)):
    key = secrets.token_urlsafe(24)
    await db.users.update_one({"id": user["id"]}, {"$set": {"mcp_key": key}})
    return public_user({**user, "mcp_key": key})


class CreateIn(ProposalFields):
    publish: bool = False


class AcceptIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    revision: str = Field(min_length=1, max_length=64)


class ChangesIn(BaseModel):
    comment: str = Field(min_length=3, max_length=5000)


@api.get("/")
async def root():
    return {"app": "SignOff", "ok": True}


@api.get("/me")
async def me(user=Depends(get_owner)):
    return public_user(user)


@api.get("/proposals")
async def list_proposals(user=Depends(get_owner)):
    return [core.with_links(p) for p in await core.list_owned(user["id"])]


@api.post("/proposals")
async def create_proposal(body: CreateIn, user=Depends(get_owner)):
    p = await core.create_proposal(user["id"], body.model_dump(exclude={"publish"}), body.publish)
    return core.with_links(p)


@api.get("/proposals/{pid}")
async def get_proposal(pid: str, user=Depends(get_owner)):
    return core.with_links(await core.get_owned(user["id"], pid))


@api.put("/proposals/{pid}")
async def update_proposal(pid: str, body: ProposalFields, user=Depends(get_owner)):
    return core.with_links(await core.update_proposal(user["id"], pid, body.model_dump()))


@api.get("/proposals/{pid}/versions")
async def proposal_versions(pid: str, user=Depends(get_owner)):
    return await core.list_versions(user["id"], pid)


@api.post("/proposals/{pid}/publish")
async def publish_proposal(pid: str, user=Depends(get_owner)):
    return core.with_links(await core.update_proposal(user["id"], pid, {}, publish=True))


@api.delete("/proposals/{pid}")
async def delete_proposal(pid: str, user=Depends(get_owner)):
    p = await core.get_owned(user["id"], pid)
    if p["status"] == core.ACCEPTED:
        raise HTTPException(409, "Accepted proposals cannot be deleted")
    await db.proposals.delete_one({"id": pid, "owner_id": user["id"], "status": {"$ne": core.ACCEPTED}})
    await db.proposal_versions.delete_many({"proposal_id": pid, "owner_id": user["id"]})
    return {"ok": True}


class PaymentIn(BaseModel):
    amount: float = Field(gt=0)
    due_date: date
    upi_id: str = Field(pattern=r"^[A-Za-z0-9._-]{2,256}@[A-Za-z0-9.-]{2,64}$")


class PaidIn(BaseModel):
    paid: bool


class ReminderIn(BaseModel):
    text: str = Field(max_length=5000)


@api.post("/proposals/{pid}/payment")
async def request_payment(pid: str, body: PaymentIn, user=Depends(get_owner)):
    p = await core.get_owned(user["id"], pid)
    if p["status"] != core.ACCEPTED:
        raise HTTPException(409, "Payment can only be requested on accepted proposals")
    if p["currency"] != "INR":
        raise HTTPException(409, "UPI payment requests are only available for INR proposals")
    if (p.get("payment") or {}).get("status") == "Paid":
        raise HTTPException(409, "This proposal is already marked as paid")
    ts = core.now()
    pay = {"amount": body.amount, "currency": p["currency"], "due_date": body.due_date.isoformat(),
           "upi_id": body.upi_id.strip(), "status": "Unpaid",
           "requested_at": (p.get("payment") or {}).get("requested_at", ts), "paid_at": None}
    await db.proposals.update_one({"id": pid}, {"$set": {"payment": pay, "last_activity_at": ts}})
    return core.with_links({**p, "payment": pay})


@api.post("/proposals/{pid}/payment/status")
async def set_paid(pid: str, body: PaidIn, user=Depends(get_owner)):
    p = await core.get_owned(user["id"], pid)
    if not p.get("payment"):
        raise HTTPException(409, "No payment has been requested yet")
    ts = core.now()
    pay = {**p["payment"], "status": "Paid" if body.paid else "Unpaid", "paid_at": ts if body.paid else None}
    await db.proposals.update_one({"id": pid}, {"$set": {"payment": pay, "last_activity_at": ts}})
    return core.with_links({**p, "payment": pay})


@api.put("/proposals/{pid}/reminder")
async def save_reminder(pid: str, body: ReminderIn, user=Depends(get_owner)):
    return core.with_links(await core.save_reminder(user["id"], pid, body.text))


async def owner_of(p):
    return await db.users.find_one({"id": p["owner_id"]}, {"_id": 0, "name": 1, "email": 1})


@api.get("/public/{token}")
async def public_get(token: str):
    p = await core.get_public(token)
    ts = core.now()
    update = {"last_viewed_at": ts, "last_activity_at": ts}
    await db.proposals.update_one({"id": p["id"]}, {"$set": update})
    if p["status"] == core.SENT:
        await db.proposals.update_one({"id": p["id"], "status": core.SENT}, {"$set": {"status": core.VIEWED}})
        update["status"] = core.VIEWED
    p.update(update)
    return core.public_view(p, await owner_of(p))


@api.post("/public/{token}/accept")
async def public_accept(token: str, body: AcceptIn):
    p = await core.get_public(token)
    if p["status"] == core.ACCEPTED:
        raise HTTPException(409, "This proposal has already been accepted")
    if body.revision != p["updated_at"]:
        raise HTTPException(409, "This proposal was just updated. Please review the latest version before accepting.")
    ts = core.now()
    update = {"status": core.ACCEPTED, "accepted_name": body.name.strip(), "accepted_at": ts, "last_activity_at": ts}
    res = await db.proposals.update_one(
        {"id": p["id"], "updated_at": body.revision, "status": {"$in": [core.SENT, core.VIEWED, core.CHANGES]}},
        {"$set": update})
    if not res.modified_count:
        raise HTTPException(409, "This proposal was just updated. Please review the latest version before accepting.")
    p.update(update)
    return core.public_view(p, await owner_of(p))


@api.post("/public/{token}/request-changes")
async def public_changes(token: str, body: ChangesIn):
    p = await core.get_public(token)
    if p["status"] == core.ACCEPTED:
        raise HTTPException(409, "This proposal has already been accepted")
    ts = core.now()
    update = {"status": core.CHANGES, "client_comment": body.comment.strip(), "last_activity_at": ts}
    res = await db.proposals.update_one(
        {"id": p["id"], "status": {"$in": [core.SENT, core.VIEWED, core.CHANGES]}}, {"$set": update})
    if not res.modified_count:
        raise HTTPException(409, "This proposal has already been accepted")
    p.update(update)
    return core.public_view(p, await owner_of(p))


app.include_router(api)
app.router.routes.append(Route("/api/mcp/{user_key}", endpoint=MCPEndpoint(), methods=["GET", "POST", "DELETE"]))

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ["CORS_ORIGINS"].split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
