import { useEffect, useState } from "react";
import { History, ChevronDown } from "lucide-react";
import { api, formatMoney, timeAgo, formatDate } from "../lib/api";

const LABELS = { title: "Title", client_name: "Client", scope: "Scope", timeline: "Timeline", price: "Price", currency: "Currency", notes: "Notes" };

const OLD = "bg-[#F8EAE7] text-[#7d2d20] line-through decoration-[#A23B2A]/40";
const NEW = "bg-[#E8F1EB] text-[#22502f]";

const Val = ({ v, k, cls }) => (
  <div className={`whitespace-pre-line rounded-lg px-2 py-1 text-sm ${cls}`}>
    {k === "price" ? <span className="num">{formatMoney(v)}</span> : (v === "" || v == null ? <i className="opacity-60">empty</i> : String(v))}
  </div>
);

const ScopeDiff = ({ before = [], after = [] }) => (
  <div className="space-y-1">
    {before.filter((s) => !after.includes(s)).map((s) => <div key={`o-${s}`} className={`rounded-lg px-2 py-1 text-sm ${OLD}`}>{s}</div>)}
    {after.filter((s) => !before.includes(s)).map((s) => <div key={`n-${s}`} className={`rounded-lg px-2 py-1 text-sm ${NEW}`}>{s}</div>)}
    {before.filter((s) => !after.includes(s)).length + after.filter((s) => !before.includes(s)).length === 0 &&
      <div className="text-xs text-[#5B6478]">Items reordered</div>}
  </div>
);

const Change = ({ k, before, after }) => (
  <div className="space-y-1.5">
    <div className="text-xs font-medium text-[#5B6478]">{LABELS[k] || k}</div>
    {k === "scope" ? <ScopeDiff before={before} after={after} /> : (
      <div className="grid gap-1.5 sm:grid-cols-2">
        <Val v={before} k={k} cls={OLD} />
        <Val v={after} k={k} cls={NEW} />
      </div>
    )}
  </div>
);

const Version = ({ v, open, onToggle }) => (
  <li data-testid={`version-${v.version}`} className="border-t border-[#E3E6EB] first:border-t-0">
    <button data-testid={`version-toggle-${v.version}`} onClick={onToggle} className="flex w-full items-center justify-between gap-3 py-3 text-left">
      <div className="min-w-0">
        <div className="text-sm font-medium">Version {v.version} <span className="font-normal text-[#5B6478]">· {v.changed.map((c) => LABELS[c] || c).join(", ")}</span></div>
        <div className="text-xs text-[#5B6478]" title={formatDate(v.created_at)}>{timeAgo(v.created_at)} by {v.source} · was {v.status_before}</div>
      </div>
      <ChevronDown size={16} className={`shrink-0 text-[#5B6478] transition-transform ${open ? "rotate-180" : ""}`} />
    </button>
    {open && (
      <div className="space-y-4 pb-4">
        {v.changed.map((k) => <Change key={k} k={k} before={v.before[k]} after={v.after[k]} />)}
      </div>
    )}
  </li>
);

export const VersionHistory = ({ proposalId, refreshKey }) => {
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(null);
  useEffect(() => {
    api.get(`/proposals/${proposalId}/versions`).then(({ data }) => setItems(data)).catch(() => setItems([]));
  }, [proposalId, refreshKey]);

  return (
    <section data-testid="version-history" className="rounded-lg border border-[#E3E6EB] bg-white shadow-sm p-5">
      <div className="mb-2 flex items-center justify-between">
        <div className="eyebrow">Version history</div>
        {items?.length > 0 && <span className="num text-xs text-[#5B6478]">{items.length === 1 ? "1 change" : `${items.length} changes`}</span>}
      </div>
      {!items ? <div className="py-3 text-sm text-[#5B6478]">Loading</div> : items.length === 0 ? (
        <div data-testid="version-history-empty" className="flex items-center gap-2 py-3 text-sm text-[#5B6478]">
          <History size={15} /> No changes since publishing. Every edit after publishing is saved here.
        </div>
      ) : (
        <>
          <div className="mb-1 flex gap-3 text-[11px] text-[#5B6478]">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-[#F8EAE7] ring-1 ring-[#A23B2A]/30" /> Old</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-[#E8F1EB] ring-1 ring-[#2F6B45]/30" /> New</span>
          </div>
          <ul>{items.map((v) => <Version key={v.id} v={v} open={open === v.id} onToggle={() => setOpen(open === v.id ? null : v.id)} />)}</ul>
        </>
      )}
    </section>
  );
};
