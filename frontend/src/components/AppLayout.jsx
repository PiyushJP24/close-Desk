import { NavLink, useNavigate } from "react-router-dom";
import { LayoutGrid, Plug, Plus, LogOut } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api, errMsg } from "../lib/api";
import { useAuth } from "../lib/auth";

const NAV = [
  { to: "/", label: "Proposals", icon: LayoutGrid, id: "nav-dashboard" },
  { to: "/connect", label: "Connect Claude", icon: Plug, id: "nav-connect" },
];

export const useNewProposal = () => {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/proposals", { title: "Untitled proposal" });
      navigate(`/proposals/${data.id}`);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return { create, busy };
};

const Brand = () => (
  <div className="flex items-center gap-2">
    <div className="flex h-7 w-7 items-center justify-center rounded bg-[#0F5C55] text-sm font-bold text-white">S</div>
    <span className="text-[15px] font-semibold tracking-tight text-white">SignOff</span>
  </div>
);

const NavItems = ({ onNew, busy }) => (
  <>
    {NAV.map(({ to, label, icon: Icon, id }) => (
      <NavLink key={to} to={to} end data-testid={id}
        className={({ isActive }) =>
          `flex items-center gap-2.5 rounded px-3 py-2 text-sm transition-colors ${isActive ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/5 hover:text-white"}`}>
        <Icon size={16} strokeWidth={1.75} /> <span className="hidden md:inline">{label}</span>
      </NavLink>
    ))}
    <button data-testid="nav-new-proposal" onClick={onNew} disabled={busy}
      className="flex items-center gap-2.5 rounded px-3 py-2 text-sm text-white/65 transition-colors hover:bg-white/5 hover:text-white disabled:opacity-50">
      <Plus size={16} strokeWidth={1.75} /> <span className="hidden md:inline">New proposal</span>
    </button>
  </>
);

export const AppLayout = ({ children }) => {
  const { create, busy } = useNewProposal();
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 z-20 flex items-center justify-between gap-2 bg-[#14213D] px-4 py-3 md:h-screen md:w-56 md:flex-col md:items-stretch md:justify-start md:px-3 md:py-5">
        <div className="md:mb-8 md:px-2"><Brand /></div>
        <nav className="flex items-center gap-1 md:flex-col md:items-stretch">
          <NavItems onNew={create} busy={busy} />
        </nav>
        {user && (
          <div className="hidden border-t border-white/10 pt-4 md:mt-auto md:block">
            <div className="truncate px-2 text-xs text-white/50" data-testid="sidebar-user-email">{user.email}</div>
            <button data-testid="logout-button" onClick={logout}
              className="mt-2 flex w-full items-center gap-2.5 rounded px-2 py-2 text-sm text-white/65 hover:bg-white/5 hover:text-white">
              <LogOut size={15} strokeWidth={1.75} /> Log out
            </button>
          </div>
        )}
        {user && (
          <button data-testid="logout-button-mobile" onClick={logout} className="text-white/65 md:hidden" aria-label="Log out">
            <LogOut size={16} />
          </button>
        )}
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
};
