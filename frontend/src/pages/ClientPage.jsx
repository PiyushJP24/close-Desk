import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Check, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, formatDate } from "../lib/api";
import { ProposalDocument } from "../components/ProposalDocument";
import { ClientMilestones } from "../components/ClientMilestones";
import { Skeleton } from "../components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";

const AcceptedSeal = ({ p }) => (
  <div data-testid="client-accepted-seal" className="mt-2 border-t-2 border-[#2F6B45] pt-6">
    <div className="eyebrow" style={{ color: "#2F6B45" }}>Accepted</div>
    <p className="mt-2 font-serif-doc text-xl italic">{p.accepted_name}</p>
    <p className="text-sm text-[#5B6478]">Signed off on {formatDate(p.accepted_at)}</p>
  </div>
);

const ActionDialog = ({ mode, onClose, onDone, onStale, token, revision }) => {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const accept = mode === "accept";
  const submit = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/public/${token}/${accept ? "accept" : "request-changes"}`, accept ? { name: value, revision } : { comment: value });
      onDone(data);
      toast.success(accept ? "Proposal accepted. Thank you." : "Your comments have been shared with the sender.");
    } catch (e) {
      toast.error(errMsg(e));
      if (e?.response?.status === 409) onStale();
    } finally { setBusy(false); }
  };
  return (
    <Dialog open={!!mode} onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-testid={`dialog-${mode}`} className="rounded-lg">
        <DialogHeader>
          <DialogTitle className="font-serif-doc text-xl">{accept ? "Accept this proposal" : "Request changes"}</DialogTitle>
          <DialogDescription>{accept ? "Type your full name to sign off on the scope, timeline and fee." : "Tell us what you would like changed."}</DialogDescription>
        </DialogHeader>
        {accept ? (
          <Input data-testid="accept-name-input" autoFocus value={value} onChange={(e) => setValue(e.target.value)} placeholder="Your full name" className="font-serif-doc text-lg" />
        ) : (
          <Textarea data-testid="changes-comment-input" autoFocus rows={5} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Your comments" />
        )}
        <DialogFooter>
          <button data-testid="dialog-cancel" onClick={onClose} className="rounded-lg border border-[#E3E6EB] px-4 py-2 text-sm">Cancel</button>
          <button data-testid={accept ? "accept-confirm" : "changes-submit"} onClick={submit} disabled={busy || value.trim().length < (accept ? 2 : 3)}
            className="rounded-lg bg-[#047857] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {busy ? "Sending" : accept ? "Accept and sign" : "Send comments"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const ActionBar = ({ onAccept, onChanges }) => (
  <div className="sticky bottom-0 z-10 border-t border-[#E3E6EB] bg-white/95 px-4 py-3 backdrop-blur-sm">
    <div className="mx-auto flex max-w-3xl flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <button data-testid="client-request-changes" onClick={onChanges}
        className="flex items-center justify-center gap-2 rounded-lg border border-[#E3E6EB] px-4 py-2.5 text-sm font-medium hover:bg-[#F5F6F8]">
        <MessageSquare size={15} /> Request changes</button>
      <button data-testid="client-accept" onClick={onAccept}
        className="flex items-center justify-center gap-2 rounded-lg bg-[#047857] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#065F46]">
        <Check size={16} /> Accept proposal</button>
    </div>
  </div>
);

export default function ClientPage() {
  const { token } = useParams();
  const [p, setP] = useState(null);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState(null);

  const load = () => api.get(`/public/${token}`).then(({ data }) => setP(data)).catch((e) => setError(errMsg(e)));
  useEffect(() => { load(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return (
    <div data-testid="client-not-found" className="flex min-h-screen items-center justify-center bg-[#F5F6F8] p-6 text-center">
      <div><h1 className="font-serif-doc text-2xl font-semibold">Proposal not available</h1>
        <p className="mt-2 text-sm text-[#5B6478]">This link is not active. Please check with the sender.</p></div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F6F8]">
      <div className="mx-auto w-full max-w-3xl flex-1 px-0 py-0 sm:px-6 sm:py-12">
        {!p ? (
          <div className="space-y-4 bg-white p-12"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-40 w-full" /></div>
        ) : (
          <div className="rise border-[#E3E6EB] shadow-[0_1px_2px_rgba(20,33,61,0.06)] sm:border">
            <ProposalDocument p={p}>
              {p.status === "Changes Requested" && (
                <div data-testid="client-changes-note" className="mt-2 border-t border-[#E3E6EB] pt-6 text-sm">
                  <div className="eyebrow mb-2" style={{ color: "#A23B2A" }}>Your requested changes</div>
                  <p className="whitespace-pre-line text-[#2B3550]">{p.client_comment}</p>
                  <p className="mt-2 text-xs text-[#5B6478]">The sender has been notified on their dashboard and will revise the proposal.</p>
                </div>
              )}
              {p.status === "Accepted" && <AcceptedSeal p={p} />}
              <ClientMilestones key={p.payment?.amount} p={p} token={token} />
            </ProposalDocument>
          </div>
        )}
        <p className="py-6 text-center text-xs text-[#5B6478]">Prepared with CloseDesk</p>
      </div>
      {p && p.status !== "Accepted" && <ActionBar onAccept={() => setMode("accept")} onChanges={() => setMode("changes")} />}
      <ActionDialog key={mode || "closed"} mode={mode} token={token} revision={p?.updated_at}
        onStale={() => { setMode(null); load(); }} onClose={() => setMode(null)} onDone={(d) => { setP(d); setMode(null); }} />
    </div>
  );
}
