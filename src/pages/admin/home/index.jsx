import {
  Activity,
  AppWindow,
  ArrowRight,
  Boxes,
  CheckCircle2,
  CircleAlert,
  Database,
  FileClock,
  KeyRound,
  Layers3,
  Radio,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { PageState } from "@/components/ui/PageState";
import { fetchPlatformDashboard } from "@/store/slices/platformDashboardSlice";

export default function AdminHomePage() {
  const dispatch = useDispatch();
  const language = useSelector((state) => state.ui.language);
  const dashboard = useSelector((state) => state.platformDashboard);

  useEffect(() => {
    dispatch(fetchPlatformDashboard());
  }, [dispatch, language]);

  if (!dashboard.data && dashboard.status === "loading")
    return (
      <PageState type="loading" title="Platform göstəriciləri hazırlanır" />
    );
  if (!dashboard.data && dashboard.status === "failed")
    return (
      <PageState
        type="error"
        title="Root panel açıla bilmədi"
        description={dashboard.error?.message}
        actionLabel="Yenidən yoxla"
        onAction={() => dispatch(fetchPlatformDashboard())}
      />
    );

  const data = dashboard.data ?? {
    totals: {},
    health: {},
    growth: [],
    rankings: {},
    recentActivity: [],
  };
  const totals = data.totals;
  const metrics = [
    ["İstifadəçilər", totals.users, Users, "/admin/users", "indigo"],
    ["İş sahələri", totals.workspaces, Boxes, "/admin/workspaces", "cyan"],
    [
      "Tətbiqlər",
      totals.applications,
      AppWindow,
      "/admin/workspaces",
      "violet",
    ],
    [
      "Canlı yayımlar",
      totals.liveApplications,
      Radio,
      "/admin/workspaces",
      "emerald",
    ],
    [
      "Aktiv sessiyalar",
      totals.activeSessions,
      Activity,
      "/admin/users",
      "blue",
    ],
    [
      "Məlumat qeydləri",
      totals.records,
      Database,
      "/admin/workspaces",
      "amber",
    ],
  ];

  return (
    <div className="dashboard-page space-y-6">
      <header className="overflow-hidden rounded-[2rem] bg-slate-950 p-6 text-white shadow-xl sm:p-8">
        <div className="grid gap-8 xl:grid-cols-[1fr_auto] xl:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-black uppercase tracking-[.16em] text-cyan-300">
              <Radio className="size-3.5" /> Canlı platform nəzarəti
            </div>
            <h1 className="mt-4 text-3xl font-black sm:text-4xl">
              SmartWeb Root Mərkəzi
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400 sm:text-base">
              Bütün tenantları, tətbiqləri, sessiyaları və platform hadisələrini
              vahid idarəetmə səthində izləyin.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <HealthBadge label="Database" status={data.health.database} />
            <HealthBadge label="Outbox" status={data.health.outbox} />
          </div>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {metrics.map(([label, value, Icon, href, tone]) => (
          <MetricCard
            icon={Icon}
            href={href}
            key={label}
            label={label}
            tone={tone}
            value={value ?? 0}
          />
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <RankingChart
          description="Audit hadisələrinin sayına görə"
          rows={data.rankings?.activity ?? []}
          title="Ən aktiv iş sahələri"
        />
        <RankingChart
          description="Yaratma, yeniləmə və yayımlama əməliyyatları"
          rows={data.rankings?.updates ?? []}
          title="Ən çox dəyişdirilənlər"
          tone="cyan"
        />
        <RankingChart
          description="Dinamik məlumat qeydlərinin ümumi sayı"
          rows={data.rankings?.records ?? []}
          title="Ən çox data saxlayanlar"
          tone="emerald"
        />
        <RankingChart
          description="Fayl sistemində istifadə olunan həcm"
          formatValue={formatBytes}
          rows={data.rankings?.storage ?? []}
          title="Ən çox yaddaş istifadə edənlər"
          tone="amber"
        />
        <div className="xl:col-span-2">
          <RankingChart
            description="Workspace daxilində yaradılan sistemlərin sayı"
            rows={data.rankings?.applications ?? []}
            title="Ən çox tətbiqi olan iş sahələri"
            tone="violet"
          />
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.35fr_.9fr]">
        <article className="dashboard-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase tracking-[.16em] text-indigo-600">
                Son 7 gün
              </p>
              <h2 className="mt-1 text-xl font-black text-slate-950">
                Platform artımı
              </h2>
            </div>
            <span className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-500">
              UTC statistika
            </span>
          </div>
          <GrowthChart rows={data.growth ?? []} />
        </article>

        <article className="dashboard-surface p-5 sm:p-6">
          <p className="text-xs font-black uppercase tracking-[.16em] text-indigo-600">
            Sistem vəziyyəti
          </p>
          <h2 className="mt-1 text-xl font-black text-slate-950">
            Əməliyyat sağlamlığı
          </h2>
          <div className="mt-5 space-y-3">
            <StatusRow
              label="Aktiv istifadəçi"
              value={`${totals.activeUsers ?? 0} / ${totals.users ?? 0}`}
              healthy
            />
            <StatusRow
              label="Təsdiqli e-poçt"
              value={totals.verifiedUsers ?? 0}
              healthy={(totals.verifiedUsers ?? 0) > 0}
            />
            <StatusRow
              label="Kilidli hesab"
              value={totals.lockedUsers ?? 0}
              healthy={(totals.lockedUsers ?? 0) === 0}
            />
            <StatusRow
              label="Gözləyən outbox"
              value={data.health.pendingOutbox ?? 0}
              healthy={(data.health.pendingOutbox ?? 0) < 25}
            />
            <StatusRow
              label="Dead-letter"
              value={data.health.deadLetters ?? 0}
              healthy={(data.health.deadLetters ?? 0) === 0}
            />
          </div>
        </article>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.35fr_.9fr]">
        <article className="dashboard-surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase tracking-[.16em] text-indigo-600">
                Audit axını
              </p>
              <h2 className="mt-1 text-xl font-black text-slate-950">
                Son fəaliyyətlər
              </h2>
            </div>
            <Link
              className="inline-flex items-center gap-1 text-sm font-black text-indigo-600"
              to="/admin/audit"
            >
              Hamısı <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {(data.recentActivity ?? []).slice(0, 7).map((event) => (
              <div className="flex items-start gap-3 py-3" key={event.id}>
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600">
                  <FileClock className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black text-slate-800">
                    {event.action}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-400">
                    {event.user?.username ?? "Sistem"}
                    {event.workspace ? ` · ${event.workspace.name}` : ""}
                  </p>
                </div>
                <time className="shrink-0 text-[11px] font-semibold text-slate-400">
                  {formatTime(event.createdAt)}
                </time>
              </div>
            ))}
            {!data.recentActivity?.length && (
              <p className="py-8 text-center text-sm text-slate-400">
                Audit hadisəsi yoxdur.
              </p>
            )}
          </div>
        </article>

        <aside className="space-y-5">
          <article className="rounded-3xl bg-gradient-to-br from-indigo-600 to-blue-700 p-6 text-white shadow-lg">
            <Layers3 className="size-8 text-indigo-200" />
            <h2 className="mt-5 text-xl font-black">Builder infrastrukturu</h2>
            <p className="mt-2 text-sm leading-6 text-indigo-100">
              {totals.panels ?? 0} panel, {totals.pages ?? 0} səhifə və{" "}
              {totals.models ?? 0} məlumat modeli idarə olunur.
            </p>
            <Link
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-black text-indigo-700"
              to="/admin/workspaces"
            >
              İş sahələrinə keç <ArrowRight className="size-4" />
            </Link>
          </article>
          <article className="dashboard-surface p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <h3 className="font-black">ROOT qoruması aktivdir</h3>
                <p className="text-xs text-slate-500">
                  Dəyişdirilməz super-admin rolu
                </p>
              </div>
            </div>
            <Link
              className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 p-3 text-sm font-black text-slate-700"
              to="/admin/access-control"
            >
              <span className="inline-flex items-center gap-2">
                <KeyRound className="size-4" /> Rol və icazələr
              </span>
              <ArrowRight className="size-4" />
            </Link>
          </article>
        </aside>
      </section>
    </div>
  );
}

function MetricCard({ label, value, icon: Icon, href, tone }) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-700",
    cyan: "bg-cyan-50 text-cyan-700",
    violet: "bg-violet-50 text-violet-700",
    emerald: "bg-emerald-50 text-emerald-700",
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700",
  };
  return (
    <Link
      className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
      to={href}
    >
      <span
        className={`grid size-10 place-items-center rounded-xl ${tones[tone]}`}
      >
        <Icon className="size-5" />
      </span>
      <strong className="mt-5 block text-3xl font-black text-slate-950">
        {value}
      </strong>
      <span className="mt-1 block text-sm text-slate-500">{label}</span>
    </Link>
  );
}

function HealthBadge({ label, status }) {
  const healthy = status === "UP";
  return (
    <div className="min-w-32 rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className="flex items-center gap-2">
        {healthy ? (
          <CheckCircle2 className="size-4 text-emerald-400" />
        ) : (
          <CircleAlert className="size-4 text-amber-400" />
        )}
        <span className="text-xs font-bold text-slate-400">{label}</span>
      </div>
      <strong
        className={`mt-2 block text-sm ${healthy ? "text-emerald-300" : "text-amber-300"}`}
      >
        {status ?? "UNKNOWN"}
      </strong>
    </div>
  );
}

function GrowthChart({ rows }) {
  const max = Math.max(
    1,
    ...rows.map((row) => row.users + row.workspaces + row.applications),
  );
  return (
    <div className="mt-6 grid h-52 grid-cols-7 items-end gap-2 sm:gap-4">
      {rows.map((row) => {
        const total = row.users + row.workspaces + row.applications;
        return (
          <div className="flex h-full flex-col justify-end" key={row.date}>
            <div
              className="group relative flex min-h-1 flex-col-reverse overflow-hidden rounded-t-xl bg-slate-100"
              style={{ height: `${Math.max(8, (total / max) * 100)}%` }}
              title={`${row.users} istifadəçi, ${row.workspaces} iş sahəsi, ${row.applications} tətbiq`}
            >
              <span
                className="bg-indigo-500"
                style={{ flex: row.users || 0 }}
              />
              <span
                className="bg-cyan-500"
                style={{ flex: row.workspaces || 0 }}
              />
              <span
                className="bg-emerald-500"
                style={{ flex: row.applications || 0 }}
              />
            </div>
            <span className="mt-2 text-center text-[10px] font-bold text-slate-400">
              {row.date.slice(5)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function StatusRow({ label, value, healthy }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
      <span className="text-sm font-semibold text-slate-600">{label}</span>
      <span
        className={`rounded-lg px-2.5 py-1 text-xs font-black ${healthy ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}
      >
        {value}
      </span>
    </div>
  );
}

function RankingChart({
  title,
  description,
  rows,
  tone = "indigo",
  formatValue = (value) => value.toLocaleString("az-AZ"),
}) {
  const tones = {
    indigo: "from-indigo-500 to-blue-500",
    cyan: "from-cyan-500 to-sky-500",
    emerald: "from-emerald-500 to-teal-500",
    amber: "from-amber-500 to-orange-500",
    violet: "from-violet-500 to-fuchsia-500",
  };
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <article className="dashboard-surface h-full p-5 sm:p-6">
      <div>
        <p className="text-xs font-black uppercase tracking-[.16em] text-indigo-600">
          Workspace analitikası
        </p>
        <h2 className="mt-1 text-xl font-black text-slate-950">{title}</h2>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      </div>
      <div className="mt-6 space-y-4">
        {rows.map((row, index) => (
          <div key={row.workspaceId}>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
              <span className="min-w-0 truncate font-bold text-slate-700">
                {index + 1}. {row.name}
              </span>
              <strong className="shrink-0 text-slate-950">
                {formatValue(row.value)}
              </strong>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${tones[tone]}`}
                style={{
                  width: `${Math.max(4, (row.value / max) * 100)}%`,
                }}
              />
            </div>
          </div>
        ))}
        {!rows.length && (
          <p className="rounded-2xl bg-slate-50 py-8 text-center text-sm text-slate-400">
            Bu göstərici üçün hələ məlumat yoxdur.
          </p>
        )}
      </div>
    </article>
  );
}

function formatBytes(value) {
  if (!value) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    units.length - 1,
    Math.floor(Math.log(value) / Math.log(1024)),
  );
  return `${(value / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`;
}

function formatTime(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("az-AZ", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
