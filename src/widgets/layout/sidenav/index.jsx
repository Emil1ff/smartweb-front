import {
  Building2,
  Layers3,
  LogOut,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";

export function Sidenav({
  area,
  basePath,
  links,
  open,
  user,
  onClose,
  onLogout,
}) {
  const admin = area === "admin";
  const displayName =
    [user?.profile?.firstName, user?.profile?.lastName]
      .filter(Boolean)
      .join(" ") ||
    user?.username ||
    user?.email;
  const initials = getInitials(displayName);

  const theme = admin
    ? {
        panel: "bg-[#080d1a]",
        aura: "bg-[radial-gradient(circle_at_14%_3%,rgba(99,102,241,0.23),transparent_25%),radial-gradient(circle_at_90%_48%,rgba(79,70,229,0.12),transparent_30%)]",
        brand: "from-indigo-500 via-violet-500 to-blue-600",
        accent: "text-indigo-300",
        scope: "border-indigo-400/15 bg-indigo-400/[0.07]",
        scopeIcon: "bg-indigo-400/15 text-indigo-300 ring-indigo-300/15",
        active:
          "bg-gradient-to-r from-indigo-500/22 to-indigo-400/[0.06] text-white ring-1 ring-inset ring-indigo-300/15 shadow-[0_14px_32px_-20px_rgba(99,102,241,0.9)]",
        activeIcon: "bg-indigo-500 text-white shadow-lg shadow-indigo-950/60",
        avatar: "from-indigo-500 to-violet-600",
      }
    : {
        panel: "bg-[#07171c]",
        aura: "bg-[radial-gradient(circle_at_14%_3%,rgba(6,182,212,0.2),transparent_25%),radial-gradient(circle_at_90%_48%,rgba(20,184,166,0.12),transparent_30%)]",
        brand: "from-cyan-500 via-teal-500 to-emerald-600",
        accent: "text-cyan-300",
        scope: "border-cyan-300/15 bg-cyan-300/[0.07]",
        scopeIcon: "bg-cyan-300/15 text-cyan-200 ring-cyan-200/15",
        active:
          "bg-gradient-to-r from-cyan-400/20 to-teal-300/[0.05] text-white ring-1 ring-inset ring-cyan-200/15 shadow-[0_14px_32px_-20px_rgba(6,182,212,0.8)]",
        activeIcon: "bg-cyan-500 text-white shadow-lg shadow-cyan-950/60",
        avatar: "from-cyan-500 to-teal-600",
      };

  return (
    <>
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 p-3 transition-transform duration-300 ease-out lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div
          className={`relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-white/[0.08] text-slate-300 shadow-[0_30px_80px_-30px_rgba(2,6,23,0.85)] ${theme.panel}`}
        >
          <div
            className={`pointer-events-none absolute inset-0 ${theme.aura}`}
          />
          <div className="pointer-events-none absolute inset-0 opacity-[0.035] [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:18px_18px]" />

          <header className="relative flex h-20 shrink-0 items-center justify-between border-b border-white/[0.07] px-4">
            <NavLink
              className="group flex min-w-0 items-center gap-3"
              onClick={onClose}
              to={`${basePath}/home`}
            >
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg ${theme.brand}`}
              >
                <Layers3 className="size-5 transition-transform duration-300 group-hover:scale-110" />
              </span>
              <span className="min-w-0">
                <strong className="block truncate text-[15px] font-black tracking-tight text-white">
                  SmartWeb
                </strong>
                <small
                  className={`block text-[9px] font-black uppercase tracking-[0.24em] ${theme.accent}`}
                >
                  {admin ? "Control center" : "Builder studio"}
                </small>
              </span>
            </NavLink>
            <button
              aria-label="Menyunu bağla"
              className="grid size-9 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-400 transition hover:bg-white/10 hover:text-white lg:hidden"
              onClick={onClose}
              type="button"
            >
              <X className="size-4" />
            </button>
          </header>

          <section
            className={`relative m-3 rounded-2xl border p-3.5 ${theme.scope}`}
          >
            <div className="flex items-center gap-3">
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset ${theme.scopeIcon}`}
              >
                {admin ? (
                  <ShieldCheck className="size-4.5" />
                ) : (
                  <Building2 className="size-4.5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.18em] text-slate-500">
                  <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                  Aktiv panel
                </p>
                <strong className="mt-0.5 block truncate text-sm text-white">
                  {admin ? "Platform Admin" : "Owner Studio"}
                </strong>
              </div>
              <Sparkles className={`size-4 ${theme.accent}`} />
            </div>
          </section>

          <nav className="relative flex-1 overflow-y-auto px-3 pb-3 [scrollbar-width:none]">
            <p className="mb-2 px-3 text-[9px] font-black uppercase tracking-[0.22em] text-slate-600">
              {admin ? "Platform idarəetməsi" : "Yaradıcılıq sahəsi"}
            </p>
            <div className="space-y-1.5">
              {links.map(({ path, name, icon, end }) => (
                <NavLink
                  className={({ isActive }) =>
                    `group flex min-h-12 items-center gap-3 rounded-2xl px-2.5 text-sm font-semibold transition-all duration-200 ${
                      isActive
                        ? theme.active
                        : "text-slate-400 hover:bg-white/[0.055] hover:text-white"
                    }`
                  }
                  end={end}
                  key={path}
                  onClick={onClose}
                  to={`${basePath}${path}`}
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`grid size-8.5 shrink-0 place-items-center rounded-xl transition-all [&>svg]:size-4 ${
                          isActive
                            ? theme.activeIcon
                            : "bg-white/[0.045] text-slate-500 group-hover:bg-white/[0.08] group-hover:text-slate-200"
                        }`}
                      >
                        {icon}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{name}</span>
                      {isActive && (
                        <span
                          className={`mr-1 size-1.5 rounded-full ${admin ? "bg-indigo-300" : "bg-cyan-300"}`}
                        />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </nav>

          <footer className="relative m-3 mt-0 rounded-2xl border border-white/[0.08] bg-white/[0.035] p-2.5">
            <div className="flex items-center gap-2.5">
              <NavLink
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1 transition hover:bg-white/[0.06]"
                onClick={onClose}
                to={`${basePath}/profile`}
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-xs font-black text-white shadow-lg ${theme.avatar}`}
                >
                  {initials}
                </span>
                <div className="min-w-0 flex-1">
                  <strong className="block truncate text-xs font-bold text-white">
                    {displayName}
                  </strong>
                  <small className="block truncate text-[10px] text-slate-500">
                    {user?.email}
                  </small>
                </div>
              </NavLink>
              <button
                aria-label="Hesabdan çıx"
                className="grid size-9 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-red-500/10 hover:text-red-300"
                onClick={onLogout}
                title="Hesabdan çıx"
                type="button"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          </footer>
        </div>
      </aside>

      {open && (
        <button
          aria-label="Menyunu bağla"
          className="fixed inset-0 z-40 bg-slate-950/65 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          type="button"
        />
      )}
    </>
  );
}

function getInitials(value) {
  const parts = String(value || "U")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default Sidenav;
