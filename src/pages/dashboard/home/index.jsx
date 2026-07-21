import { ArrowRight, Boxes, Layers3, ShieldCheck } from "lucide-react";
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
                  Backend-dən gələn ən son məlumatlar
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
                  <div className="flex items-center gap-4 p-5" key={item.id}>
                    <span className="grid size-11 place-items-center rounded-xl bg-blue-50 font-bold text-blue-600 dark:bg-blue-950">
                      {item.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <strong className="block truncate text-sm text-slate-900 dark:text-white">
                        {item.name}
                      </strong>
                      <small className="text-slate-500">
                        {item.slug} · {item.type}
                      </small>
                    </div>
                    <span className="ml-auto rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      {item.membershipRole}
                    </span>
                  </div>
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
