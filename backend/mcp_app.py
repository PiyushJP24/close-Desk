import contextvars
from typing import Annotated, Optional, List

from fastapi import HTTPException
from pydantic import BaseModel, Field, ValidationError
from starlette.responses import JSONResponse
from mcp.server.mcpserver import MCPServer
from mcp.server.transport_security import TransportSecuritySettings
from mcp.server.mcpserver.exceptions import ToolError

import core
import milestones as ms

current_owner = contextvars.ContextVar("current_owner")

mcp = MCPServer(
    name="CloseDesk",
    instructions=(
        "CloseDesk turns proposals into client approvals and payments. Use create_proposal to save a proposal you wrote, "
        "update_proposal to revise it, list_proposals / get_proposal to read status and client feedback. "
        "Use set_payment_milestones on accepted proposals to split the fee into stages, and get_payment_status / "
        "get_timeline to report payments and activity. "
        "Always share the client_url with the user when a proposal is published, and the editor_url for reviewing it."
    ),
)
mcp.streamable_http_app(
    stateless_http=True,
    json_response=True,
    transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
)


def owner_id() -> str:
    return current_owner.get()


async def run(coro):
    try:
        return await coro
    except HTTPException as e:
        raise ToolError(e.detail)


def brief(p: dict) -> dict:
    keys = ["id", "title", "client_name", "price", "currency", "status", "last_activity_at", "last_viewed_at",
            "client_comment", "editor_url", "client_url"]
    full = core.with_links(p)
    return {k: full.get(k) for k in keys}


def full(p: dict) -> dict:
    return {k: v for k, v in core.with_links(p).items() if k not in ("owner_id", "public_token")}


Title = Annotated[str, Field(description="Short proposal title, e.g. 'Website redesign for Acme'")]
Client = Annotated[str, Field(description="Client or company name the proposal is addressed to")]
Scope = Annotated[List[str], Field(description="Deliverables, one item per list entry")]
Price = Annotated[float, Field(description="Total price as a number, without currency symbols", ge=0)]


@mcp.tool(description=(
    "Save a new client proposal in CloseDesk. Use this after writing a proposal for the user. "
    "It is saved as a private Draft unless publish=true, which makes the client link live (status Sent). "
    "Publishing requires a title, client name, at least one deliverable and a price above 0. "
    "CloseDesk never emails the client: give the user the client_url so they can send it themselves. "
    "Returns the proposal with editor_url (for the user) and client_url (to send to the client)."
))
async def create_proposal(
    title: Title,
    client_name: Client,
    scope: Scope,
    price: Price,
    timeline: Annotated[str, Field(description="Delivery timeline, e.g. '3 weeks from kickoff'")] = "",
    currency: Annotated[str, Field(description="ISO currency code, default INR")] = "INR",
    notes: Annotated[str, Field(description="Terms, assumptions, payment terms or other notes")] = "",
    publish: Annotated[bool, Field(description="true to publish immediately so the client link works")] = False,
) -> dict:
    data = dict(title=title, client_name=client_name, scope=scope, price=price, timeline=timeline,
                currency=currency, notes=notes)
    return full(await run(core.create_proposal(owner_id(), data, publish)))


@mcp.tool(description=(
    "List the user's proposals, newest activity first, with status, value, last viewed time, client comment "
    "and links. Optionally filter by status: Draft, Sent, Viewed, Changes Requested, Accepted."
))
async def list_proposals(
    status: Annotated[Optional[str], Field(description="Optional status filter")] = None,
) -> dict:
    items = await core.list_owned(owner_id(), status)
    return {"count": len(items), "proposals": [brief(p) for p in items]}


@mcp.tool(description=(
    "Get one proposal in full by id: scope, timeline, price, notes, status, the client's comment "
    "(when they requested changes), who accepted it and when, plus editor_url and client_url."
))
async def get_proposal(
    proposal_id: Annotated[str, Field(description="Proposal id from list_proposals or create_proposal")],
) -> dict:
    return full(await run(core.get_owned(owner_id(), proposal_id)))


@mcp.tool(description=(
    "Update an existing proposal. Only pass the fields you want to change; scope replaces the whole list. "
    "Use this to address a client's requested changes: editing a 'Changes Requested' proposal sets it back to Sent. "
    "Set publish=true to publish a Draft (requires title, client name, at least one deliverable and price above 0). "
    "Accepted proposals are locked and cannot be edited. Nothing is emailed to the client."
))
async def update_proposal(
    proposal_id: Annotated[str, Field(description="Proposal id")],
    title: Annotated[Optional[str], Field(description="New title")] = None,
    client_name: Annotated[Optional[str], Field(description="New client name")] = None,
    scope: Annotated[Optional[List[str]], Field(description="Full new list of deliverables")] = None,
    timeline: Annotated[Optional[str], Field(description="New timeline")] = None,
    price: Annotated[Optional[float], Field(description="New total price", ge=0)] = None,
    currency: Annotated[Optional[str], Field(description="New ISO currency code")] = None,
    notes: Annotated[Optional[str], Field(description="New notes")] = None,
    publish: Annotated[bool, Field(description="true to publish a Draft")] = False,
) -> dict:
    data = dict(title=title, client_name=client_name, scope=scope, timeline=timeline, price=price,
                currency=currency, notes=notes)
    return full(await run(core.update_proposal(owner_id(), proposal_id, data, publish, source="Claude")))


@mcp.tool(description=(
    "Get the user's sales and payment pipeline in one call: every published proposal with status, value, "
    "last viewed time, the client's latest comment, payment status (Unpaid, Overdue, Paid) and due date, "
    "plus totals. Use this to decide who needs a follow-up or a payment reminder."
))
async def get_pipeline() -> dict:
    items = [core.decorate(p) for p in await core.list_owned(owner_id()) if p["status"] != core.DRAFT]
    rows = []
    for p in items:
        pay = p.get("payment") or {}
        unpaid_amount = pay["amount"] if pay.get("status") in ("Unpaid", "Overdue") else 0
        rows.append({"unpaid_amount": unpaid_amount, "overdue_amount": pay.get("overdue_amount", 0), "id": p["id"], "client_name": p["client_name"], "title": p["title"], "status": p["status"],
                     "value": p["price"], "currency": p["currency"], "last_viewed_at": p.get("last_viewed_at"),
                     "client_comment": p.get("client_comment"), "payment_status": pay.get("status"),
                     "next_due_date": pay.get("next_due_date"),
                     "milestones_paid": pay.get("milestones_paid"), "milestones_count": pay.get("milestones_count"), "client_url": core.with_links(p)["client_url"]})
    def total(pred, field="value"):
        out = {}
        for r in rows:
            if pred(r):
                out[r["currency"]] = out.get(r["currency"], 0) + r[field]
        return out
    return {
        "totals_by_currency": {
            "open_pipeline": total(lambda r: r["status"] != core.ACCEPTED),
            "accepted": total(lambda r: r["status"] == core.ACCEPTED),
            "unpaid": total(lambda r: r["unpaid_amount"] > 0, "unpaid_amount"),
            "overdue": total(lambda r: r["overdue_amount"] > 0, "overdue_amount"),
        },
        "proposals": rows,
    }


@mcp.tool(description=(
    "Save a follow-up or payment reminder message you drafted for the client of a proposal. "
    "It is stored on the proposal (replacing any earlier reminder) so the user can edit and copy it in CloseDesk. "
    "Nothing is sent to the client automatically."
))
async def save_reminder(
    proposal_id: Annotated[str, Field(description="Proposal id")],
    text: Annotated[str, Field(description="The full reminder message, ready to paste into email or WhatsApp")],
) -> dict:
    p = await run(core.save_reminder(owner_id(), proposal_id, text))
    return {"proposal_id": p["id"], "reminder": p["reminder"], "editor_url": core.with_links(p)["editor_url"]}


class MilestoneSpec(BaseModel):
    label: str = Field(description="Stage name, e.g. '50% advance' or 'On delivery'")
    amount: float = Field(description="Amount for this stage in the proposal currency", gt=0)
    due_date: str = Field(description="Due date as YYYY-MM-DD")
    id: Optional[str] = Field(None, description="Existing milestone id, only to keep an already paid milestone")


def receipt_url(p: dict, m: dict) -> Optional[str]:
    return f"{core.APP_URL}/p/{p['public_token']}/receipt/{m['id']}" if m["status"] == "Paid" else None


def payment_report(p: dict) -> dict:
    p = core.decorate(p)
    return {"proposal_id": p["id"], "title": p["title"], "client_name": p["client_name"], "status": p["status"],
            "currency": p["currency"], "total": p["price"], "upi_id": p.get("upi_id"), "summary": p.get("payment"),
            "milestones": [{**m, "receipt_url": receipt_url(p, m)} for m in p.get("milestones") or []],
            "client_url": core.with_links(p)["client_url"]}


@mcp.tool(description=(
    "Split an accepted proposal's fee into payment milestones (e.g. 50% advance, 50% on delivery). "
    "Each milestone has a label, amount and due date; amounts must add up exactly to the proposal total. "
    "Only for Accepted proposals in INR, because clients pay by UPI. This replaces the unpaid milestones; "
    "to keep a milestone that is already paid, include it with its id and the same amount. "
    "The client page then shows each stage with a UPI QR code for its amount. Nothing is sent to the client."
))
async def set_payment_milestones(
    proposal_id: Annotated[str, Field(description="Proposal id")],
    upi_id: Annotated[str, Field(description="UPI ID that receives the payments, e.g. name@bank")],
    milestones: Annotated[List[MilestoneSpec], Field(description="Payment stages in order")],
) -> dict:
    try:
        items = [ms.MilestoneIn(id=m.id, label=m.label, amount=m.amount, due_date=m.due_date) for m in milestones]
    except ValidationError as e:
        raise ToolError(f"Invalid milestone: {e.errors()[0]['msg']}")
    return payment_report(await run(ms.set_milestones(owner_id(), proposal_id, upi_id, items, actor="Claude")))


@mcp.tool(description=(
    "Get the payment status of one proposal: overall status (Unpaid, Overdue, Paid), amount paid and outstanding, "
    "next due date, and every milestone with its amount, due date, status, paid date and receipt link."
))
async def get_payment_status(
    proposal_id: Annotated[str, Field(description="Proposal id")],
) -> dict:
    return payment_report(await run(core.get_owned(owner_id(), proposal_id)))


@mcp.tool(description=(
    "Get the activity timeline of a proposal, oldest first: created, sent, viewed by the client, changes requested "
    "(with the comment), revised, accepted (with the signer's name), payment requested and paid."
))
async def get_timeline(
    proposal_id: Annotated[str, Field(description="Proposal id")],
) -> dict:
    events = await run(core.list_events(owner_id(), proposal_id))
    return {"proposal_id": proposal_id, "events": [{k: e[k] for k in ("type", "actor", "detail", "at")} for e in events]}


class MCPEndpoint:
    async def __call__(self, scope, receive, send):
        key = scope["path_params"]["user_key"]
        user = await core.db.users.find_one({"mcp_key": key}, {"_id": 0, "id": 1})
        if not user:
            await JSONResponse({"error": "Unknown MCP URL"}, status_code=404)(scope, receive, send)
            return
        token = current_owner.set(user["id"])
        try:
            await mcp.session_manager.handle_request(scope, receive, send)
        finally:
            current_owner.reset(token)
