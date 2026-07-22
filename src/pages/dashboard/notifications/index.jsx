import {
  Bell,
  CheckCheck,
  ChevronRight,
  Info,
  Search,
  ShieldAlert,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/store/slices/notificationsSlice";

const typeMeta = {
  INFO: {
    label: "Məlumat",
    style: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300",
    icon: <Info />,
  },
  SUCCESS: {
    label: "Uğur",
    style:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300",
    icon: <Sparkles />,
  },
  WARNING: {
    label: "Xəbərdarlıq",
    style:
      "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300",
    icon: <TriangleAlert />,
  },
  SECURITY: {
    label: "Təhlükəsizlik",
    style: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300",
    icon: <ShieldAlert />,
  },
  SYSTEM: {
    label: "Sistem",
    style:
      "bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300",
    icon: <Sparkles />,
  },
};

export function NotificationsInboxPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, unreadCount, status, error } = useSelector(
    (state) => state.notifications,
  );
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  useEffect(() => {
    dispatch(fetchNotifications({ limit: 100 }));
  }, [dispatch]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("az");
    return items.filter((item) => {
      if (filter === "UNREAD" && item.readAt) return false;
      if (!["ALL", "UNREAD"].includes(filter) && item.type !== filter)
        return false;
      return (
        !query ||
        `${item.title} ${item.message}`.toLocaleLowerCase("az").includes(query)
      );
    });
  }, [filter, items, search]);

  async function openItem(item) {
    if (!item.readAt) await dispatch(markNotificationRead(item.id));
    if (item.actionUrl?.startsWith("/") && !item.actionUrl.startsWith("//"))
      navigate(item.actionUrl);
  }

  return (
    <div className="dashboard-page space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-slate-950 p-6 text-white shadow-2xl sm:p-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(99,102,241,.36),transparent_30%),radial-gradient(circle_at_90%_80%,rgba(6,182,212,.22),transparent_34%)]" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[.2em] text-cyan-300">
              <Bell className="size-4" /> Şəxsi məlumat axını
            </p>
            <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
              Bildiriş mərkəzi
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
              Hesabınız, təhlükəsizlik hadisələri və platforma yenilikləri bir
              yerdə.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/[.07] px-5 py-3">
              <strong className="text-2xl font-black">{unreadCount}</strong>
              <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                Oxunmamış
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                className="flex h-12 items-center gap-2 rounded-2xl bg-white px-4 text-xs font-black text-slate-950 transition hover:-translate-y-0.5"
                onClick={() => dispatch(markAllNotificationsRead())}
                type="button"
              >
                <CheckCheck className="size-4" /> Hamısını oxu
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 dark:border-slate-800 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {[
              ["ALL", "Hamısı"],
              ["UNREAD", "Oxunmamış"],
              ["SECURITY", "Təhlükəsizlik"],
              ["SYSTEM", "Sistem"],
            ].map(([value, label]) => (
              <button
                className={`rounded-xl px-3 py-2 text-[11px] font-black transition ${filter === value ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-indigo-950" : "bg-slate-100 text-slate-500 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-white"}`}
                key={value}
                onClick={() => setFilter(value)}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
          <label className="relative min-w-0 lg:w-72">
            <Search className="absolute left-3 top-3 size-4 text-slate-400" />
            <input
              className="field h-10 w-full pl-10"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Bildirişlərdə axtar..."
              value={search}
            />
          </label>
        </div>

        <div className="mt-4 space-y-2">
          {filtered.map((item) => {
            const meta = typeMeta[item.type] ?? typeMeta.INFO;
            return (
              <button
                className={`group flex w-full gap-4 rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${item.readAt ? "border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-950" : "border-indigo-100 bg-indigo-50/55 dark:border-indigo-500/15 dark:bg-indigo-500/[.06]"}`}
                key={item.id}
                onClick={() => void openItem(item)}
                type="button"
              >
                <span
                  className={`grid size-11 shrink-0 place-items-center rounded-2xl [&>svg]:size-5 ${meta.style}`}
                >
                  {meta.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm font-black text-slate-900 dark:text-white">
                      {item.title}
                    </strong>
                    <span
                      className={`rounded-md px-2 py-1 text-[8px] font-black uppercase tracking-wider ${meta.style}`}
                    >
                      {meta.label}
                    </span>
                    {!item.readAt && (
                      <span className="size-2 rounded-full bg-indigo-500" />
                    )}
                  </span>
                  <span className="mt-2 block max-w-4xl text-xs leading-6 text-slate-500">
                    {item.message}
                  </span>
                  <span className="mt-3 block text-[9px] font-black uppercase tracking-wider text-slate-400">
                    {formatDate(item.createdAt)}
                  </span>
                </span>
                {item.actionUrl && (
                  <ChevronRight className="mt-3 size-5 shrink-0 text-slate-300 transition group-hover:translate-x-1 group-hover:text-indigo-500" />
                )}
              </button>
            );
          })}
          {!filtered.length && status !== "loading" && (
            <div className="grid min-h-80 place-items-center text-center">
              <div>
                <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-slate-100 text-slate-400 dark:bg-slate-900">
                  <Bell className="size-7" />
                </span>
                <p className="mt-4 text-sm font-black text-slate-700 dark:text-slate-200">
                  Bildiriş tapılmadı
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Filteri və ya axtarış sözünü dəyişin.
                </p>
              </div>
            </div>
          )}
          {error && (
            <p className="rounded-xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-600 dark:bg-red-500/10">
              {error.message}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function formatDate(value) {
  return new Intl.DateTimeFormat("az-AZ", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(value));
}

export default NotificationsInboxPage;
