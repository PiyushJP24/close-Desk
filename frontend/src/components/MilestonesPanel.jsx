import { useState } from "react";
import { Check, RotateCcw, Plus, X, FileText, Pencil } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, formatMoney, formatDate } from "../lib/api";
import { StatusBadge } from "./StatusBadge";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

const PRESETS = [
  { name: "Single payment", split: [["Full payment", 100]] },
  { name: "50 / 50", split: [["50% advance", 50], ["50% on delivery", 50]] },
  { name: "30 / 40 / 30", split: [["30% advance", 30], ["40% at midpoint", 40], ["30% on delivery", 30]] },
];
const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const round2 = (n) => Math.round(n * 100) / 100;

const Panel = ({ title, right, children }) => (
  <section data-testid="payment-panel" className="rounded-lg border border-[#E3E6EB] bg-white shadow-sm p-5 shadow-sm">
    <div className="mb-4 flex items-center justify-between gap-2"><div className="eyebrow">{title}</div>{right}</div>
    {children}
  </section>
);

const splitRows = (price, split) => {
  let left = price;
  return split.map(([label, pct], i) => {
    const amount = i === split.length - 1 ? round2(left) : Math.round((price * pct) / 100);
    left -= amount;
    return { label, amount, due_date: inDays(i === 0 ? 7 : 30 * i) };
  });
};

const MilestoneForm = ({ p, onSaved, onCancel }) => {
  const [upi, setUpi] = useState(p.upi_id || "");
  const [rows, setRows] = useState(p.milestones?.length
    ? p.milestones.map((m) => ({ ...m, paid: m.status === "Paid" }))
    : splitRows(p.price, PRESETS[1].split));
  const [busy, setBusy] = useState(false);
  const hasPaid = rows.some((r) => r.paid);
  const total = round2(rows.reduce((s, r) => s + (Number(r.amount) || 0), 0));
  const diff = round2(p.price - total);
  const set = (i, k, v) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  const submit = async () => {
    setBusy(true);
    try {
      const body = { upi_id: upi, milestones: rows.map((r) => ({ id: r.id, label: r.label, amount: Number(r.amount), due_date: r.due_date })) };
      const { data } = await api.put(`/proposals/${p.id}/milestones`, body);
      onSaved(data); toast.success("Payment schedule is now on the client page");
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      {!hasPaid && (
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((pr) => (
            <button key={pr.name} data-testid={`preset-${pr.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`} onClick={() => setRows(splitRows(p.price, pr.split))}
              className="rounded-lg border border-[#E3E6EB] px-3 py-1.5 text-xs font-medium hover:border-[#047857] hover:text-[#047857]">{pr.name}</button>
          ))}
        </div>
      )}
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={r.id || i} data-testid={`milestone-row-${i}`} className="grid grid-cols-12 gap-2">
            <Input data-testid={`milestone-label-${i}`} className="col-span-12 sm:col-span-5" value={r.label} disabled={r.paid} onChange={(e) => set(i, "label", e.target.value)} placeholder="Stage" />
            <Input data-testid={`milestone-amount-${i}`} className="num col-span-5 sm:col-span-3" type="number" min="1" value={r.amount} disabled={r.paid} onChange={(e) => set(i, "amount", e.target.value)} />
            <Input data-testid={`milestone-due-${i}`} className="col-span-5 sm:col-span-3" type="date" value={r.due_date} disabled={r.paid} onChange={(e) => set(i, "due_date", e.target.value)} />
            <div className="col-span-2 flex items-center justify-center sm:col-span-1">
              {r.paid ? <Check size={15} className="text-[#2F6B45]" /> : rows.length > 1 && (
                <button data-testid={`milestone-remove-${i}`} onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label="Remove" className="rounded-lg p-1.5 text-[#5B6478] hover:bg-[#F1F3F5]"><X size={15} /></button>
              )}
            </div>
          </div>
        ))}
        {rows.length < 12 && (
          <button data-testid="milestone-add" onClick={() => setRows([...rows, { label: "", amount: diff > 0 ? diff : "", due_date: inDays(30) }])}
            className="flex items-center gap-1.5 text-sm font-medium text-[#047857] hover:underline"><Plus size={14} /> Add milestone</button>
        )}
      </div>
      <div data-testid="milestone-total" className={`num flex justify-between rounded-lg px-3 py-2 text-sm ${diff === 0 ? "bg-[#ECFDF5] text-[#065F46]" : "bg-[#F8EAE7] text-[#A23B2A]"}`}>
        <span>Allocated {formatMoney(total, p.currency)} of {formatMoney(p.price, p.currency)}</span>
        <span>{diff === 0 ? "Matches total" : diff > 0 ? `${formatMoney(diff, p.currency)} left` : `${formatMoney(-diff, p.currency)} over`}</span>
      </div>
      <div className="space-y-1.5"><Label className="text-xs text-[#5B6478]">UPI ID</Label>
        <Input data-testid="payment-upi" value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="yourname@bank" /></div>
      <div className="flex gap-2">
        <button data-testid="payment-submit" onClick={submit} disabled={busy || diff !== 0 || !upi.trim() || rows.some((r) => !r.label.trim() || !r.due_date)}
          className="rounded-lg bg-[#047857] px-4 py-2 text-sm font-medium text-white hover:bg-[#065F46] disabled:opacity-50">{p.milestones?.length ? "Save schedule" : "Request payment"}</button>
        {onCancel && <button data-testid="payment-cancel" onClick={onCancel} className="rounded-lg border border-[#E3E6EB] px-4 py-2 text-sm">Cancel</button>}
      </div>
    </div>
  );
};

const MilestoneRow = ({ m, p, onMark }) => (
  <li data-testid={`milestone-${m.id}`} className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E6EB] py-3 first:border-t-0">
    <div className="min-w-0">
      <div className="text-sm font-medium">{m.label}</div>
      <div className="num text-xs text-[#5B6478]">{m.status === "Paid" ? `Paid ${formatDate(m.paid_at)} · ${m.receipt_no}` : `Due ${formatDate(m.due_date)}`}</div>
    </div>
    <div className="flex items-center gap-2">
      <span className="num text-sm font-medium">{formatMoney(m.amount, p.currency)}</span>
      <StatusBadge status={m.status} testId={`milestone-status-${m.id}`} />
      {m.status === "Paid" ? (
        <>
          <a data-testid={`milestone-receipt-${m.id}`} href={`${p.client_url}/receipt/${m.id}`} target="_blank" rel="noreferrer" aria-label="Receipt" className="rounded-lg border border-[#E3E6EB] p-1.5 hover:bg-[#F5F6F8]"><FileText size={14} /></a>
          <button data-testid={`milestone-unpaid-${m.id}`} onClick={() => onMark(m, false)} aria-label="Mark unpaid" className="rounded-lg border border-[#E3E6EB] p-1.5 hover:bg-[#F5F6F8]"><RotateCcw size={14} /></button>
        </>
      ) : (
        <button data-testid={`milestone-paid-${m.id}`} onClick={() => onMark(m, true)} className="flex items-center gap-1 rounded-lg bg-[#2F6B45] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#275a3a]"><Check size={13} /> Mark paid</button>
      )}
    </div>
  </li>
);

export const MilestonesPanel = ({ p, onChange }) => {
  const [editing, setEditing] = useState(false);
  const pay = p.payment;
  const mark = async (m, paid) => {
    try { const { data } = await api.post(`/proposals/${p.id}/milestones/${m.id}/status`, { paid }); onChange(data); toast.success(paid ? `${m.label} marked as paid` : `${m.label} marked as unpaid`); }
    catch (e) { toast.error(errMsg(e)); }
  };
  if (!p.milestones?.length && p.currency !== "INR") return (
    <Panel title="Request payment">
      <p data-testid="payment-inr-only" className="text-sm text-[#5B6478]">UPI payment requests are only available for INR proposals. This proposal is in {p.currency}.</p>
    </Panel>
  );
  if (!p.milestones?.length || editing) return (
    <Panel title={editing ? "Edit payment schedule" : "Request payment"}>
      <MilestoneForm p={p} onCancel={editing ? () => setEditing(false) : null} onSaved={(d) => { onChange(d); setEditing(false); }} />
    </Panel>
  );
  const pct = pay.total ? Math.round((pay.paid_amount / pay.total) * 100) : 0;
  return (
    <Panel title="Payments" right={<StatusBadge status={pay.status} testId="payment-status" />}>
      <div className="num flex items-baseline justify-between text-sm">
        <span data-testid="payment-progress-text"><b>{formatMoney(pay.paid_amount, p.currency)}</b> <span className="text-[#5B6478]">of {formatMoney(pay.total, p.currency)} paid</span>{pay.balance > 0 && pay.amount < pay.balance && <span className="ml-2 text-xs text-[#A23B2A]">{formatMoney(pay.balance - pay.amount, p.currency)} not yet scheduled</span>}</span>
        <span className="text-xs text-[#5B6478]">UPI {p.upi_id}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#F1F3F5]"><div className="h-full bg-[#047857] transition-[width] duration-500" style={{ width: `${pct}%` }} /></div>
      <ul className="mt-3">{p.milestones.map((m) => <MilestoneRow key={m.id} m={m} p={p} onMark={mark} />)}</ul>
      {(pay.status !== "Paid" || pay.balance > 0) && (
        <button data-testid="payment-edit" onClick={() => setEditing(true)} className="mt-2 flex items-center gap-1.5 rounded-lg border border-[#E3E6EB] px-3 py-2 text-sm hover:bg-[#F5F6F8]"><Pencil size={13} /> Edit schedule</button>
      )}
    </Panel>
  );
};
