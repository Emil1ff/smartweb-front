import { ArrowLeft, ExternalLink, LayoutDashboard, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import { deleteApplication, fetchApplications } from "@/store/slices/applicationsSlice";
import { ApplicationFormModal } from "./components/ApplicationFormModal";

export function ApplicationsPage() {
  const { workspaceId } = useParams();
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const language = useSelector((state) => state.ui.language);
  const { items, status, mutationStatus, error } = useSelector((state) => state.applications);
  const [creating, setCreating] = useState(
    () => Boolean(location.state?.createApplication),
  );
  useEffect(() => { dispatch(fetchApplications(workspaceId)); }, [dispatch, language, workspaceId]);
  useEffect(() => {
    if (!location.state?.createApplication) return;
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);
  const openStudio = (application) => window.open(`/studio/applications/${application.id}/overview`, "_blank", "noopener,noreferrer");
  async function remove(application) { if (window.confirm(`“${application.name}” sistemi silinsin?`)) await dispatch(deleteApplication(application.id)); }

  return <div className="dashboard-page">
    <Link className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-indigo-600" to="/studio/workspaces"><ArrowLeft className="size-4" /> İş sahələrinə qayıt</Link>
    <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-bold uppercase tracking-[.18em] text-indigo-600">Dashboard Studio</p><h1 className="mt-2 text-3xl font-black text-slate-950">Sistemlərim</h1><p className="mt-2 max-w-2xl text-slate-500">Bu iş sahəsində ayrıca məlumat modeli, səhifələri, istifadəçiləri və giriş qaydaları olan sistemlər yaradın.</p></div><Button onClick={() => setCreating(true)}><Plus className="size-4" /> Yeni dashboard</Button></header>
    {status === "loading" && items.length === 0 ? <PageState type="loading" title="Sistemlər yüklənir" /> : status === "failed" && items.length === 0 ? <PageState type="error" title="Sistemlər alınmadı" description={error?.message} onAction={() => dispatch(fetchApplications(workspaceId))} actionLabel="Yenidən yoxla" /> : items.length === 0 ? <PageState type="empty" title="İlk dashboard sistemini yaradın" description="PowerPoint kimi səhifələri, cədvəlləri və əlaqələri qurmağa buradan başlayacaqsınız." actionLabel="Dashboard yarat" onAction={() => setCreating(true)} /> : <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{items.map((application) => <article className="dashboard-card group overflow-hidden" key={application.id}><button className="block w-full p-6 text-left" onClick={() => openStudio(application)} type="button"><div className="flex items-start justify-between"><span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white shadow-lg shadow-indigo-200"><LayoutDashboard className="size-6" /></span><ExternalLink className="size-4 text-slate-300 transition group-hover:text-indigo-600" /></div><h2 className="mt-5 text-xl font-bold text-slate-950">{application.name}</h2><p className="mt-1 text-sm text-slate-500">/{application.slug}</p><div className="mt-5 flex flex-wrap gap-2"><Badge>{application.panelMode === "MULTIPLE" ? "Çox panel" : "Tək panel"}</Badge><Badge icon={<ShieldCheck className="size-3" />}>{application.accessMode}</Badge><Badge>{application.status}</Badge></div></button><div className="flex items-center justify-between border-t border-slate-100 px-6 py-3"><span className="text-xs text-slate-400">v{application.version ?? 1}</span><Button aria-label="Sil" className="min-h-8 px-2 text-red-600" disabled={mutationStatus === "loading"} onClick={() => remove(application)} variant="ghost"><Trash2 className="size-4" /></Button></div></article>)}</section>}
    {creating && <ApplicationFormModal workspaceId={workspaceId} onClose={() => setCreating(false)} onCreated={(application) => { setCreating(false); openStudio(application); }} />}
  </div>;
}

function Badge({ children, icon }) { return <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">{icon}{children}</span>; }
export default ApplicationsPage;
