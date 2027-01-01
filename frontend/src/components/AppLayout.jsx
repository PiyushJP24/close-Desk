import { NavLink, useNavigate } from "react-router-dom";
import { LayoutGrid, Plug, LogOut } from "lucide-react";
import { useAuth } from "../lib/auth";

const NAV = [
  { to: "/", label: "Proposals", icon: LayoutGrid, id: "nav-dashboard" },
  { to: "/connect", label: "Connect Claude", icon: Plug, id: "nav-connect" },
];

export const useNewProposal = () => {
  const navigate = useNavigate();
  return { create: () => navigate("/proposals/new"), busy: false };
};

const Brand = () => (
  <div className="flex items-center gap-2">
    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#047857] text-sm font-bold text-white">C</div>
    <span className="text-[15px] font-semibold tracking-tight text-[#0F1B33]">CloseDesk</span>
  </div>
);

const NavItems = () => (
  <>
    {NAV.map(({ to, label, icon: Icon, id }) => (
      <NavLink key={to} to={to} end data-testid={id}
        className={({ isActive }) =>
          `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${isActive ? "bg-[#ECFDF5] font-medium text-[#047857]" : "text-[#5B6478] hover:bg-[#F5F6F8] hover:text-[#0F1B33]"}`}>
        <Icon size={16} strokeWidth={1.75} /> <span className="hidden md:inline">{label}</span>
      </NavLink>
    ))}
  </>
);

export const AppLayout = ({ children }) => {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-[#E3E6EB] bg-white px-4 py-3 md:border-b-0 md:border-r md:h-screen md:w-56 md:flex-col md:items-stretch md:justify-start md:px-3 md:py-5">
        <div className="md:mb-8 md:px-2"><Brand /></div>
        <nav className="flex items-center gap-1 md:flex-col md:items-stretch">
          <NavItems />
        </nav>
        {user && (
          <div className="hidden border-t border-[#E3E6EB] pt-4 md:mt-auto md:block">
            <div className="truncate px-2 text-xs text-[#5B6478]" data-testid="sidebar-user-email">{user.email}</div>
            <button data-testid="logout-button" onClick={logout}
              className="mt-2 flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-[#5B6478] hover:bg-[#F5F6F8] hover:text-[#0F1B33]">
              <LogOut size={15} strokeWidth={1.75} /> Log out
            </button>
          </div>
        )}
        {user && (
          <button data-testid="logout-button-mobile" onClick={logout} className="text-[#5B6478] md:hidden" aria-label="Log out">
            <LogOut size={16} />
          </button>
        )}
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
};
