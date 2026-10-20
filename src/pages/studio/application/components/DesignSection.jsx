import { Check, Sparkles, Sun } from "lucide-react";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { Button } from "@/components/ui/Button";
import { applicationLifecycle } from "@/features/applicationLifecycle/applicationLifecyclePolicy";
import { updateApplication } from "@/store/slices/applicationsSlice";

const themes = [
  { key: "smart-light", name: "Smart Dashboard 01", description: "Təmiz, sürətli və məlumat yönümlü açıq dashboard.", primary: "#4f46e5", background: "#f8fafc", icon: Sun },
];

export function DesignSection({ application }) {
  const dispatch = useDispatch();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState("");

  async function selectTheme(key) {
    if (key === application.themeKey) return;
    setSaving(key);
    setMessage("");
    const result = await dispatch(updateApplication({ applicationId: application.id, input: { themeKey: key, version: applicationLifecycle(application).version } }));
    setSaving("");
    setMessage(result.type.endsWith("/rejected") ? result.payload?.message ?? "Dizayn seçilmədi." : "Dizayn layihəyə tətbiq edildi.");
  }

  return <div><SectionHeading eyebrow="Design system" title="Dashboard dizaynı" text="Saytınızın vizual sistemini seçin. Şablonun rəngləri və komponent görünüşü preview və canlı saytda eyni işləyəcək." /><div className="grid gap-5 xl:grid-cols-2">{themes.map((theme) => { const active = application.themeKey === theme.key; const Icon = theme.icon; return <article className={`overflow-hidden rounded-3xl border bg-white shadow-sm transition ${active ? "border-indigo-400 ring-4 ring-indigo-100" : "border-slate-200 hover:-translate-y-1 hover:shadow-xl"}`} key={theme.key}><div className="relative h-64 overflow-hidden p-5" style={{ background: theme.background }}><div className="grid h-full grid-cols-[76px_1fr] overflow-hidden rounded-2xl border border-white/15 bg-white shadow-xl"><aside className="p-3" style={{ background: theme.key === "midnight" ? "#0f172a" : "#111827" }}><div className="size-8 rounded-lg" style={{ background: theme.primary }} /><div className="mt-5 space-y-2">{[1,2,3,4].map((item) => <div className="h-2 rounded bg-white/15" key={item} />)}</div></aside><main className="p-4" style={{ background: theme.background }}><div className="flex items-center justify-between"><div className="h-3 w-24 rounded bg-slate-300/60" /><div className="size-6 rounded-full" style={{ background: theme.primary }} /></div><div className="mt-5 grid grid-cols-3 gap-2">{[1,2,3].map((item) => <div className="h-14 rounded-lg bg-white p-2 shadow-sm" key={item}><div className="h-2 w-8 rounded bg-slate-200" /><div className="mt-2 h-3 w-12 rounded" style={{ background: theme.primary }} /></div>)}</div><div className="mt-3 h-24 rounded-lg bg-white p-3 shadow-sm"><div className="flex h-full items-end gap-2">{[42,68,35,83,56,74].map((height, index) => <span className="flex-1 rounded-t" key={index} style={{ background: theme.primary, height: `${height}%` }} />)}</div></div></main></div><span className="absolute right-8 top-8 grid size-10 place-items-center rounded-xl bg-white shadow"><Icon className="size-5" style={{ color: theme.primary }} /></span></div><div className="flex items-center justify-between gap-4 border-t border-slate-200 p-5"><div><div className="flex items-center gap-2"><h3 className="font-black">{theme.name}</h3>{theme.key === "smart-light" && <span className="rounded-md bg-indigo-50 px-2 py-1 text-[10px] font-black text-indigo-600">TÖVSİYƏ</span>}</div><p className="mt-1 text-sm text-slate-500">{theme.description}</p></div><Button disabled={active || saving === theme.key} variant={active ? "secondary" : "primary"} onClick={() => selectTheme(theme.key)}>{active ? <><Check className="size-4" /> Seçilib</> : saving === theme.key ? "Tətbiq edilir..." : "Seç"}</Button></div></article>; })}</div>{message && <p className="mt-5 rounded-xl bg-white p-4 text-sm font-bold text-slate-600 shadow-sm">{message}</p>}<section className="mt-7 rounded-3xl border border-dashed border-slate-300 bg-white/60 p-7 text-center"><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><Sparkles className="size-5" /></span><h3 className="mt-4 font-black">Yeni dizaynlar üçün hazır arxitektura</h3><p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">Növbəti dashboard dizaynları eyni token müqaviləsi ilə əlavə ediləcək; səhifə və məlumatlar dəyişmədən yalnız görünüş yenilənəcək.</p></section></div>;
}

export function SectionHeading({ eyebrow, title, text, actions }) { return <header className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-[.2em] text-indigo-600">{eyebrow}</p><h2 className="mt-2 text-3xl font-black tracking-tight">{title}</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">{text}</p></div><div className="flex gap-2">{actions}</div></header>; }
