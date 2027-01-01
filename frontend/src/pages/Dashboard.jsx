import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, FileText } from "lucide-react";
import { api, sumByCurrency, formatMoney, timeAgo, STATUSES, plural } from "../lib/api";
import { AppLayout, useNewProposal } from "../components/AppLayout";
import { StatusBadge } from "../components/StatusBadge";
import { Skeleton } from "../components/ui/skeleton";

const STALE_MS = 3 * 86400 * 1000;
const isOpen = (p) => ["Sent", "Viewed", "Changes Requested"].includes(p.status);
const needsFollowUp = (p) =>
  p.status === "Changes Requested" || p.payment?.status === "Overdue" ||
  (["Sent", "Viewed"].includes(p.status) && Date.now() - new Date(p.last_activity_at).getTime() > STALE_MS);
const isUnpaid = (p) => p.status === "Accepted" && ["Unpaid", "Overdue"].includes(p.payment?.status);

const SummaryCard = ({ label, value, sub, testId, accent }) => (
  <div data-testid={testId} className="rise rounded-lg border border-[#E3E6EB] bg-white shadow-sm p-5">
    <div className="eyebrow">{label}</div>
    <div className="num mt-3 space-y-0.5 text-2xl font-semibold" style={{ color: accent || "#0F1B33" }}>
      {[].concat(value).map((v, i) => <div key={i} data-testid={`${testId}-value-${i}`} className="truncate">{v}</div>)}
    </div>
    <div className="mt-1 text-xs text-[#5B6478]">{sub}</div>
  </div>
);

const Summary = ({ items }) => {
  const open = items.filter(isOpen), acc = items.filter((p) => p.status === "Accepted");
  const unpaid = items.filter(isUnpaid), follow = items.filter(needsFollowUp);
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <SummaryCard testId="summary-pipeline" label="Pipeline" value={sumByCurrency(open)} sub={plural(open.length, "open proposal")} />
      <SummaryCard testId="summary-accepted" label="Accepted" value={sumByCurrency(acc)} sub={`${plural(acc.length, "proposal")} signed off`} accent="#2F6B45" />
      <SummaryCard testId="summary-unpaid" label="Unpaid" value={sumByCurrency(unpaid.map((p) => ({ currency: p.payment.currency, price: p.payment.amount })))} sub={`${plural(unpaid.length, "proposal")} awaiting payment`} />
      <SummaryCard testId="summary-followup" label="Needs follow-up" value={follow.length} sub="changes, stale or overdue" accent={follow.length ? "#A23B2A" : undefined} />
    </div>
  );
};

const TABS = ["All", ...STATUSES, "Unpaid"];

const Row = ({ p, onOpen }) => (
  <tr data-testid={`proposal-row-${p.id}`} onClick={onOpen}
    className="cursor-pointer border-t border-[#E3E6EB] transition-colors hover:bg-[#F9FAFB]">
    <td className="px-4 py-3.5">
      <div className="font-medium">{p.client_name || <span className="text-[#5B6478]">No client</span>}</div>
      <div className="truncate text-xs text-[#5B6478] sm:hidden">{p.title}</div>
    </td>
    <td className="hidden max-w-xs truncate px-4 py-3.5 text-[#2B3550] sm:table-cell">{p.title}</td>
    <td className="num px-4 py-3.5 text-right font-medium">{formatMoney(p.price, p.currency)}</td>
    <td className="px-4 py-3.5">
      <div className="flex flex-wrap gap-1">
        <StatusBadge status={p.status} testId={`row-status-${p.id}`} />
        {p.payment && <StatusBadge status={p.payment.status} testId={`row-payment-${p.id}`} />}
      </div>
    </td>
    <td className="num hidden px-4 py-3.5 text-right text-xs text-[#5B6478] md:table-cell">{timeAgo(p.last_activity_at)}</td>
  </tr>
);

const LoadingRows = () => [0, 1, 2, 3].map((i) => (
  <tr key={i} className="border-t border-[#E3E6EB]"><td colSpan={5} className="px-4 py-4"><Skeleton className="h-5 w-full" /></td></tr>
));

const Empty = ({ filtered, onNew }) => (
  <div data-testid="dashboard-empty" className="flex flex-col items-start gap-3 px-6 py-14 sm:items-center sm:text-center">
    <FileText size={28} strokeWidth={1.25} className="text-[#5B6478]" />
    <div className="font-medium">{filtered ? "Nothing in this view" : "No proposals yet"}</div>
    <p className="max-w-sm text-sm text-[#5B6478]">
      {filtered ? "Try another filter." : "Write one here, or ask Claude to draft it and save it through your CloseDesk connector."}
    </p>
    {!filtered && (
      <button data-testid="empty-new-proposal" onClick={onNew}
        className="mt-1 rounded-lg bg-[#047857] px-4 py-2 text-sm font-medium text-white hover:bg-[#065F46]">New proposal</button>
    )}
  </div>
);

export default function Dashboard() {
  const [items, setItems] = useState(null);
  const [tab, setTab] = useState("All");
  const navigate = useNavigate();
  const { create, busy } = useNewProposal();

  useEffect(() => {
    let alive = true;
    const load = () => api.get("/proposals").then(({ data }) => alive && setItems(data)).catch(() => alive && setItems((x) => x || []));
    load();
    const t = setInterval(load, 5000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const rows = useMemo(() => (items || []).filter((p) =>
    tab === "All" ? true : tab === "Unpaid" ? isUnpaid(p) : p.status === tab), [items, tab]);
  const count = (t) => (items || []).filter((p) => (t === "All" ? true : t === "Unpaid" ? isUnpaid(p) : p.status === t)).length;

  return (
    <AppLayout>
      <div className="border-b border-[#E3E6EB] bg-white px-5 pb-6 pt-8 sm:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="eyebrow">Overview</div>
            <h1 className="mt-1 text-2xl font-semibold text-[#0F1B33] sm:text-3xl">Proposals</h1>
          </div>
          <button data-testid="dashboard-new-proposal" onClick={create} disabled={busy}
            className="flex items-center gap-2 rounded-lg bg-[#047857] px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#065F46] disabled:opacity-60">
            <Plus size={16} /> New proposal
          </button>
        </div>
      </div>
      <div className="mt-6 space-y-6 px-5 pb-16 sm:px-10">
        {items ? <Summary items={items} /> : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[108px] rounded-lg border border-[#E3E6EB] bg-white" />)}</div>
        )}
        <div className="rounded-lg border border-[#E3E6EB] bg-white shadow-sm">
          <div className="flex gap-1 overflow-x-auto border-b border-[#E3E6EB] px-3 pt-2">
            {TABS.map((t) => (
              <button key={t} data-testid={`filter-tab-${t.toLowerCase().replace(/ /g, "-")}`} onClick={() => setTab(t)}
                className={`whitespace-nowrap border-b-2 px-3 pb-2.5 pt-1.5 text-sm transition-colors ${tab === t ? "border-[#047857] font-medium text-[#0F1B33]" : "border-transparent text-[#5B6478] hover:text-[#0F1B33]"}`}>
                {t} <span className="num ml-1 text-xs text-[#5B6478]">{items ? count(t) : ""}</span>
              </button>
            ))}
          </div>
          {items && rows.length === 0 ? <Empty filtered={tab !== "All"} onNew={create} /> : (
            <div className="overflow-x-auto">
              <table data-testid="proposals-table" className="w-full text-sm">
                <thead>
                  <tr className="text-left">
                    <th className="eyebrow px-4 py-3">Client</th>
                    <th className="eyebrow hidden px-4 py-3 sm:table-cell">Title</th>
                    <th className="eyebrow px-4 py-3 text-right">Value</th>
                    <th className="eyebrow px-4 py-3">Status</th>
                    <th className="eyebrow hidden px-4 py-3 text-right md:table-cell">Last activity</th>
                  </tr>
                </thead>
                <tbody>
                  {items ? rows.map((p) => <Row key={p.id} p={p} onOpen={() => navigate(`/proposals/${p.id}`)} />) : <LoadingRows />}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
