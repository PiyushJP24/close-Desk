import { StatusBadge } from "./StatusBadge";

const ROWS = [
  ["Kaveri Handlooms", "E-commerce website build", "₹2,40,000", "Viewed"],
  ["Northwind Fitness", "Monthly social media retainer", "₹60,000", "Accepted"],
  ["Lotus Dental Clinic", "Patient booking microsite", "₹95,000", "Changes Requested"],
  ["Chai Point Cafe", "Brand identity refresh", "₹85,000", "Draft"],
];

const Stat = ({ label, value, color }) => (
  <div className="rounded-lg border border-[#E3E6EB] bg-white p-3 shadow-sm">
    <div className="eyebrow text-[10px]">{label}</div>
    <div className="num mt-1.5 text-base font-semibold" style={{ color: color || "#0F1B33" }}>{value}</div>
  </div>
);

const Stage = ({ label, amount, status, due }) => (
  <div className="flex items-center justify-between gap-2 border-t border-[#E3E6EB] py-2 text-xs first:border-t-0">
    <div><div className="font-medium">{label}</div><div className="num text-[#8A93A6]">{due}</div></div>
    <div className="flex items-center gap-2"><span className="num font-medium">{amount}</span><StatusBadge status={status} /></div>
  </div>
);

export const ProductPreview = () => (
  <div data-testid="login-product-preview" aria-hidden="true" className="relative w-full max-w-xl select-none">
    <div className="overflow-hidden rounded-lg border border-[#E3E6EB] bg-[#F5F6F8] shadow-[0_8px_24px_rgba(15,27,51,0.08)]">
      <div className="flex items-center justify-between border-b border-[#E3E6EB] bg-white px-4 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-5 w-5 items-center justify-center rounded-md bg-[#047857] text-[10px] font-bold text-white">C</div>
          <span className="text-xs font-semibold">Proposals</span>
        </div>
        <span className="num text-[11px] text-[#8A93A6]">Updated just now</span>
      </div>
      <div className="space-y-3 p-4">
        <div className="grid grid-cols-4 gap-2">
          <Stat label="Pipeline" value="₹3,35,000" />
          <Stat label="Accepted" value="₹60,000" color="#2F6B45" />
          <Stat label="Unpaid" value="₹30,000" />
          <Stat label="Follow-up" value="2" color="#A23B2A" />
        </div>
        <div className="rounded-lg border border-[#E3E6EB] bg-white shadow-sm">
          {ROWS.map(([c, t, v, s]) => (
            <div key={c} className="flex items-center justify-between gap-3 border-t border-[#E3E6EB] px-3 py-2.5 text-xs first:border-t-0">
              <div className="min-w-0"><div className="truncate font-medium">{c}</div><div className="truncate text-[#8A93A6]">{t}</div></div>
              <div className="flex shrink-0 items-center gap-3"><span className="num font-medium">{v}</span><StatusBadge status={s} /></div>
            </div>
          ))}
        </div>
      </div>
    </div>
    <div className="absolute -bottom-10 -right-4 hidden w-64 rounded-lg border border-[#E3E6EB] bg-white p-3 shadow-[0_8px_24px_rgba(15,27,51,0.10)] xl:block">
      <div className="mb-1 flex items-center justify-between">
        <span className="eyebrow text-[10px]">Payment schedule</span>
        <span className="num text-[11px] text-[#5B6478]">₹30,000 of ₹60,000</span>
      </div>
      <div className="mb-2 h-1 overflow-hidden rounded-full bg-[#F1F3F5]"><div className="h-full w-1/2 bg-[#047857]" /></div>
      <Stage label="50% advance" amount="₹30,000" status="Paid" due="Paid 2 Jan" />
      <Stage label="50% on delivery" amount="₹30,000" status="Unpaid" due="Due 30 Jan" />
    </div>
  </div>
);
