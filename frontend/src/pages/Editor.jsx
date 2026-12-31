import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Copy, Send, Lock, ExternalLink, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, copyText, formatDate, timeAgo } from "../lib/api";
import { AppLayout } from "../components/AppLayout";
import { StatusBadge } from "../components/StatusBadge";
import { EditorForm } from "../components/EditorForm";
import { ProposalDocument } from "../components/ProposalDocument";
import { Skeleton } from "../components/ui/skeleton";
import { PaymentPanel, ReminderPanel } from "../components/PaymentPanels";
import { VersionHistory } from "../components/VersionHistory";

const toForm = (p) => ({ title: p.title, client_name: p.client_name, scope: p.scope?.length ? p.scope : [""],
  timeline: p.timeline, price: p.price, currency: p.currency, notes: p.notes });
const payload = (f) => ({ ...f, price: Number(f.price) || 0, scope: f.scope.filter((s) => s.trim()) });

const Notice = ({ tone, icon: Icon, testId, children }) => (
  <div data-testid={testId} className="flex gap-3 rounded-md border p-4 text-sm"
    style={{ borderColor: tone + "40", background: tone + "0D", color: tone }}>
    <Icon size={16} className="mt-0.5 shrink-0" /> <div className="text-[#14213D]">{children}</div>
  </div>
);

const Btn = ({ primary, ...props }) => (
  <button {...props} className={`flex items-center gap-2 rounded px-3.5 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${primary ? "bg-[#0F5C55] text-white hover:bg-[#0c4a45]" : "border border-[#E4E1D8] bg-white text-[#14213D] hover:bg-[#F7F6F2]"}`} />
);

export default function Editor() {
  const { id } = useParams();
  const [p, setP] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/proposals/${id}`);
      setP(data); setForm(toForm(data));
    } catch (e) { setError(errMsg(e)); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const dirty = p && form && JSON.stringify(payload(form)) !== JSON.stringify(payload(toForm(p)));
  const locked = p?.status === "Accepted";

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api.put(`/proposals/${id}`, payload(form));
      setP(data); setForm(toForm(data)); toast.success("Changes saved");
      return data;
    } catch (e) { toast.error(errMsg(e)); return null; } finally { setSaving(false); }
  };

  const publish = async () => {
    if (dirty && !(await save())) return;
    try {
      const { data } = await api.post(`/proposals/${id}/publish`);
      setP(data); await copyText(data.client_url);
      toast.success("Published. Client link copied.");
    } catch (e) { toast.error(errMsg(e)); }
  };

  const copyLink = async () => { await copyText(p.client_url); toast.success("Client link copied"); };

  if (error) return <AppLayout><div data-testid="editor-error" className="p-10 text-sm text-[#A23B2A]">{error}</div></AppLayout>;

  return (
    <AppLayout>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E1D8] bg-white px-5 py-3 sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/" data-testid="editor-back" className="rounded p-1 text-[#5B6478] hover:bg-[#F1F0EC]"><ArrowLeft size={18} /></Link>
          <div className="min-w-0">
            <div className="truncate font-medium" data-testid="editor-heading">{p ? p.title : "Loading"}</div>
            {p && <div className="text-xs text-[#5B6478]">Updated {timeAgo(p.updated_at)}</div>}
          </div>
          {p && <StatusBadge status={p.status} testId="editor-status" />}
        </div>
        {p && (
          <div className="flex flex-wrap gap-2">
            {!locked && <Btn data-testid="editor-save" onClick={save} disabled={!dirty || saving}>{saving ? "Saving" : "Save"}</Btn>}
            {p.status === "Draft" ? (
              <Btn primary data-testid="editor-publish" onClick={publish} disabled={saving}><Send size={15} /> Publish</Btn>
            ) : (
              <>
                <Btn data-testid="editor-open-link" onClick={() => window.open(p.client_url, "_blank")}><ExternalLink size={15} /></Btn>
                <Btn primary data-testid="editor-copy-link" onClick={copyLink}><Copy size={15} /> Copy link</Btn>
              </>
            )}
          </div>
        )}
      </div>

      {!p ? (
        <div className="grid gap-8 p-8 lg:grid-cols-2"><Skeleton className="h-96" /><Skeleton className="h-96" /></div>
      ) : (
        <div className="grid gap-8 px-5 py-6 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="space-y-4">
            {locked && <Notice tone="#2F6B45" icon={Lock} testId="editor-locked-notice">
              Accepted by <b>{p.accepted_name}</b> on {formatDate(p.accepted_at)}. The content is locked.</Notice>}
            {locked && <PaymentPanel p={p} onChange={setP} />}
            {p.status === "Changes Requested" && <Notice tone="#A23B2A" icon={MessageSquare} testId="editor-client-comment">
              <div className="font-medium">Client requested changes</div><p className="mt-1 whitespace-pre-line">{p.client_comment}</p>
              <p className="mt-2 text-xs text-[#5B6478]">Saving an edit sends it back to the client as Sent.</p></Notice>}
            {p.status === "Draft" && <p className="text-xs text-[#5B6478]">Drafts are private. Publish to get a client link.</p>}
            <div className="rounded-md border border-[#E4E1D8] bg-white p-5">
              <EditorForm form={form} setForm={setForm} disabled={locked} />
            </div>
            {p.status !== "Draft" && <ReminderPanel key={p.reminder?.updated_at || "none"} p={p} onChange={setP} />}
            {p.status !== "Draft" && <VersionHistory proposalId={p.id} refreshKey={p.updated_at} />}
          </div>
          <div className="lg:sticky lg:top-6 lg:self-start">
            <div className="eyebrow mb-2">Client preview</div>
            <div data-testid="editor-preview" className="max-h-[calc(100vh-160px)] overflow-auto rounded-md border border-[#E4E1D8]">
              <ProposalDocument p={{ ...p, ...payload(form) }} />
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
