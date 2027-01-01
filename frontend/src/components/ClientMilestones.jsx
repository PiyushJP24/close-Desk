import { useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Copy, FileText } from "lucide-react";
import { toast } from "sonner";
import { formatMoney, formatDate, copyText, STATUS_STYLE } from "../lib/api";

const upiLink = (upi, amount, payee, note) =>
  `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(payee || "CloseDesk")}&am=${Number(amount).toFixed(2)}&cu=INR&tn=${encodeURIComponent(note.slice(0, 50))}`;

const Badge = ({ status, testId }) => {
  const t = STATUS_STYLE[status];
  return <span data-testid={testId} className="rounded-lg px-2 py-0.5 text-xs font-medium" style={{ color: t.color, background: t.bg }}>{status === "Paid" ? "Paid, thank you" : status}</span>;
};

const StageRow = ({ m, selected, onSelect, token, currency }) => (
  <li data-testid={`client-milestone-${m.id}`}
    onClick={m.status !== "Paid" ? onSelect : undefined}
    className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors ${selected ? "border-[#047857] bg-[#ECFDF5]" : "border-[#E3E6EB]"} ${m.status !== "Paid" ? "cursor-pointer hover:border-[#047857]" : ""}`}>
    <div className="min-w-0">
      <div className="font-medium">{m.label}</div>
      <div className="num text-xs text-[#5B6478]">{m.status === "Paid" ? `Paid ${formatDate(m.paid_at)}` : `Due ${formatDate(m.due_date)}`}</div>
    </div>
    <div className="flex items-center gap-2">
      <span className="num font-serif-doc font-semibold">{formatMoney(m.amount, currency)}</span>
      {m.status === "Paid" ? (
        <Link data-testid={`client-receipt-${m.id}`} to={`/p/${token}/receipt/${m.id}`} onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-1 rounded-lg border border-[#E3E6EB] bg-white shadow-sm px-2 py-1 text-xs hover:bg-[#F5F6F8]"><FileText size={12} /> Receipt</Link>
      ) : <Badge status={m.status} testId={`client-milestone-status-${m.id}`} />}
    </div>
  </li>
);

export const ClientMilestones = ({ p, token }) => {
  const ms = p.milestones || [];
  const firstOpen = ms.find((m) => m.status !== "Paid");
  const [sel, setSel] = useState(firstOpen?.id);
  if (!ms.length) return null;
  const current = ms.find((m) => m.id === sel && m.status !== "Paid") || firstOpen;
  const copy = async () => { await copyText(p.payment.upi_id); toast.success("UPI ID copied"); };
  return (
    <section data-testid="client-payment" className="mt-6 border-t border-[#E3E6EB] pt-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="eyebrow">Payment schedule</div>
        <Badge status={p.payment.status} testId="client-payment-status" />
      </div>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-3 text-sm">
          <ul className="space-y-2">{ms.map((m) => <StageRow key={m.id} m={m} token={token} currency={p.currency} selected={current?.id === m.id} onSelect={() => setSel(m.id)} />)}</ul>
          {current && (
            <div><div className="text-[#5B6478]">Pay to UPI ID</div>
              <div className="mt-1 flex items-center gap-2">
                <code data-testid="client-upi-id" className="font-mono-ui rounded-lg border border-[#E3E6EB] bg-[#F5F6F8] px-2 py-1">{p.payment.upi_id}</code>
                <button data-testid="client-upi-copy" onClick={copy} className="flex items-center gap-1 rounded-lg border border-[#E3E6EB] px-2 py-1 text-xs hover:bg-[#F5F6F8]"><Copy size={12} /> Copy</button>
              </div></div>
          )}
        </div>
        {current && p.currency === "INR" && (
          <div className="flex flex-col items-start sm:w-44 sm:items-center">
            <div data-testid="client-upi-qr" className="rounded-lg border border-[#E3E6EB] bg-white shadow-sm p-3">
              <QRCodeSVG value={upiLink(p.payment.upi_id, current.amount, p.from_name, `${p.title} - ${current.label}`)} size={148} fgColor="#0F1B33" />
            </div>
            <p data-testid="client-qr-amount" className="num mt-2 text-xs text-[#5B6478]">{current.label}: {formatMoney(current.amount, p.currency)}</p>
            <p className="text-xs text-[#5B6478]">Scan with any UPI app</p>
            {p.is_demo && <p data-testid="client-demo-warning" className="mt-1 text-xs font-semibold text-[#A23B2A]">Demo only. Do not pay.</p>}
          </div>
        )}
      </div>
    </section>
  );
};
