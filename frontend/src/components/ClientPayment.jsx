import { QRCodeSVG } from "qrcode.react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { formatMoney, formatDate, copyText, STATUS_STYLE } from "../lib/api";

const upiLink = (pay, payee, note) =>
  `upi://pay?pa=${encodeURIComponent(pay.upi_id)}&pn=${encodeURIComponent(payee || "SignOff")}&am=${Number(pay.amount).toFixed(2)}&cu=INR&tn=${encodeURIComponent(note.slice(0, 50))}`;

export const ClientPayment = ({ p }) => {
  const pay = p.payment;
  if (!pay) return null;
  const tone = STATUS_STYLE[pay.status];
  const copy = async () => { await copyText(pay.upi_id); toast.success("UPI ID copied"); };
  return (
    <section data-testid="client-payment" className="mt-6 border-t border-[#E4E1D8] pt-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="eyebrow">Payment</div>
        <span data-testid="client-payment-status" className="rounded px-2 py-0.5 text-xs font-medium" style={{ color: tone.color, background: tone.bg }}>
          {pay.status === "Paid" ? "Paid, thank you" : pay.status}
        </span>
      </div>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-3 text-sm">
          <div><div className="text-[#5B6478]">Amount due</div>
            <div data-testid="client-payment-amount" className="num font-serif-doc text-2xl font-semibold">{formatMoney(pay.amount, pay.currency)}</div></div>
          <div><div className="text-[#5B6478]">Due by</div><div data-testid="client-payment-due" className="num font-medium">{formatDate(pay.due_date)}</div></div>
          <div><div className="text-[#5B6478]">Pay to UPI ID</div>
            <div className="mt-1 flex items-center gap-2">
              <code data-testid="client-upi-id" className="font-mono-ui rounded border border-[#E4E1D8] bg-[#F7F6F2] px-2 py-1">{pay.upi_id}</code>
              <button data-testid="client-upi-copy" onClick={copy} className="flex items-center gap-1 rounded border border-[#E4E1D8] px-2 py-1 text-xs hover:bg-[#F7F6F2]"><Copy size={12} /> Copy</button>
            </div></div>
        </div>
        {pay.status !== "Paid" && pay.currency === "INR" && (
          <div className="flex flex-col items-start sm:items-center">
            <div data-testid="client-upi-qr" className="rounded border border-[#E4E1D8] bg-white p-3">
              <QRCodeSVG value={upiLink(pay, p.from_name, p.title)} size={148} fgColor="#14213D" />
            </div>
            <p className="mt-2 text-xs text-[#5B6478]">Scan with any UPI app</p>
            {p.is_demo && <p data-testid="client-demo-warning" className="mt-1 text-xs font-semibold text-[#A23B2A]">Demo only. Do not pay.</p>}
          </div>
        )}
      </div>
    </section>
  );
};
