import {
  Activity,
  ArrowRightLeft,
  ChevronDown,
  Menu,
  Moon,
  Radio,
  Sun,
  WifiOff,
} from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import routes from "@/routes";
import { setLanguage, toggleTheme } from "@/store/slices/uiSlice";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { RecycleBinButton } from "@/components/recycle-bin/RecycleBinModal";
import { usePanelTransition } from "@/components/transitions/panelTransitionContext";
import { hasMultiplePanels } from "@/utils/accessControl";

export function DashboardNavbar({ area, onMenuOpen }) {
  const dispatch = useDispatch();
  const location = useLocation();
  const { language, theme } = useSelector((state) => state.ui);
  const liveStatus = useSelector((state) => state.live.status);
  const user = useSelector((state) => state.auth.user);
  const { active: panelTransitionActive, switchPanel } = usePanelTransition();
  const admin = area === "admin";
  const routeGroup = routes.find((group) => group.layout === area);
  const activePage = routeGroup?.pages.find(
    (page) => `${routeGroup.basePath}${page.path}` === location.pathname,
  );
  const pageTitle =
    activePage?.name ?? (admin ? "Platform Admin" : "Owner Studio");
  const pageIcon = activePage?.icon ?? <Activity className="size-4" />;
  const today = new Intl.DateTimeFormat(
    language === "az" ? "az-AZ" : language,
    {
      day: "2-digit",
      month: "short",
    },
  ).format(new Date());

  return (
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-5 lg:px-6">
      <div className="relative flex min-h-17 items-center overflow-visible rounded-2xl border border-white/70 bg-white/82 px-3 shadow-[0_18px_45px_-30px_rgba(15,23,42,0.55)] backdrop-blur-xl dark:border-slate-700/70 dark:bg-slate-950/82 sm:px-4">
        <div
          className={`pointer-events-none absolute inset-y-0 left-0 w-32 bg-gradient-to-r ${admin ? "from-indigo-500/[0.08]" : "from-cyan-500/[0.08]"} to-transparent`}
        />

        <button
          aria-label="Menyunu aç"
          className="relative mr-2 grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 lg:hidden"
          onClick={onMenuOpen}
          type="button"
        >
          <Menu className="size-5" />
        </button>

        <div className="relative flex min-w-0 items-center gap-3">
          <span
            className={`grid size-10 shrink-0 place-items-center rounded-xl text-white shadow-lg [&>svg]:size-4.5 ${
              admin
                ? "bg-gradient-to-br from-indigo-500 to-violet-600 shadow-indigo-200 dark:shadow-indigo-950"
                : "bg-gradient-to-br from-cyan-500 to-teal-600 shadow-cyan-200 dark:shadow-cyan-950"
            }`}
          >
            {pageIcon}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-black tracking-tight text-slate-950 dark:text-white sm:text-[15px]">
                {pageTitle}
              </h1>
              <span
                className={`hidden rounded-md px-1.5 py-0.5 text-[8px] font-black uppercase tracking-[0.16em] sm:inline-flex ${
                  admin
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
                    : "bg-cyan-50 text-cyan-700 dark:bg-cyan-500/10 dark:text-cyan-300"
                }`}
              >
                {admin ? "Admin" : "Studio"}
              </span>
            </div>
            <p className="mt-0.5 hidden truncate text-[11px] text-slate-500 sm:block">
              {admin
                ? "Platform əməliyyatları və təhlükəsizlik nəzarəti"
                : "Layihələrinizi qurun və idarə edin"}
            </p>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <span className="hidden text-[10px] font-bold uppercase tracking-wider text-slate-400 xl:block">
            {today}
          </span>
          <span className="mx-1 hidden h-7 w-px bg-slate-200 dark:bg-slate-700 xl:block" />

          <LiveStatus status={liveStatus} />

          {hasMultiplePanels(user) && (
            <button
              className="flex size-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-[10px] font-black text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:text-indigo-700 disabled:cursor-wait disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-500 sm:w-auto sm:px-3"
              disabled={panelTransitionActive}
              onClick={() =>
                switchPanel(admin ? "/studio/home" : "/admin/home")
              }
              type="button"
            >
              <ArrowRightLeft className="size-3.5" />
              <span className="hidden sm:inline">
                {admin ? "Owner Studio" : "Admin Panel"}
              </span>
            </button>
          )}

          <RecycleBinButton />

          <NotificationCenter />

          <label className="relative">
            <span className="sr-only">Dil</span>
            <select
              aria-label="Dil"
              className="h-10 appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-8 text-xs font-black text-slate-700 outline-none transition hover:border-slate-300 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              onChange={(event) => dispatch(setLanguage(event.target.value))}
              value={language}
            >
              <option value="az">AZ</option>
              <option value="en">EN</option>
              <option value="ru">RU</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
          </label>

          <button
            aria-label="Mövzunu dəyiş"
            className="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white"
            onClick={() => dispatch(toggleTheme())}
            title={theme === "dark" ? "İşıqlı mövzu" : "Qaranlıq mövzu"}
            type="button"
          >
            {theme === "dark" ? (
              <Sun className="size-4" />
            ) : (
              <Moon className="size-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

function LiveStatus({ status }) {
  const connected = status === "connected";
  const failed = status === "failed";
  const label = connected ? "Live" : failed ? "Offline" : "Qoşulur";

  return (
    <div
      className={`flex h-10 items-center gap-2 rounded-xl border px-2.5 text-[10px] font-black sm:px-3 ${
        connected
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300"
          : failed
            ? "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
            : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300"
      }`}
      title={`Canlı bağlantı: ${label}`}
    >
      {failed ? (
        <WifiOff className="size-3.5" />
      ) : (
        <span className="relative grid size-4 place-items-center">
          {!connected && (
            <span className="absolute size-4 animate-ping rounded-full bg-current opacity-15" />
          )}
          <Radio
            className={`relative size-3.5 ${connected ? "animate-pulse" : ""}`}
          />
        </span>
      )}
      <span className="hidden sm:inline">{label}</span>
    </div>
  );
}

export default DashboardNavbar;
