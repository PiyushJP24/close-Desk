import { STATUS_STYLE } from "../lib/api";

export const StatusBadge = ({ status, testId }) => {
  const s = STATUS_STYLE[status] || STATUS_STYLE.Draft;
  return (
    <span
      data-testid={testId}
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-0.5 text-xs font-medium"
      style={{ color: s.color, background: s.bg }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
      {status}
    </span>
  );
};
