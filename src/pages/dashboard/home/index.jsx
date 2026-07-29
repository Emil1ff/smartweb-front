import {
  ArrowRight,
  Boxes,
  Check,
  Layers3,
  Plus,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { PageState } from "@/components/ui/PageState";
import { fetchWorkspaces } from "@/store/slices/workspacesSlice";

export function Home() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const { items, status, error } = useSelector((state) => state.workspaces);
  const language = useSelector((state) => state.ui.language);

  useEffect(() => {
    dispatch(fetchWorkspaces(false));
  }, [dispatch, language]);
  const activeItems = items.filter((item) => !item.deletedAt);
  const latestWorkspace = activeItems[0];
  const continuePath = latestWorkspace
    ? `/studio/workspaces/${latestWorkspace.id}/applications`
    : "/studio/workspaces";

  return (
    <div className="dashboard-page">
      <header className="mb-7">
        <p className="text-sm font-semibold text-blue-600">Platforma icmalı</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
          Salam, {user?.profile?.firstName || user?.username || "istifadəçi"}!
        </h1>
        <p className="mt-2 text-slate-500">
          İş sahələrinizin real vəziyyəti və növbəti addımlar burada görünür.
        </p>
      </header>
      {status === "loading" && items.length === 0 ? (
        <PageState type="loading" title="İş sahələri yüklənir" />
      ) : error && items.length === 0 ? (
        <PageState
          actionLabel="Yenidən yoxla"
          description={error.message}
          onAction={() => dispatch(fetchWorkspaces(false))}
          title="Məlumat alınmadı"
          type="error"
        />
      ) : (
        <>
          <section className="dashboard-surface mb-6 overflow-hidden">
            <div className="grid gap-6 bg-gradient-to-br from-indigo-50 via-white to-cyan-50 p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-indigo-700 shadow-sm">
                  <Sparkles className="size-3.5" />
                  Növbəti addım
                </span>
                <h2 className="mt-4 text-2xl font-black text-slate-950">
                  {latestWorkspace
                    ? `${latestWorkspace.name} layihəsini qurmağa davam edin`
                    : "İlk layihənizi qurmağa başlayın"}
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                  {latestWorkspace
                    ? "Sisteminizə daxil olun, panelləri və səhifələri tamamlayın, sonra istifadəçi kimi önizləyin."
                    : "İş sahəsi yaradın, məlumat modelini qurun və fərqli istifadəçilər üçün panellər hazırlayın."}
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Link
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700"
                    to={continuePath}
                  >
                    {latestWorkspace ? "Qurmağa davam et" : "İş sahəsi yarat"}
                    <ArrowRight className="size-4" />
                  </Link>
                  {latestWorkspace && (
                    <Link
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-700"
                      to="/studio/workspaces"
                    >
                      <Plus className="size-4" />
                      Yeni iş sahəsi
                    </Link>
                  )}
                </div>
              </div>
              <ol className="grid min-w-64 gap-3 text-sm text-slate-600">
                <GuideStep done={Boolean(latestWorkspace)} number="1">
                  İş sahəsini seç
                </GuideStep>
                <GuideStep number="2">Sistem və panelləri qur</GuideStep>
                <GuideStep number="3">Önizlə və yayımla</GuideStep>
              </ol>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Stat
              icon={Boxes}
              label="Aktiv iş sahələri"
              value={activeItems.length}
            />
            <Stat
              icon={Layers3}
              label="Şəxsi iş sahələri"
              value={
                activeItems.filter((item) => item.type === "PERSONAL").length
              }
            />
            <Stat
              icon={ShieldCheck}
              label="Hesab statusu"
              value={user?.emailVerified ? "Təsdiqlənib" : "Gözləyir"}
            />
          </section>
          <section className="dashboard-surface mt-6">
            <header className="flex items-center justify-between border-b border-slate-200 p-5 dark:border-slate-800">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">
                  Son iş sahələri
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Layihəni seçin və qaldığınız yerdən davam edin
                </p>
              </div>
              <Link
                className="flex items-center gap-2 text-sm font-semibold text-blue-600"
                to="/studio/workspaces"
              >
                Hamısına bax <ArrowRight className="size-4" />
              </Link>
            </header>
            {activeItems.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                Hələ iş sahəsi yoxdur. İlk iş sahənizi yaradın.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeItems.slice(0, 5).map((item) => (
                  <Link
                    className="group flex items-center gap-4 p-5 transition hover:bg-slate-50"
                    key={item.id}
                    to={`/studio/workspaces/${item.id}/applications`}
                  >
                    <span className="grid size-11 place-items-center rounded-xl bg-blue-50 font-bold text-blue-600 dark:bg-blue-950">
                      {item.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <strong className="block truncate text-sm text-slate-900 dark:text-white">
                        {item.name}
                      </strong>
                      <small className="text-slate-500">
                        {item.type === "COMPANY"
                          ? "Şirkət layihəsi"
                          : "Şəxsi layihə"}
                        {" · "}
                        {item.panelMode === "MULTIPLE"
                          ? "Bir neçə panel"
                          : "Tək panel"}
                      </small>
                    </div>
                    <span className="ml-auto hidden items-center gap-2 text-sm font-bold text-indigo-600 sm:inline-flex">
                      Aç və davam et
                      <ArrowRight className="size-4 transition group-hover:translate-x-1" />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default Home;

function GuideStep({ children, done = false, number }) {
  return (
    <li className="flex items-center gap-3">
      <span
        className={`grid size-7 place-items-center rounded-full text-xs font-black ${
          done
            ? "bg-emerald-500 text-white"
            : "border border-slate-200 bg-white text-slate-500"
        }`}
      >
        {done ? <Check className="size-4" /> : number}
      </span>
      <span className={done ? "font-semibold text-slate-800" : ""}>
        {children}
      </span>
    </li>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <article className="dashboard-metric">
      <span className="grid size-11 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950">
        <Icon className="size-5" />
      </span>
      <p className="mt-5 text-sm text-slate-500">{label}</p>
      <strong className="mt-1 block text-2xl font-black text-slate-900 dark:text-white">
        {value}
      </strong>
      <span className="dashboard-metric__line" />
    </article>
  );
}
