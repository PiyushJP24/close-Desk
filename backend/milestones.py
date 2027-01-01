import re
import secrets
from datetime import date
from typing import List, Optional

from fastapi import HTTPException
from pydantic import BaseModel, Field

import core
from core import db

UPI_RE = re.compile(r"^[A-Za-z0-9._-]{2,256}@[A-Za-z0-9.-]{2,64}$")


class MilestoneIn(BaseModel):
    id: Optional[str] = Field(None, max_length=64)
    label: str = Field(min_length=1, max_length=80)
    amount: float = Field(gt=0)
    due_date: date


class MilestonesIn(BaseModel):
    upi_id: str = Field(min_length=3, max_length=320)
    milestones: List[MilestoneIn] = Field(min_length=1, max_length=12)


def money(v: float) -> str:
    return f"{v:,.2f}".rstrip("0").rstrip(".")


async def set_milestones(owner_id: str, pid: str, upi_id: str, items: List[MilestoneIn], actor: str = "Owner") -> dict:
    p = await core.get_owned(owner_id, pid)
    if p["status"] != core.ACCEPTED:
        raise HTTPException(409, "Payment milestones can only be set on accepted proposals")
    if p["currency"] != "INR":
        raise HTTPException(409, "UPI payment requests are only available for INR proposals")
    upi_id = upi_id.strip()
    if not UPI_RE.match(upi_id):
        raise HTTPException(422, "Enter a valid UPI ID, e.g. name@bank")
    total = round(sum(m.amount for m in items), 2)
    if abs(total - float(p["price"])) > 0.005:
        raise HTTPException(422, f"Milestones add up to {money(total)} but the proposal total is {money(p['price'])}. "
                                 "Adjust the amounts so they match.")
    existing = p.get("milestones")
    paid = {m["id"]: m for m in existing or [] if m["status"] == "Paid"}
    incoming = {m.id for m in items if m.id}
    if set(paid) - incoming:
        raise HTTPException(409, "Paid milestones cannot be removed. Mark them unpaid first.")
    new = []
    for m in items:
        if m.id in paid:
            if abs(paid[m.id]["amount"] - m.amount) > 0.005:
                raise HTTPException(409, f"'{paid[m.id]['label']}' is already paid, so its amount cannot change")
            new.append(paid[m.id])
        else:
            new.append({"id": m.id or core.new_id(), "label": m.label.strip(), "amount": round(m.amount, 2),
                        "due_date": m.due_date.isoformat(), "status": "Unpaid", "paid_at": None, "receipt_no": None})
    ts = core.now()
    res = await db.proposals.update_one(
        {"id": pid, "owner_id": owner_id, "milestones": existing},
        {"$set": {"milestones": new, "upi_id": upi_id, "last_activity_at": ts}})
    if not res.modified_count:
        raise HTTPException(409, "Payments changed while you were editing. Reload and try again.")
    detail = ", ".join(f"{m['label']} {money(m['amount'])}" for m in new)
    await core.log_event(p, "payment_requested", actor, f"{detail} · UPI {upi_id}", ts)
    return {**p, "milestones": new, "upi_id": upi_id}


async def mark_milestone(owner_id: str, pid: str, mid: str, paid: bool) -> dict:
    p = await core.get_owned(owner_id, pid)
    m = next((x for x in p.get("milestones") or [] if x["id"] == mid), None)
    if not m:
        raise HTTPException(404, "Milestone not found")
    if (m["status"] == "Paid") == paid:
        return p
    ts = core.now()
    receipt = f"CD-{ts[:4]}-{secrets.token_hex(3).upper()}" if paid else None
    res = await db.proposals.update_one(
        {"id": pid, "owner_id": owner_id, "milestones": {"$elemMatch": {"id": mid, "status": m["status"]}}},
        {"$set": {"milestones.$.status": "Paid" if paid else "Unpaid", "milestones.$.paid_at": ts if paid else None,
                  "milestones.$.receipt_no": receipt, "last_activity_at": ts}})
    if not res.modified_count:
        raise HTTPException(409, "This payment changed in the meantime. Reload and try again.")
    await core.log_event(p, "paid" if paid else "payment_unmarked", "Owner",
                         f"{m['label']} {money(m['amount'])}" + (f" · receipt {receipt}" if paid else ""), ts)
    return await core.get_owned(owner_id, pid)


async def migrate_legacy_payments():
    async for p in db.proposals.find({"payment": {"$type": "object"}, "milestones": None}, {"_id": 0}):
        pay = p["payment"]
        full = abs(float(pay["amount"]) - float(p["price"])) < 0.005
        m = {"id": core.new_id(), "label": "Full payment" if full else "Payment", "amount": pay["amount"], "due_date": pay["due_date"],
             "status": pay["status"], "paid_at": pay.get("paid_at"),
             "receipt_no": f"CD-{pay['paid_at'][:4]}-{secrets.token_hex(3).upper()}" if pay["status"] == "Paid" else None}
        await db.proposals.update_one({"id": p["id"]}, {"$set": {"milestones": [m], "upi_id": pay["upi_id"]},
                                                          "$unset": {"payment": ""}})
