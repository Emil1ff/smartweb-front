import { ArrowLeft, Database, Eye, LayoutDashboard, Rocket } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { publishingApi } from "@/services/api";
import { studioNavigation } from "../studioNavigation";

export function StudioChrome({ application, builder, section, children, onPublish }) {
  const navigate = useNavigate();
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const published = (application?.publishedVersion ?? 0) > 0 || builder.versions.length > 0;

  const openPreview = useCallback(async () => {
    const tab = window.open("about:blank", "_blank");
    setPreviewing(true);
    setPreviewError("");
    try {
      const response = await publishingApi.createPreview(language, token, application.id, { ttlSeconds: 300 });
      const path = response.data.previewToken.runtimePath;
      if (tab) tab.location.href = path;
      else window.location.href = path;
    } catch (error) {
      tab?.close();
      setPreviewError(error.message);
    } finally {
      setPreviewing(false);
    }
  }, [application.id, language, token]);

  useEffect(() => {
    const handler = () => openPreview();
    window.addEventListener("smartweb:open-preview", handler);
    return () => window.removeEventListener("smartweb:open-preview", handler);
  }, [openPreview]);

  return <div className="min-h-screen bg-slate-100 text-slate-950 lg:grid lg:grid-cols-[272px_1fr]">
    <aside className="hidden h-screen flex-col border-r border-slate-800 bg-slate-950 text-white lg:sticky lg:top-0 lg:flex">
      <div className="flex h-20 items-center gap-3 border-b border-white/10 px-5"><span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500"><Database className="size-5" /></span><div><p className="font-black">SmartWeb</p><p className="text-[10px] font-black uppercase tracking-[.2em] text-cyan-400">Builder Studio</p></div></div>
      <div className="m-4 rounded-2xl border border-white/10 bg-white/5 p-4"><p className="text-[10px] font-black uppercase tracking-[.18em] text-slate-500">Aktiv layihə</p><p className="mt-2 truncate font-black">{application?.name}</p><p className="mt-1 truncate text-xs text-slate-400">/{application?.slug}</p></div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-4">{studioNavigation.map(([key, label, Icon]) => <button className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-bold transition ${section === key ? "bg-indigo-500 text-white shadow-lg shadow-indigo-950/40" : "text-slate-300 hover:bg-white/8 hover:text-white"}`} key={key} onClick={() => navigate(`/studio/applications/${application.id}/${key}`)}><Icon className="size-4" />{label}</button>)}</nav>
      <button className="m-4 flex items-center gap-3 rounded-xl border border-white/10 p-3 text-sm font-bold text-slate-300 hover:bg-white/8" onClick={() => navigate("/studio/workspaces")}><ArrowLeft className="size-4" /> Layihələrə qayıt</button>
    </aside>
    <div className="min-w-0">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/92 backdrop-blur-xl"><div className="flex min-h-20 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-7"><div><p className="text-xs font-black uppercase tracking-[.18em] text-indigo-600">SmartWeb Studio</p><div className="mt-1 flex items-center gap-2"><h1 className="text-xl font-black">{application?.name}</h1><span className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-black text-slate-500">REV {builder.draft?.revision ?? 1}</span></div></div><div className="flex flex-wrap items-center gap-2"><Button disabled={previewing} variant="secondary" onClick={openPreview}><Eye className="size-4" /> {previewing ? "Hazırlanır..." : "Önizlə"}</Button>{published && <Button variant="secondary" onClick={() => window.open(`/app/${application.id}`, "_blank")}><LayoutDashboard className="size-4" /> Saytı aç</Button>}<Button onClick={onPublish}><Rocket className="size-4" /> Yayımla</Button></div></div>{previewError && <div className="border-t border-rose-100 bg-rose-50 px-7 py-2 text-xs font-bold text-rose-700">{previewError}</div>}<nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 lg:hidden">{studioNavigation.map(([key, label]) => <button className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold ${section === key ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"}`} key={key} onClick={() => navigate(`/studio/applications/${application.id}/${key}`)}>{label}</button>)}</nav></header>
      <main className="mx-auto max-w-[1600px] p-4 sm:p-7 lg:p-9">{children}</main>
    </div>
  </div>;
}
