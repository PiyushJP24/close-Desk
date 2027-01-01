import { useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, formatDate, copyText } from "../lib/api";
import { Textarea } from "./ui/textarea";

const Panel = ({ title, right, children, testId }) => (
  <section data-testid={testId} className="rounded-lg border border-[#E3E6EB] bg-white shadow-sm p-5">
    <div className="mb-4 flex items-center justify-between gap-2"><div className="eyebrow">{title}</div>{right}</div>
    {children}
  </section>
);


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
        placeholder="Ask Claude to draft a follow-up, or write one here." />
      <div className="mt-3 flex gap-2">
        <button data-testid="reminder-save" onClick={save} disabled={busy || text === (p.reminder?.text || "")}
          className="rounded-lg border border-[#E3E6EB] px-3 py-2 text-sm disabled:opacity-50">Save</button>
        <button data-testid="reminder-copy" onClick={copy} disabled={!text.trim()}
          className="flex items-center gap-1.5 rounded-lg bg-[#047857] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"><Copy size={14} /> Copy</button>
      </div>
    </Panel>
  );
};
