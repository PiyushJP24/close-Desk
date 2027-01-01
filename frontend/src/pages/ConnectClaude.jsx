import { useState } from "react";
import { Copy, RefreshCw, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { api, copyText, errMsg } from "../lib/api";
import { useAuth } from "../lib/auth";
import { AppLayout } from "../components/AppLayout";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "../components/ui/alert-dialog";

const STEPS = [
  "Open Claude (claude.ai or the desktop app) and go to Settings, then Connectors.",
  "Choose Add custom connector. Name it CloseDesk, paste the URL above and choose \"No sign-in\".",
  "Save, then enable CloseDesk in a chat from the tools menu.",
  "Ask Claude to write a proposal and save it to CloseDesk. Claude returns the editor and client links.",
];

const PROMPTS = [
  "Write a proposal for Kaveri Handlooms for a 6-week Shopify build, ₹2,40,000, and save it to CloseDesk.",
  "Which of my proposals need follow-up, and what did clients say?",
  "What did Kaveri Handlooms ask to change? Update the proposal to address it.",
];

const mask = (url) => url.replace(/(\/api\/mcp\/)(.{4}).+$/, "$1$2••••••••••••••••");

export default function ConnectClaude() {
  const { user, refresh } = useAuth();
  const [show, setShow] = useState(false);

  const copy = async () => { await copyText(user.mcp_url); toast.success("MCP URL copied"); };
  const rotate = async () => {
    try { await api.post("/me/rotate-mcp-key"); await refresh(); toast.success("New URL created. Update it in Claude."); }
    catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl space-y-8 px-5 py-10 sm:px-10">
        <div>
          <div className="eyebrow">Integration</div>
          <h1 className="mt-1 text-2xl font-semibold">Connect Claude</h1>
          <p className="mt-2 text-sm text-[#5B6478]">Add CloseDesk as a custom connector so Claude can save, update and track your proposals.</p>
        </div>

        <section className="rounded-lg border border-[#E3E6EB] bg-white shadow-sm p-5">
          <div className="eyebrow mb-3">Your personal MCP URL</div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <code data-testid="mcp-url" className="font-mono-ui min-w-0 flex-1 break-all rounded-lg border border-[#E3E6EB] bg-[#F5F6F8] px-3 py-2.5 text-[13px]">
              {show ? user.mcp_url : mask(user.mcp_url)}
            </code>
            <div className="flex gap-2">
              <button data-testid="mcp-url-toggle" onClick={() => setShow(!show)} aria-label="Show URL"
                className="rounded-lg border border-[#E3E6EB] px-3 hover:bg-[#F5F6F8]">{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>
              <button data-testid="mcp-url-copy" onClick={copy}
                className="flex items-center gap-2 rounded-lg bg-[#047857] px-4 py-2 text-sm font-medium text-white hover:bg-[#065F46]"><Copy size={15} /> Copy</button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6478]">
            <span>Treat this URL like a password. Anyone with it can manage your proposals.</span>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button data-testid="mcp-url-rotate" className="flex items-center gap-1.5 font-medium text-[#A23B2A] hover:underline"><RefreshCw size={12} /> Regenerate</button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Regenerate your MCP URL?</AlertDialogTitle>
                  <AlertDialogDescription>The current URL stops working immediately. You will need to paste the new one into Claude.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel data-testid="rotate-cancel">Cancel</AlertDialogCancel>
                  <AlertDialogAction data-testid="rotate-confirm" onClick={rotate} className="bg-[#A23B2A] hover:bg-[#8a3223]">Regenerate</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </section>

        <section>
          <div className="eyebrow mb-3">Steps</div>
          <ol className="space-y-3">
            {STEPS.map((s, i) => (
              <li key={i} className="flex gap-4 text-sm"><span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#E3E6EB] bg-white shadow-sm text-xs font-medium">{i + 1}</span><span className="pt-0.5">{s}</span></li>
            ))}
          </ol>
        </section>

        <section>
          <div className="eyebrow mb-3">Try asking Claude</div>
          <div className="space-y-2">
            {PROMPTS.map((p) => <div key={p} className="rounded-lg border border-[#E3E6EB] bg-white shadow-sm px-4 py-3 text-sm text-[#2B3550]">{p}</div>)}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
