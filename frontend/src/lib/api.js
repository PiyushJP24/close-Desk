import axios from "axios";

export const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
export const TOKEN_KEY = "signoff_token";
export const api = axios.create({ baseURL: API });

api.interceptors.request.use((c) => {
  const t = localStorage.getItem(TOKEN_KEY);
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});

export const STATUSES = ["Draft", "Sent", "Viewed", "Changes Requested", "Accepted"];

export const STATUS_STYLE = {
  Draft: { color: "#6B7280", bg: "#F1F0EC" },
  Sent: { color: "#4A6FA5", bg: "#EAF0F7" },
  Viewed: { color: "#B7791F", bg: "#FBF3E4" },
  "Changes Requested": { color: "#A23B2A", bg: "#F8EAE7" },
  Accepted: { color: "#2F6B45", bg: "#E8F1EB" },
  Unpaid: { color: "#4A6FA5", bg: "#EAF0F7" },
  Overdue: { color: "#A23B2A", bg: "#F8EAE7" },
  Paid: { color: "#2F6B45", bg: "#E8F1EB" },
};

export const formatMoney = (v, cur = "INR") => {
  try {
    return new Intl.NumberFormat(cur === "INR" ? "en-IN" : "en-US", {
      style: "currency", currency: cur || "INR", minimumFractionDigits: 0, maximumFractionDigits: 2,
    }).format(Number(v) || 0);
  } catch {
    return `${cur} ${v}`;
  }
};

export const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

export const sumByCurrency = (items) => {
  const totals = {};
  items.forEach((p) => { totals[p.currency || "INR"] = (totals[p.currency || "INR"] || 0) + (Number(p.price) || 0); });
  const keys = Object.keys(totals);
  if (!keys.length) return [formatMoney(0, "INR")];
  return keys.map((k) => formatMoney(totals[k], k));
};

export const timeAgo = (iso) => {
  if (!iso) return "—";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "";

export const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }
};

export const errMsg = (e) => {
  const d = e?.response?.data?.detail;
  if (Array.isArray(d)) return d.map((x) => x.msg).join(", ");
  return d || "Something went wrong. Please try again.";
};
