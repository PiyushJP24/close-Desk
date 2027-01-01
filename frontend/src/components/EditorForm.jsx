import { Plus, X } from "lucide-react";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD"];

const Field = ({ label, children }) => (
  <div className="space-y-1.5"><Label className="text-xs font-medium text-[#5B6478]">{label}</Label>{children}</div>
);

const ScopeList = ({ scope, onChange, disabled }) => {
  const set = (i, v) => onChange(scope.map((s, j) => (j === i ? v : s)));
  return (
    <div className="space-y-2">
      {scope.map((s, i) => (
        <div key={i} className="flex gap-2">
          <span className="num w-5 pt-2 text-right text-xs text-[#5B6478]">{i + 1}.</span>
          <Input data-testid={`scope-item-${i}`} value={s} disabled={disabled} onChange={(e) => set(i, e.target.value)} placeholder="Deliverable" className="bg-white" />
          {!disabled && (
            <button data-testid={`scope-remove-${i}`} onClick={() => onChange(scope.filter((_, j) => j !== i))}
              className="rounded-lg px-2 text-[#5B6478] hover:bg-[#F1F3F5]" aria-label="Remove"><X size={15} /></button>
          )}
        </div>
      ))}
      {!disabled && (
        <button data-testid="scope-add" onClick={() => onChange([...scope, ""])}
          className="flex items-center gap-1.5 pl-7 text-sm font-medium text-[#047857] hover:underline"><Plus size={14} /> Add deliverable</button>
      )}
    </div>
  );
};

export const EditorForm = ({ form, setForm, disabled }) => {
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="space-y-5">
      <Field label="Title"><Input data-testid="input-title" value={form.title} onChange={set("title")} disabled={disabled} className="bg-white" /></Field>
      <Field label="Client name"><Input data-testid="input-client-name" value={form.client_name} onChange={set("client_name")} disabled={disabled} className="bg-white" /></Field>
      <Field label="Scope">
        <ScopeList scope={form.scope} disabled={disabled} onChange={(scope) => setForm({ ...form, scope })} />
      </Field>
      <Field label="Timeline"><Input data-testid="input-timeline" value={form.timeline} onChange={set("timeline")} disabled={disabled} placeholder="e.g. 4 weeks from kickoff" className="bg-white" /></Field>
      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <Field label="Price">
            <Input data-testid="input-price" type="number" min="0" value={form.price} onChange={set("price")} disabled={disabled} className="num bg-white" />
          </Field>
        </div>
        <Field label="Currency">
          <select data-testid="input-currency" value={form.currency} onChange={set("currency")} disabled={disabled}
            className="h-9 w-full rounded-lg border border-input bg-white px-2 text-sm disabled:opacity-50">
            {CURRENCIES.concat(CURRENCIES.includes(form.currency) ? [] : [form.currency]).map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Notes and terms">
        <Textarea data-testid="input-notes" rows={5} value={form.notes} onChange={set("notes")} disabled={disabled} className="bg-white" />
      </Field>
    </div>
  );
};
