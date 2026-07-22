import {
  Bell,
  CheckCheck,
  ChevronRight,
  Info,
  ShieldAlert,
  Sparkles,
  TriangleAlert,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/store/slices/notificationsSlice";

const styles = {
  INFO: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300",
  SUCCESS:
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300",
  WARNING:
    "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300",
  SECURITY: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300",
  SYSTEM:
    "bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300",
};

export function NotificationCenter() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const root = useRef(null);
  const [open, setOpen] = useState(false);
  const { items, unreadCount, status } = useSelector(
    (state) => state.notifications,
  );

  useEffect(() => {
    dispatch(fetchNotifications());
  }, [dispatch]);
  useEffect(() => {
    const close = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  async function openItem(item) {
    if (!item.readAt) await dispatch(markNotificationRead(item.id));
    setOpen(false);
    if (item.actionUrl?.startsWith("/") && !item.actionUrl.startsWith("//"))
      navigate(item.actionUrl);
  }

  return (
    <div className="relative" ref={root}>
      <button
        aria-expanded={open}
        aria-label="Bildirişlər"
        className="relative grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 grid min-w-4.5 place-items-center rounded-full border-2 border-white bg-red-500 px-1 text-[9px] font-black leading-4 text-white dark:border-slate-950">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section className="absolute right-0 top-12 z-50 w-[min(25rem,calc(100vw-1.5rem))] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_28px_80px_-24px_rgba(15,23,42,0.55)] dark:border-slate-700 dark:bg-slate-950">
          <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <p className="text-sm font-black text-slate-950 dark:text-white">
                Bildiriş mərkəzi
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {unreadCount} oxunmamış bildiriş
              </p>
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[10px] font-bold text-indigo-600 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
                  onClick={() => dispatch(markAllNotificationsRead())}
                  type="button"
                >
                  <CheckCheck className="size-3.5" /> Hamısını oxu
                </button>
              )}
              <button
                className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                onClick={() => setOpen(false)}
                type="button"
              >
                <X className="size-4" />
              </button>
            </div>
          </header>
          <div className="max-h-[28rem] overflow-y-auto p-2">
            {items.slice(0, 5).map((item) => (
              <button
                className={`group flex w-full gap-3 rounded-2xl p-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-900 ${item.readAt ? "" : "bg-indigo-50/55 dark:bg-indigo-500/[0.06]"}`}
                key={item.id}
                onClick={() => void openItem(item)}
                type="button"
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-xl ${styles[item.type] ?? styles.INFO}`}
                >
                  {notificationIcon(item.type)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <strong className="line-clamp-1 text-xs font-extrabold text-slate-900 dark:text-white">
                      {item.title}
                    </strong>
                    {!item.readAt && (
                      <span className="mt-1 size-2 shrink-0 rounded-full bg-indigo-500" />
                    )}
                  </span>
                  <span className="mt-1 line-clamp-2 text-[11px] leading-5 text-slate-500">
                    {item.message}
                  </span>
                  <span className="mt-1.5 block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    {relativeTime(item.createdAt)}
                  </span>
                </span>
                {item.actionUrl && (
                  <ChevronRight className="mt-3 size-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5" />
                )}
              </button>
            ))}
            {!items.length && status !== "loading" && (
              <div className="grid min-h-56 place-items-center p-8 text-center">
                <div>
                  <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-900">
                    <Bell className="size-6" />
                  </span>
                  <p className="mt-4 text-sm font-bold text-slate-700 dark:text-slate-200">
                    Hələ bildiriş yoxdur
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Yeni hadisələr burada görünəcək.
                  </p>
                </div>
              </div>
            )}
          </div>
          <footer className="border-t border-slate-100 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-900/60">
            <button
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-black text-indigo-600 transition hover:bg-white hover:shadow-sm dark:text-indigo-300 dark:hover:bg-slate-800"
              onClick={() => {
                setOpen(false);
                navigate(
                  location.pathname.startsWith("/admin")
                    ? "/admin/notification-center"
                    : "/studio/notifications",
                );
              }}
              type="button"
            >
              Daha çox
              <ChevronRight className="size-4" />
            </button>
          </footer>
        </section>
      )}
    </div>
  );
}

function notificationIcon(type) {
  if (type === "SECURITY") return <ShieldAlert className="size-4" />;
  if (type === "WARNING") return <TriangleAlert className="size-4" />;
  if (type === "SUCCESS" || type === "SYSTEM")
    return <Sparkles className="size-4" />;
  return <Info className="size-4" />;
}

function relativeTime(value) {
  const seconds = Math.max(
    1,
    Math.round((Date.now() - new Date(value).getTime()) / 1000),
  );
  if (seconds < 60) return "indi";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} dəq əvvəl`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} saat əvvəl`;
  return new Intl.DateTimeFormat("az-AZ", {
    day: "2-digit",
    month: "short",
  }).format(new Date(value));
}
