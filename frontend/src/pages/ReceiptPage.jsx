import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Printer, ArrowLeft } from "lucide-react";
import { api, errMsg, formatMoney, formatDate } from "../lib/api";
import { Skeleton } from "../components/ui/skeleton";

const Line = ({ k, v, testId, strong }) => (
  <div className="flex justify-between gap-4 border-t border-[#E3E6EB] py-3 text-[15px]">
    <span className="text-[#5B6478]">{k}</span>
    <span data-testid={testId} className={`num text-right ${strong ? "font-serif-doc text-xl font-semibold" : "font-medium"}`}>{v}</span>
  </div>
);

export default function ReceiptPage() {
  const { token, mid } = useParams();
  const [r, setR] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { api.get(`/public/${token}/receipt/${mid}`).then(({ data }) => setR(data)).catch((e) => setError(errMsg(e))); }, [token, mid]);

  if (error) return (
    <div data-testid="receipt-not-found" className="flex min-h-screen items-center justify-center bg-[#F5F6F8] p-6 text-center">
      <div><h1 className="font-serif-doc text-2xl font-semibold">Receipt not available</h1><p className="mt-2 text-sm text-[#5B6478]">{error}</p></div>
    </div>
  );
  const m = r?.milestone;
  return (
    <div className="min-h-screen bg-[#F5F6F8] print:bg-white">
      <div className="mx-auto max-w-2xl px-0 py-0 sm:px-6 sm:py-12 print:p-0">
        <div className="mb-4 flex justify-between px-4 sm:px-0 print:hidden">
          <Link data-testid="receipt-back" to={`/p/${token}`} className="flex items-center gap-1.5 py-3 text-sm text-[#5B6478] hover:text-[#0F1B33]"><ArrowLeft size={15} /> Back to proposal</Link>
          <button data-testid="receipt-print" onClick={() => window.print()} disabled={!r}
            className="flex items-center gap-2 rounded-lg bg-[#047857] px-4 py-2 text-sm font-medium text-white hover:bg-[#065F46]"><Printer size={15} /> Print or save PDF</button>
        </div>
        <article data-testid="receipt-document" className="border-[#E3E6EB] bg-white px-6 py-10 shadow-sm sm:rounded-lg sm:border sm:px-12 sm:py-14 print:border-0 print:shadow-none">
          {!r ? <div className="space-y-4"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-40 w-full" /></div> : (
            <>
              <div className="eyebrow flex flex-wrap justify-between gap-2"><span>Payment receipt</span><span data-testid="receipt-number" className="num">{m.receipt_no}</span></div>
              <h1 className="mt-6 font-serif-doc text-3xl font-semibold sm:text-4xl">Received with thanks</h1>
              {r.is_demo && <p data-testid="receipt-demo-note" className="mt-2 text-xs font-semibold text-[#A23B2A]">Demo receipt. No payment was made.</p>}
              <div className="mt-8 grid gap-6 text-sm sm:grid-cols-2">
                <div><div className="eyebrow mb-1">From</div><div className="font-medium">{r.from_name}</div><div className="text-[#5B6478]">{r.from_email}</div></div>
                <div><div className="eyebrow mb-1">Received from</div><div data-testid="receipt-client" className="font-medium">{r.client_name}</div></div>
              </div>
              <div className="mt-8">
                <Line k="Proposal" v={r.title} />
                <Line k="Milestone" v={m.label} testId="receipt-milestone" />
                <Line k="Date paid" v={formatDate(m.paid_at)} testId="receipt-date" />
                <Line k="Payment method" v={`UPI · ${r.payment?.upi_id}`} />
                <Line k="Amount received" v={formatMoney(m.amount, r.currency)} testId="receipt-amount" strong />
              </div>
              <div className="mt-6 rounded-lg bg-[#F5F6F8] p-4 text-sm print:border print:border-[#E3E6EB] print:bg-white">
                <div className="num flex justify-between"><span className="text-[#5B6478]">Proposal total</span><span>{formatMoney(r.payment?.total, r.currency)}</span></div>
                <div className="num mt-1 flex justify-between"><span className="text-[#5B6478]">Paid to date</span><span>{formatMoney(r.payment?.paid_amount, r.currency)}</span></div>
                <div className="num mt-1 flex justify-between font-medium"><span>Balance</span><span data-testid="receipt-balance">{formatMoney(r.payment?.balance, r.currency)}</span></div>
              </div>
              <p className="mt-10 text-center text-xs text-[#5B6478]">Prepared with CloseDesk</p>
            </>
          )}
        </article>
      </div>
    </div>
  );
}
