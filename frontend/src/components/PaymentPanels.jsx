import { useState } from "react";
import { Copy, Check, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, formatMoney, formatDate, copyText } from "../lib/api";
import { StatusBadge } from "./StatusBadge";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";

const Panel = ({ title, right, children, testId }) => (
  <section data-testid={testId} className="rounded-md border border-[#E4E1D8] bg-white p-5">
    <div className="mb-4 flex items-center justify-between gap-2"><div className="eyebrow">{title}</div>{right}</div>
    {children}
  </section>
);

const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

const PaymentForm = ({ p, onSaved, onCancel }) => {
  const pay = p.payment;
  const [f, setF] = useState({ amount: pay?.amount ?? p.price, due_date: pay?.due_date ?? inDays(7), upi_id: pay?.upi_id ?? "" });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try { const { data } = await api.post(`/proposals/${p.id}/payment`, { ...f, amount: Number(f.amount) }); onSaved(data); toast.success("Payment request is now on the client page"); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label className="text-xs text-[#5B6478]">Amount ({p.currency})</Label>
          <Input data-testid="payment-amount" type="number" min="1" value={f.amount} onChange={set("amount")} className="num" /></div>
        <div className="space-y-1.5"><Label className="text-xs text-[#5B6478]">Due date</Label>
          <Input data-testid="payment-due-date" type="date" value={f.due_date} onChange={set("due_date")} /></div>
      </div>
      <div className="space-y-1.5"><Label className="text-xs text-[#5B6478]">UPI ID</Label>
        <Input data-testid="payment-upi" value={f.upi_id} onChange={set("upi_id")} placeholder="yourname@bank" /></div>
      <div className="flex gap-2">
        <button data-testid="payment-submit" onClick={submit} disabled={busy || !f.upi_id || !f.due_date}
          className="rounded bg-[#0F5C55] px-4 py-2 text-sm font-medium text-white hover:bg-[#0c4a45] disabled:opacity-50">{pay ? "Update request" : "Request payment"}</button>
        {onCancel && <button data-testid="payment-cancel" onClick={onCancel} className="rounded border border-[#E4E1D8] px-4 py-2 text-sm">Cancel</button>}
      </div>
    </div>
  );
};

const Row = ({ k, v, testId }) => (
  <div className="flex justify-between gap-3 py-1.5 text-sm"><span className="text-[#5B6478]">{k}</span><span data-testid={testId} className="num text-right font-medium">{v}</span></div>
);

export const PaymentPanel = ({ p, onChange }) => {
  const [editing, setEditing] = useState(false);
  const pay = p.payment;
  const mark = async (paid) => {
    try { const { data } = await api.post(`/proposals/${p.id}/payment/status`, { paid }); onChange(data); toast.success(paid ? "Marked as paid" : "Marked as unpaid"); }
    catch (e) { toast.error(errMsg(e)); }
  };
  if (!pay && p.currency !== "INR") return (
    <Panel title="Request payment" testId="payment-panel">
      <p data-testid="payment-inr-only" className="text-sm text-[#5B6478]">UPI payment requests are only available for INR proposals. This proposal is in {p.currency}.</p>
    </Panel>
  );
  if (!pay || editing) return (
    <Panel title="Request payment" testId="payment-panel">
      <PaymentForm p={p} onCancel={pay ? () => setEditing(false) : null} onSaved={(d) => { onChange(d); setEditing(false); }} />
    </Panel>
  );
  return (
    <Panel title="Payment" testId="payment-panel" right={<StatusBadge status={pay.status} testId="payment-status" />}>
      <Row k="Amount" v={formatMoney(pay.amount, pay.currency)} testId="payment-view-amount" />
      <Row k="Due" v={formatDate(pay.due_date)} testId="payment-view-due" />
      <Row k="UPI ID" v={pay.upi_id} testId="payment-view-upi" />
      {pay.paid_at && <Row k="Paid on" v={formatDate(pay.paid_at)} testId="payment-view-paid-at" />}
      <div className="mt-4 flex flex-wrap gap-2">
        {pay.status === "Paid" ? (
          <button data-testid="payment-mark-unpaid" onClick={() => mark(false)} className="flex items-center gap-1.5 rounded border border-[#E4E1D8] px-3 py-2 text-sm"><RotateCcw size={14} /> Mark unpaid</button>
        ) : (
          <>
            <button data-testid="payment-mark-paid" onClick={() => mark(true)} className="flex items-center gap-1.5 rounded bg-[#2F6B45] px-4 py-2 text-sm font-medium text-white hover:bg-[#275a3a]"><Check size={15} /> Mark as paid</button>
            <button data-testid="payment-edit" onClick={() => setEditing(true)} className="rounded border border-[#E4E1D8] px-3 py-2 text-sm">Edit request</button>
          </>
        )}
      </div>
    </Panel>
  );
};

export const ReminderPanel = ({ p, onChange }) => {
  const [text, setText] = useState(p.reminder?.text || "");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { const { data } = await api.put(`/proposals/${p.id}/reminder`, { text }); onChange(data); toast.success("Reminder saved"); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const copy = async () => { await copyText(text); toast.success("Reminder copied"); };
  return (
    <Panel title="Reminder" testId="reminder-panel" right={p.reminder && <span className="text-xs text-[#5B6478]">Saved {formatDate(p.reminder.updated_at)}</span>}>
      <Textarea data-testid="reminder-text" rows={4} value={text} onChange={(e) => setText(e.target.value)}
        placeholder="Ask Claude to draft a follow-up with save_reminder, or write one here." />
      <div className="mt-3 flex gap-2">
        <button data-testid="reminder-save" onClick={save} disabled={busy || text === (p.reminder?.text || "")}
          className="rounded border border-[#E4E1D8] px-3 py-2 text-sm disabled:opacity-50">Save</button>
        <button data-testid="reminder-copy" onClick={copy} disabled={!text.trim()}
          className="flex items-center gap-1.5 rounded bg-[#0F5C55] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"><Copy size={14} /> Copy</button>
      </div>
    </Panel>
  );
};
