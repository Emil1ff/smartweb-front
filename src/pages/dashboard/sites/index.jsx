import {
  AppWindow,
  ArrowUpRight,
  Globe2,
  LoaderCircle,
  LockKeyhole,
  PanelsTopLeft,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { PageState } from "@/components/ui/PageState";
import { platformSitesApi } from "@/services/api";

export default function SitesPage() {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [state, setState] = useState({
    status: "loading",
    sites: [],
    error: "",
  });

  useEffect(() => {
    let active = true;
    platformSitesApi
      .list(language, token)
      .then((response) => {
        if (active)
          setState({
            status: "succeeded",
            sites: response.data.sites,
            error: "",
          });
      })
      .catch((error) => {
        if (active)
          setState({
            status: "failed",
            sites: [],
            error: error.message,
          });
      });
    return () => {
      active = false;
    };
  }, [language, token]);

  return (
    <div className="dashboard-page space-y-6">
      <header className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-6 text-white shadow-xl sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[.2em] text-cyan-300">
              Canlı sayt kataloqu
            </p>
            <h1 className="mt-3 text-3xl font-black sm:text-4xl">
              SmartWeb ilə yaradılan saytlar
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
              Yayımlanmış sistemlərə birbaşa keçin. Studiyaya giriş yalnız
              həmin layihəyə icazəsi olan istifadəçilər üçün göstərilir.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <Globe2 className="size-5 text-cyan-300" />
            <div>
              <strong className="block text-xl">{state.sites.length}</strong>
              <span className="text-xs text-slate-400">yayımlanmış sayt</span>
            </div>
          </div>
        </div>
      </header>

      {state.status === "loading" && !state.sites.length ? (
        <PageState type="loading" title="Saytlar yüklənir" />
      ) : state.status === "failed" && !state.sites.length ? (
        <PageState
          description={state.error}
          title="Sayt kataloqu açıla bilmədi"
          type="error"
        />
      ) : !state.sites.length ? (
        <PageState
          description="Aktiv və yayımlanmış tətbiq olduqda burada görünəcək."
          title="Hələ yayımlanmış sayt yoxdur"
          type="empty"
        />
      ) : (
        <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {state.sites.map((site) => (
            <article
              className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
              key={site.id}
            >
              <div className="relative h-36 overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 p-5 text-white">
                <div className="absolute -right-10 -top-10 size-36 rounded-full bg-white/10" />
                <AppWindow className="size-8 text-white/80" />
                <h2 className="mt-5 truncate text-xl font-black">{site.name}</h2>
                <p className="mt-1 truncate text-xs text-white/70">
                  {site.workspace.name}
                </p>
              </div>
              <div className="p-5">
                <div className="flex flex-wrap gap-2">
                  <Badge>{site.visibility}</Badge>
                  <Badge>v{site.publishedVersion}</Badge>
                  {site.domains[0] && (
                    <Badge accent>{site.domains[0].hostname}</Badge>
                  )}
                </div>
                <div className="mt-5 grid gap-2">
                  {site.url && (
                    <a
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-black text-white transition hover:bg-indigo-700"
                      href={site.url}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Saytı aç <ArrowUpRight className="size-4" />
                    </a>
                  )}
                  {site.canOpenStudio ? (
                    <Link
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-black text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                      to={`/studio/applications/${site.slug}/overview`}
                    >
                      <PanelsTopLeft className="size-4" /> Studiyaya keç
                    </Link>
                  ) : (
                    <div className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-50 px-4 text-xs font-bold text-slate-400">
                      <LockKeyhole className="size-4" /> Studio icazəsi yoxdur
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {state.status === "loading" && state.sites.length > 0 && (
        <p className="flex items-center justify-center gap-2 text-sm text-slate-400">
          <LoaderCircle className="size-4 animate-spin" /> Kataloq yenilənir
        </p>
      )}
    </div>
  );
}

function Badge({ children, accent = false }) {
  return (
    <span
      className={`max-w-full truncate rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wide ${
        accent
          ? "bg-cyan-50 text-cyan-700"
          : "bg-slate-100 text-slate-600"
      }`}
    >
      {children}
    </span>
  );
}
