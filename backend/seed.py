import os
import secrets
from datetime import datetime, timedelta, timezone

import bcrypt

from core import db, new_id, now, DEMO_EMAIL, backfill_events
from milestones import migrate_legacy_payments

DEMO_UPI = "demo@closedeskdemo"


def ago(**kw) -> str:
    return (datetime.now(timezone.utc) - timedelta(**kw)).isoformat()


def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def demo_milestones() -> list:
    due = lambda d: (datetime.now(timezone.utc) + timedelta(days=d)).date().isoformat()  # noqa: E731
    return [{"id": new_id(), "label": "50% advance", "amount": 30000, "due_date": due(7), "status": "Unpaid",
             "paid_at": None, "receipt_no": None},
            {"id": new_id(), "label": "50% on delivery", "amount": 30000, "due_date": due(30), "status": "Unpaid",
             "paid_at": None, "receipt_no": None}]


async def migrate():
    await migrate_legacy_payments()
    await db.proposals.update_many({"upi_id": {"$in": ["demo@signoffdemo", "demo@upi"]}}, {"$set": {"upi_id": DEMO_UPI}})
    await backfill_events()


def demo_reminder() -> dict:
    return {"text": "Hi Arjun, a quick reminder that the 50% advance of Rs 30,000 is due next week. "
                    "You can pay by UPI from the proposal link. Thanks!", "updated_at": ago(hours=20)}


BLANK = {"title": {"$in": ["", "Untitled proposal"]}, "client_name": "", "scope": {"$size": 0},
         "timeline": {"$in": ["", None]}, "notes": {"$in": ["", None]},
         "price": {"$lte": 0}, "status": {"$ne": "Accepted"}}


async def remove_blank_proposals():
    ids = [p["id"] for p in await db.proposals.find(BLANK, {"_id": 0, "id": 1}).to_list(10000)]
    if ids:
        await db.proposals.delete_many({"id": {"$in": ids}, **BLANK})
        await db.proposal_versions.delete_many({"proposal_id": {"$in": ids}})


async def reset_demo():
    user = await db.users.find_one({"email": DEMO_EMAIL}, {"_id": 0, "id": 1})
    if user:
        await db.proposals.delete_many({"owner_id": user["id"]})
        await db.proposal_versions.delete_many({"owner_id": user["id"]})
        await db.proposal_events.delete_many({"owner_id": user["id"]})
    await seed_demo()
    await migrate()


async def seed_demo():
    await remove_blank_proposals()
    user = await db.users.find_one({"email": DEMO_EMAIL}, {"_id": 0})
    if not user:
        user = {"id": new_id(), "email": DEMO_EMAIL, "name": "Riya Kapoor Studio",
                "password_hash": hash_pw(os.environ["DEMO_PASSWORD"]), "mcp_key": secrets.token_urlsafe(24),
                "created_at": now()}
        await db.users.insert_one(dict(user))
    if await db.proposals.count_documents({"owner_id": user["id"]}):
        return
    base = {"owner_id": user["id"], "client_comment": None, "accepted_name": None, "accepted_at": None,
            "last_viewed_at": None, "published_at": None}
    samples = [
        {**base, "title": "Brand identity refresh", "client_name": "Chai Point Cafe",
         "scope": ["Logo redesign with 3 concepts", "Colour palette and typography", "Menu and signage templates"],
         "timeline": "4 weeks from kickoff", "price": 85000, "currency": "INR",
         "notes": "50% advance, 50% on delivery. Two revision rounds included.", "status": "Draft",
         "created_at": ago(hours=3), "updated_at": ago(hours=3), "last_activity_at": ago(hours=3)},
        {**base, "title": "E-commerce website build", "client_name": "Kaveri Handlooms",
         "scope": ["Shopify store setup", "Product catalogue for 120 items", "Payment and shipping configuration",
                   "Two weeks of post-launch support"],
         "timeline": "6 weeks", "price": 240000, "currency": "INR",
         "notes": "Hosting and app subscriptions billed to the client directly.", "status": "Viewed",
         "published_at": ago(days=4), "last_viewed_at": ago(days=3),
         "created_at": ago(days=5), "updated_at": ago(days=4), "last_activity_at": ago(days=3)},
        {**base, "title": "Monthly social media retainer", "client_name": "Northwind Fitness",
         "scope": ["12 posts per month", "Monthly content calendar", "Community management, weekdays"],
         "timeline": "3-month engagement starting next month", "price": 60000, "currency": "INR",
         "notes": "Billed monthly in advance.", "status": "Accepted", "accepted_name": "Arjun Mehta",
         "accepted_at": ago(days=1), "published_at": ago(days=6), "milestones": demo_milestones(), "upi_id": DEMO_UPI,
         "reminder": demo_reminder(), "last_viewed_at": ago(days=1),
         "created_at": ago(days=7), "updated_at": ago(days=6), "last_activity_at": ago(days=1)},
    ]
    for s in samples:
        await db.proposals.insert_one({**s, "id": new_id(), "public_token": secrets.token_urlsafe(16)})


if __name__ == "__main__":
    import sys
    import asyncio
    if sys.argv[1:] == ["reset"]:
        asyncio.run(reset_demo())
        print("Demo data reset")
