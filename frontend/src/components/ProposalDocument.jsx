import { formatMoney, formatDate } from "../lib/api";

const Section = ({ label, children }) => (
  <section className="border-t border-[#E4E1D8] py-6">
    <div className="eyebrow mb-3">{label}</div>
    {children}
  </section>
);

export const ProposalDocument = ({ p, children }) => (
  <article data-testid="proposal-document" className="bg-white px-6 py-10 sm:px-12 sm:py-14">
    <header className="mb-8">
      <div className="eyebrow mb-6 flex flex-wrap justify-between gap-2">
        <span>Proposal{p.from_name ? ` from ${p.from_name}` : ""}</span>
        {p.published_at && <span className="num">{formatDate(p.published_at)}</span>}
      </div>
      <h1 data-testid="doc-title" className="font-serif-doc text-3xl font-semibold leading-tight text-[#14213D] sm:text-4xl">
        {p.title || "Untitled proposal"}
      </h1>
      <p className="mt-3 text-sm text-[#5B6478]">
        Prepared for <span data-testid="doc-client" className="font-medium text-[#14213D]">{p.client_name || "—"}</span>
      </p>
    </header>

    <Section label="Scope of work">
      {p.scope?.filter((s) => s?.trim()).length ? (
        <ol className="space-y-2.5">
          {p.scope.filter((s) => s?.trim()).map((s, i) => (
            <li key={i} className="flex gap-4 font-serif-doc text-[17px] leading-relaxed">
              <span className="num w-5 shrink-0 text-right text-[#5B6478]">{i + 1}.</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm italic text-[#5B6478]">No deliverables listed yet.</p>
      )}
    </Section>

    {p.timeline && (
      <Section label="Timeline">
        <p className="font-serif-doc text-[17px] leading-relaxed">{p.timeline}</p>
      </Section>
    )}

    <Section label="Investment">
      <div className="flex items-baseline justify-between gap-4">
        <span className="font-serif-doc text-[17px]">Total fee</span>
        <span data-testid="doc-price" className="num font-serif-doc text-2xl font-semibold">
          {formatMoney(p.price, p.currency)}
        </span>
      </div>
    </Section>

    {p.notes && (
      <Section label="Notes and terms">
        <p className="whitespace-pre-line font-serif-doc text-[16px] leading-relaxed text-[#2B3550]">{p.notes}</p>
      </Section>
    )}
    {children}
  </article>
);
