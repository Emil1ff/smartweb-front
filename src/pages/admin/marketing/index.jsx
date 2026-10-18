import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  LoaderCircle,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { PageState } from "@/components/ui/PageState";
import { platformMarketingApi } from "@/services/api";

const locales = [
  ["az", "Azərbaycan"],
  ["en", "English"],
  ["ru", "Русский"],
];

export default function PlatformMarketingEditorPage() {
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const language = useSelector((state) => state.ui.language);
  const [page, setPage] = useState(null);
  const [locale, setLocale] = useState("az");
  const [draft, setDraft] = useState(null);
  const [status, setStatus] = useState("loading");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setStatus("loading");
    setError("");
    try {
      const response = await platformMarketingApi.adminPage(language, token);
      setPage(response.data);
      setDraft(structuredClone(response.data.translations?.[locale] ?? response.data.translations?.az));
      setStatus("ready");
    } catch (requestError) {
      setError(requestError.message);
      setStatus("failed");
    }
  }, [language, locale, token]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function changeLocale(nextLocale) {
    setLocale(nextLocale);
    setDraft(structuredClone(page?.translations?.[nextLocale] ?? page?.translations?.az));
    setNotice("");
  }

  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await platformMarketingApi.update(language, token, {
        locale,
        content: draft,
        expectedRevision: page.revision,
        isPublished: page.isPublished,
      });
      setPage(response.data);
      setDraft(structuredClone(response.data.translations[locale]));
      setNotice("Tanıtım səhifəsi yayıma hazır şəkildə saxlanıldı.");
    } catch (requestError) {
      setError(requestError.code === "PLATFORM_MARKETING_REVISION_CONFLICT" ? "Səhifə başqa pəncərədə dəyişdirilib. Yeniləyib təkrar yoxlayın." : requestError.message);
    } finally { setSaving(false); }
  }

  if (status === "loading") return <PageState type="loading" title="Tanıtım səhifəsi hazırlanır" />;
  if (status === "failed") return <PageState type="error" title="Tanıtım redaktoru açıla bilmədi" description={error} actionLabel="Yenidən yoxla" onAction={load} />;

  return (
    <div className="dashboard-page space-y-5">
      <header className="overflow-hidden rounded-[2rem] bg-slate-950 p-6 text-white shadow-xl sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-xs font-black uppercase tracking-[.18em] text-violet-300">Public experience</p>
            <h1 className="mt-2 text-3xl font-black sm:text-4xl">SmartWeb tanıtım saytı</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">Ana domenə gələn ziyarətçinin gördüyü səhifənin məzmununu dillər üzrə idarə edin. Dəyişikliklər public API vasitəsilə canlı sayta ötürülür.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 px-4 text-sm font-black hover:bg-white/10" target="_blank" to="/"><Eye className="size-4" /> Saytı aç <ArrowUpRight className="size-4" /></Link>
            <button className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 px-4 text-sm font-black hover:bg-white/10" onClick={load} type="button"><RotateCcw className="size-4" /> Yenilə</button>
          </div>
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="dashboard-surface h-max p-4 xl:sticky xl:top-24">
          <p className="px-2 text-[10px] font-black uppercase tracking-[.18em] text-slate-400">Məzmun dili</p>
          <div className="mt-3 grid gap-1.5">{locales.map(([code, label]) => <button className={`flex items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-bold ${locale === code ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"}`} key={code} onClick={() => changeLocale(code)} type="button"><span>{label}</span><small className="uppercase opacity-60">{code}</small></button>)}</div>
          <div className="mt-5 rounded-2xl bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2"><span className="text-xs font-bold text-slate-500">Public status</span><span className={`size-2 rounded-full ${page.isPublished ? "bg-emerald-500" : "bg-amber-500"}`} /></div>
            <label className="mt-3 flex cursor-pointer items-center gap-3 text-sm font-black text-slate-800"><input checked={page.isPublished} onChange={(event) => setPage({ ...page, isPublished: event.target.checked })} type="checkbox" /> Yayımlansın</label>
            <p className="mt-2 text-[11px] leading-5 text-slate-400">Revision {page.revision} · son dəyişiklik {formatDate(page.updatedAt)}</p>
          </div>
        </aside>

        <main className="space-y-4">
          {error && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">{error}</div>}
          {notice && <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-700"><CheckCircle2 className="size-4" />{notice}</div>}
          <EditorSection title="Brend və SEO" description="Brauzer başlığı, marka və yuxarı elan sətri.">
            <Field label="Səhifə başlığı" value={draft.meta.title} onChange={(value) => update(setDraft, ["meta", "title"], value)} />
            <Field label="SEO təsviri" value={draft.meta.description} onChange={(value) => update(setDraft, ["meta", "description"], value)} area wide />
            <Field label="Brend adı" value={draft.brand.name} onChange={(value) => update(setDraft, ["brand", "name"], value)} />
            <Field label="Brend alt yazısı" value={draft.brand.tagline} onChange={(value) => update(setDraft, ["brand", "tagline"], value)} />
            <Field label="Elan sətri" value={draft.announcement} onChange={(value) => update(setDraft, ["announcement"], value)} wide />
          </EditorSection>

          <EditorSection title="Hero bölməsi" description="Ziyarətçinin gördüyü əsas mesaj və CTA-lar.">
            {[["title", "Əsas başlıq"], ["accent", "Vurğulu sətir"], ["description", "Açıqlama"], ["primaryLabel", "Əsas CTA"], ["secondaryLabel", "İkinci CTA"], ["trustLabel", "Etibar sətri"]].map(([key, label]) => <Field area={key === "description"} key={key} label={label} value={draft.hero[key]} onChange={(value) => update(setDraft, ["hero", key], value)} wide={key === "description"} />)}
          </EditorSection>

          <RepeatableSection title="Naviqasiya" description="Header menyusundakı keçidlər." items={draft.navigation} onChange={(items) => update(setDraft, ["navigation"], items)} template={{ label: "Yeni keçid", href: "#section" }} fields={[["label", "Ad"], ["href", "Keçid"]]} />
          <ContentSectionEditor title="Problem bölməsi" section="proof" draft={draft} setDraft={setDraft} fields={[["title", "Başlıq"], ["description", "Açıqlama"]]} itemFields={[["title", "Kart başlığı"], ["description", "Kart açıqlaması"]]} template={{ icon: "clock", title: "Yeni problem", description: "Açıqlama" }} />
          <ContentSectionEditor title="İmkanlar" section="features" draft={draft} setDraft={setDraft} fields={[["title", "Başlıq"], ["description", "Açıqlama"]]} itemFields={[["title", "İmkan"], ["description", "Açıqlama"], ["badge", "Etiket"]]} template={{ icon: "layout", title: "Yeni imkan", description: "Açıqlama", badge: "Yeni" }} />
          <ContentSectionEditor title="İş axını" section="steps" draft={draft} setDraft={setDraft} fields={[["title", "Başlıq"]]} itemFields={[["title", "Addım"], ["description", "Açıqlama"]]} template={{ title: "Yeni addım", description: "Açıqlama" }} />
          <RepeatableSection title="İnteqrasiya adları" description="Landing üzərində göstərilən ekosistem." items={draft.integrations.items.map((value) => ({ value }))} onChange={(items) => update(setDraft, ["integrations", "items"], items.map((item) => item.value))} template={{ value: "Yeni inteqrasiya" }} fields={[["value", "Ad"]]} />
          <PricingEditor draft={draft} setDraft={setDraft} />
          <ContentSectionEditor title="İstifadəçi rəyləri" section="testimonials" draft={draft} setDraft={setDraft} fields={[["title", "Başlıq"]]} itemFields={[["quote", "Rəy"], ["name", "Ad"], ["role", "Vəzifə"]]} template={{ quote: "Yeni rəy", name: "Ad Soyad", role: "Vəzifə" }} />
          <ContentSectionEditor title="FAQ" section="faq" draft={draft} setDraft={setDraft} fields={[["title", "Başlıq"]]} itemFields={[["question", "Sual"], ["answer", "Cavab"]]} template={{ question: "Yeni sual", answer: "Cavab" }} />

          <EditorSection title="Final CTA və footer" description="Səhifənin bağlanış mesajları.">
            {[["title", "CTA başlığı"], ["description", "CTA açıqlaması"], ["primaryLabel", "Əsas CTA"], ["secondaryLabel", "İkinci CTA"]].map(([key, label]) => <Field key={key} label={label} value={draft.cta[key]} onChange={(value) => update(setDraft, ["cta", key], value)} wide={key === "description"} />)}
            <Field label="Footer açıqlaması" value={draft.footer.description} onChange={(value) => update(setDraft, ["footer", "description"], value)} area wide />
            <Field label="Copyright" value={draft.footer.copyright} onChange={(value) => update(setDraft, ["footer", "copyright"], value)} wide />
          </EditorSection>

          <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur">
            <span className="text-xs font-semibold text-slate-500">Saxlanılan dəyişikliklər public səhifədə dərhal görünəcək.</span>
            <button className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-black text-white shadow-lg shadow-indigo-200 disabled:opacity-60" disabled={saving} onClick={save} type="button">{saving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}{saving ? "Saxlanılır..." : "Dəyişiklikləri saxla"}</button>
          </div>
        </main>
      </div>
    </div>
  );
}

function EditorSection({ title, description, children }) {
  const [open, setOpen] = useState(true);
  return <section className="dashboard-surface overflow-hidden"><button className="flex w-full items-center justify-between gap-4 p-5 text-left" onClick={() => setOpen((value) => !value)} type="button"><span><b className="block text-lg text-slate-950">{title}</b><small className="mt-1 block text-xs text-slate-500">{description}</small></span>{open ? <ChevronUp className="size-5 text-slate-400" /> : <ChevronDown className="size-5 text-slate-400" />}</button>{open && <div className="grid gap-4 border-t border-slate-100 p-5 md:grid-cols-2">{children}</div>}</section>;
}

function Field({ label, value, onChange, area, wide }) {
  const Element = area ? "textarea" : "input";
  return <label className={`block ${wide ? "md:col-span-2" : ""}`}><span className="mb-2 block text-xs font-black text-slate-600">{label}</span><Element className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50" rows={area ? 3 : undefined} value={value ?? ""} onChange={(event) => onChange(event.target.value)} /></label>;
}

function RepeatableSection({ title, description, items, onChange, template, fields }) {
  return <EditorSection title={title} description={description}><div className="space-y-3 md:col-span-2">{items.map((item, index) => <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 md:grid-cols-[1fr_1fr_auto]" key={index}>{fields.map(([key, label]) => <Field key={key} label={label} value={item[key]} onChange={(value) => onChange(items.map((entry, itemIndex) => itemIndex === index ? { ...entry, [key]: value } : entry))} />)}<div className="flex items-end gap-1"><MoveButtons index={index} items={items} onChange={onChange} /><button className="grid size-11 place-items-center rounded-xl text-red-500 hover:bg-red-50" onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))} type="button"><Trash2 className="size-4" /></button></div></div>)}<button className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-dashed border-indigo-300 px-4 text-xs font-black text-indigo-600 hover:bg-indigo-50" onClick={() => onChange([...items, structuredClone(template)])} type="button"><Plus className="size-4" /> Yeni element</button></div></EditorSection>;
}

function ContentSectionEditor({ title, section, draft, setDraft, fields, itemFields, template }) {
  return <EditorSection title={title} description="Bölmənin başlığını və kartlarını idarə edin.">{fields.map(([key, label]) => <Field key={key} label={label} value={draft[section][key]} onChange={(value) => update(setDraft, [section, key], value)} wide />)}<div className="space-y-3 md:col-span-2">{draft[section].items.map((item, index) => <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 md:grid-cols-2" key={index}>{itemFields.map(([key, label]) => <Field area={key === "description" || key === "answer" || key === "quote"} key={key} label={label} value={item[key]} onChange={(value) => updateItem(setDraft, section, index, key, value)} wide={key === "description" || key === "answer" || key === "quote"} />)}<div className="flex justify-end gap-1 md:col-span-2"><MoveButtons index={index} items={draft[section].items} onChange={(items) => update(setDraft, [section, "items"], items)} /><button className="grid size-10 place-items-center rounded-xl text-red-500 hover:bg-red-50" onClick={() => update(setDraft, [section, "items"], draft[section].items.filter((_, itemIndex) => itemIndex !== index))} type="button"><Trash2 className="size-4" /></button></div></div>)}<button className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-dashed border-indigo-300 px-4 text-xs font-black text-indigo-600 hover:bg-indigo-50" onClick={() => update(setDraft, [section, "items"], [...draft[section].items, structuredClone(template)])} type="button"><Plus className="size-4" /> Yeni kart</button></div></EditorSection>;
}

function PricingEditor({ draft, setDraft }) {
  return <EditorSection title="Plan kartları" description="Landing səhifəsində görünən qiymət və üstünlüklər."><Field label="Başlıq" value={draft.pricing.title} onChange={(value) => update(setDraft, ["pricing", "title"], value)} wide /><div className="space-y-3 md:col-span-2">{draft.pricing.plans.map((plan, index) => <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 md:grid-cols-2" key={index}>{[["name", "Plan adı"], ["monthly", "Aylıq qiymət"], ["yearly", "İllik qiymət"], ["cta", "Düymə"]].map(([key, label]) => <Field key={key} label={label} value={plan[key]} onChange={(value) => updateItem(setDraft, "pricing", index, key, value, "plans")} />)}<Field label="Açıqlama" value={plan.description} onChange={(value) => updateItem(setDraft, "pricing", index, "description", value, "plans")} wide /><Field label="Üstünlüklər (hər sətirdə biri)" area wide value={plan.features.join("\n")} onChange={(value) => updateItem(setDraft, "pricing", index, "features", value.split("\n").filter(Boolean), "plans")} /><label className="flex items-center gap-2 text-xs font-black text-slate-600"><input checked={Boolean(plan.featured)} onChange={(event) => updateItem(setDraft, "pricing", index, "featured", event.target.checked, "plans")} type="checkbox" /> Seçilmiş plan</label></div>)}</div></EditorSection>;
}

function MoveButtons({ index, items, onChange }) {
  function move(direction) { const next = [...items]; const target = index + direction; if (target < 0 || target >= next.length) return; [next[index], next[target]] = [next[target], next[index]]; onChange(next); }
  return <><button className="grid size-10 place-items-center rounded-xl text-slate-500 hover:bg-white" disabled={index === 0} onClick={() => move(-1)} type="button"><ChevronUp className="size-4" /></button><button className="grid size-10 place-items-center rounded-xl text-slate-500 hover:bg-white" disabled={index === items.length - 1} onClick={() => move(1)} type="button"><ChevronDown className="size-4" /></button></>;
}

function update(setter, path, value) { setter((current) => { const next = structuredClone(current); let target = next; path.slice(0, -1).forEach((key) => { target = target[key]; }); target[path.at(-1)] = value; return next; }); }
function updateItem(setter, section, index, key, value, collection = "items") { setter((current) => { const next = structuredClone(current); next[section][collection][index][key] = value; return next; }); }
function formatDate(value) { return value ? new Intl.DateTimeFormat("az-AZ", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value)) : "—"; }
