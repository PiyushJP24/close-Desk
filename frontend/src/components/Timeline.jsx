import { useEffect, useState } from "react";
import { FilePlus2, Send, Eye, MessageSquare, PenLine, CheckCircle2, Wallet, BadgeCheck, RotateCcw } from "lucide-react";
import { api, timeAgo, formatDate } from "../lib/api";

const TYPES = {
  created: { label: "Created", icon: FilePlus2, color: "#6B7280" },
  sent: { label: "Sent", icon: Send, color: "#4A6FA5" },
  viewed: { label: "Viewed by client", icon: Eye, color: "#B7791F" },
  changes_requested: { label: "Changes requested", icon: MessageSquare, color: "#A23B2A" },
  revised: { label: "Revised", icon: PenLine, color: "#4A6FA5" },
  accepted: { label: "Accepted", icon: CheckCircle2, color: "#2F6B45" },
  payment_requested: { label: "Payment requested", icon: Wallet, color: "#047857" },
  paid: { label: "Paid", icon: BadgeCheck, color: "#2F6B45" },
  payment_unmarked: { label: "Marked unpaid", icon: RotateCcw, color: "#6B7280" },
};

const Event = ({ e, last }) => {
  const t = TYPES[e.type] || TYPES.created;
  const Icon = t.icon;
  return (
    <li data-testid={`timeline-event-${e.type}`} className="relative flex gap-3 pb-4">
      {!last && <span className="absolute left-[13px] top-7 h-[calc(100%-22px)] w-px bg-[#E3E6EB]" />}
      <span className="z-[1] flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E3E6EB] bg-white shadow-sm" style={{ color: t.color }}><Icon size={14} /></span>
      <div className="min-w-0 pt-0.5">
        <div className="text-sm"><span className="font-medium">{t.label}</span> <span className="text-xs text-[#5B6478]">· {e.actor}</span></div>
        {e.detail && <p className="mt-0.5 line-clamp-3 whitespace-pre-line text-xs text-[#5B6478]">{e.detail}</p>}
        <div className="num mt-0.5 text-[11px] text-[#8A93A6]" title={formatDate(e.at)}>{timeAgo(e.at)}</div>
      </div>
    </li>
  );
};

export const Timeline = ({ proposalId, refreshKey }) => {
  const [items, setItems] = useState(null);
  useEffect(() => {
    api.get(`/proposals/${proposalId}/timeline`).then(({ data }) => setItems(data)).catch(() => setItems([]));
  }, [proposalId, refreshKey]);
  return (
    <section data-testid="activity-timeline" className="rounded-lg border border-[#E3E6EB] bg-white shadow-sm p-5 shadow-sm">
      <div className="eyebrow mb-4">Activity</div>
      {!items ? <div className="text-sm text-[#5B6478]">Loading</div> : !items.length ? (
        <div data-testid="timeline-empty" className="text-sm text-[#5B6478]">No activity yet.</div>
      ) : (
        <ol>{[...items].reverse().map((e, i, arr) => <Event key={e.id} e={e} last={i === arr.length - 1} />)}</ol>
      )}
    </section>
  );
};
