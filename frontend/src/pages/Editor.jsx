import { useEffect, useState, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Copy, Send, Lock, ExternalLink, MessageSquare, Trash2, AlertCircle, CheckCircle2, CopyPlus, MessageCircle } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "../components/ui/alert-dialog";
import { toast } from "sonner";
import { api, errMsg, copyText, formatDate, timeAgo } from "../lib/api";
import { AppLayout } from "../components/AppLayout";
import { StatusBadge } from "../components/StatusBadge";
import { EditorForm } from "../components/EditorForm";
import { ProposalDocument } from "../components/ProposalDocument";
import { Skeleton } from "../components/ui/skeleton";
import { ReminderPanel } from "../components/PaymentPanels";
import { MilestonesPanel } from "../components/MilestonesPanel";
import { Timeline } from "../components/Timeline";
import { VersionHistory } from "../components/VersionHistory";

const toForm = (p) => ({ title: p.title, client_name: p.client_name, scope: p.scope?.length ? p.scope : [""],
  timeline: p.timeline, price: p.price, currency: p.currency, notes: p.notes });
const payload = (f) => ({ ...f, price: Number(f.price) || 0, scope: f.scope.filter((s) => s.trim()) });
const BLANK = { status: "Draft", title: "", client_name: "", scope: [], timeline: "", price: 0, currency: "INR", notes: "" };
const hasContent = (d) => ["title", "client_name", "timeline", "notes"].some((k) => d[k]?.trim()) || d.scope.length > 0 || d.price > 0;
const missingFields = (d) => [
  !d.title?.trim() && "a title", !d.client_name?.trim() && "a client name",
  !d.scope.length && "at least one deliverable", !(d.price > 0) && "a price above 0",
].filter(Boolean);

const DeleteButton = ({ onConfirm }) => (
  <AlertDialog>
    <AlertDialogTrigger asChild>
      <button data-testid="editor-delete" aria-label="Delete proposal" className="rounded-lg border border-[#E3E6EB] bg-white shadow-sm px-3 py-2 text-[#A23B2A] hover:bg-[#F8EAE7]"><Trash2 size={15} /></button>
    </AlertDialogTrigger>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Delete this proposal?</AlertDialogTitle>
        <AlertDialogDescription>It is removed with its version history, and the client link stops working. This cannot be undone.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel data-testid="delete-cancel">Cancel</AlertDialogCancel>
        <AlertDialogAction data-testid="delete-confirm" onClick={onConfirm} className="bg-[#A23B2A] hover:bg-[#8a3223]">Delete</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

const Notice = ({ tone, icon: Icon, testId, children }) => (
  <div data-testid={testId} className="flex gap-3 rounded-lg border p-4 text-sm"
    style={{ borderColor: tone + "40", background: tone + "0D", color: tone }}>
    <Icon size={16} className="mt-0.5 shrink-0" /> <div className="text-[#0F1B33]">{children}</div>
  </div>
);

const Btn = ({ primary, ...props }) => (
  <button {...props} className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${primary ? "bg-[#047857] text-white hover:bg-[#065F46]" : "border border-[#E3E6EB] bg-white text-[#0F1B33] hover:bg-[#F5F6F8]"}`} />
);

export default function Editor() {
  const { id } = useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const [p, setP] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [missing, setMissing] = useState([]);
  const [published, setPublished] = useState(false);

  const load = useCallback(async () => {
    if (id === "new") { setP(BLANK); setForm(toForm(BLANK)); return; }
    try {
      const { data } = await api.get(`/proposals/${id}`);
      setP(data); setForm(toForm(data));
    } catch (e) { setError(errMsg(e)); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const dirty = p && form && (isNew ? hasContent(payload(form)) : JSON.stringify(payload(form)) !== JSON.stringify(payload(toForm(p))));
  const locked = p?.status === "Accepted";

  useEffect(() => { if (missing.length && form) setMissing(missingFields(payload(form))); }, [form]); // eslint-disable-line react-hooks/exhaustive-deps

  const createNew = async (publishNow) => {
    const { data } = await api.post("/proposals", { ...payload(form), publish: publishNow });
    setP(data); setForm(toForm(data));
    navigate(`/proposals/${data.id}`, { replace: true });
    return data;
  };

  const save = async () => {
    if (isNew && !hasContent(payload(form))) { toast.error("Add some details before saving."); return null; }
    setSaving(true);
    try {
      const data = isNew ? await createNew(false) : (await api.put(`/proposals/${id}`, { ...payload(form), revision: p.updated_at })).data;
      if (!isNew) { setP(data); setForm(toForm(data)); }
      toast.success("Changes saved");
      return data;
    } catch (e) { toast.error(errMsg(e)); return null; } finally { setSaving(false); }
  };

  const publish = async () => {
    const miss = missingFields(payload(form));
    setMissing(miss);
    if (miss.length) return;
    setSaving(true);
    try {
      if (isNew) await createNew(true);
      else {
        if (dirty) await api.put(`/proposals/${id}`, { ...payload(form), revision: p.updated_at });
        const { data } = await api.post(`/proposals/${id}/publish`);
        setP(data); setForm(toForm(data));
      }
      setPublished(true);
      toast.success("Published. Copy the link and send it to your client.");
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };

  const duplicate = async () => {
    try {
      const { data } = await api.post(`/proposals/${id}/duplicate`);
      setPublished(false); setMissing([]);
      navigate(`/proposals/${data.id}`); toast.success("Duplicated as a new draft");
    } catch (e) { toast.error(errMsg(e)); }
  };

  const shareWhatsApp = () => {
    if (dirty) { toast.error("Save your changes first, so the client sees the latest version."); return; }
    const text = `Hi ${p.client_name}, here is the proposal "${p.title}" for your review: ${p.client_url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };

  const remove = async () => {
    try { await api.delete(`/proposals/${id}`); toast.success("Proposal deleted"); navigate("/"); }
    catch (e) { toast.error(errMsg(e)); }
  };

  const copyLink = async () => { await copyText(p.client_url); toast.success("Client link copied"); };

  if (error) return <AppLayout><div data-testid="editor-error" className="p-10 text-sm text-[#A23B2A]">{error}</div></AppLayout>;

  return (
    <AppLayout>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3E6EB] bg-white px-5 py-3 sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/" data-testid="editor-back" className="rounded-lg p-1 text-[#5B6478] hover:bg-[#F1F3F5]"><ArrowLeft size={18} /></Link>
          <div className="min-w-0">
            <div className="truncate font-medium" data-testid="editor-heading">{p ? p.title || "New proposal" : "Loading"}</div>
            {p && !isNew && <div className="text-xs text-[#5B6478]">Updated {timeAgo(p.updated_at)}</div>}
          </div>
          {p && <StatusBadge status={p.status} testId="editor-status" />}
        </div>
        {p && (
          <div className="flex flex-wrap gap-2">
            {!isNew && !locked && <DeleteButton onConfirm={remove} />}
            {!isNew && <Btn data-testid="editor-duplicate" onClick={duplicate} title="Duplicate as new draft"><CopyPlus size={15} /> <span className="hidden sm:inline">Duplicate</span></Btn>}
            {!locked && <Btn data-testid="editor-save" onClick={save} disabled={!dirty || saving}>{saving ? "Saving" : "Save"}</Btn>}
            {p.status === "Draft" ? (
              <Btn primary data-testid="editor-publish" onClick={publish} disabled={saving}><Send size={15} /> Publish</Btn>
            ) : (
              <>
                <Btn data-testid="editor-open-link" onClick={() => window.open(p.client_url, "_blank")} title="Open client page"><ExternalLink size={15} /></Btn>
                <Btn data-testid="editor-whatsapp" onClick={shareWhatsApp}><MessageCircle size={15} /> <span className="hidden sm:inline">WhatsApp</span></Btn>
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
            {locked && <MilestonesPanel key={p.last_activity_at} p={p} onChange={setP} />}
            {p.status === "Changes Requested" && <Notice tone="#A23B2A" icon={MessageSquare} testId="editor-client-comment">
              <div className="font-medium">Client requested changes</div><p className="mt-1 whitespace-pre-line">{p.client_comment}</p>
              <p className="mt-2 text-xs text-[#5B6478]">Saving an edit updates the client's link and sets the status back to Sent.</p></Notice>}
            {published && p.status !== "Draft" && <Notice tone="#047857" icon={CheckCircle2} testId="editor-published-notice">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>Published. Copy the link and send it to your client.</span>
                <div className="flex gap-2">
                  <Btn data-testid="published-whatsapp" onClick={shareWhatsApp}><MessageCircle size={15} /> WhatsApp</Btn>
                  <Btn primary data-testid="published-copy-link" onClick={copyLink}><Copy size={15} /> Copy link</Btn>
                </div>
              </div></Notice>}
            {missing.length > 0 && p.status === "Draft" && <Notice tone="#A23B2A" icon={AlertCircle} testId="editor-missing-notice">
              <div className="font-medium">Before publishing, add:</div>
              <ul className="mt-1 list-disc pl-5">{missing.map((m) => <li key={m}>{m}</li>)}</ul></Notice>}
            {p.status === "Draft" && <p className="text-xs text-[#5B6478]">Drafts are private. Publish to get a client link.</p>}
            <div className="rounded-lg border border-[#E3E6EB] bg-white shadow-sm p-5">
              <EditorForm form={form} setForm={setForm} disabled={locked} />
            </div>
            {p.status !== "Draft" && <ReminderPanel key={p.reminder?.updated_at || "none"} p={p} onChange={setP} />}
            {!isNew && <Timeline proposalId={p.id} refreshKey={p.last_activity_at} />}
            {p.status !== "Draft" && <VersionHistory proposalId={p.id} refreshKey={p.updated_at} />}
          </div>
          <div className="lg:sticky lg:top-6 lg:self-start">
            <div className="eyebrow mb-2">Client preview</div>
            <div data-testid="editor-preview" className="max-h-[calc(100vh-160px)] overflow-auto rounded-lg border border-[#E3E6EB]">
              <ProposalDocument p={{ ...p, ...payload(form) }} />
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
