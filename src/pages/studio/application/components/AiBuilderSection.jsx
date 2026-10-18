import {
  Bot,
  CheckCircle2,
  Database,
  Eye,
  FileText,
  LoaderCircle,
  MessageSquarePlus,
  Send,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PageState } from "@/components/ui/PageState";
import { aiBuilderApi } from "@/services/api";
import { bootstrapBuilder } from "@/store/slices/builderSlice";
import { fetchApplication } from "@/store/slices/applicationsSlice";
import { SectionHeading } from "./DesignSection";

export function AiBuilderSection({ applicationId, builder, dispatch }) {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [sessions, setSessions] = useState([]);
  const [session, setSession] = useState(null);
  const [message, setMessage] = useState("");
  const [state, setState] = useState({ loading: true, sending: false, error: "", message: "" });
  const [confirmApply, setConfirmApply] = useState(null);

  const loadSession = useCallback(async (sessionId) => {
    const response = await aiBuilderApi.session(language, token, applicationId, sessionId);
    setSession(response.data.session);
    return response.data.session;
  }, [applicationId, language, token]);

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const response = await aiBuilderApi.sessions(language, token, applicationId);
      const next = response.data.sessions ?? [];
      setSessions(next);
      if (next[0]) await loadSession(next[0].id);
      else setSession(null);
      setState((current) => ({ ...current, loading: false }));
    } catch (error) {
      setState({ loading: false, sending: false, error: error.message, message: "" });
    }
  }, [applicationId, language, loadSession, token]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function createSession() {
    setState((current) => ({ ...current, loading: true, error: "", message: "" }));
    try {
      const response = await aiBuilderApi.createSession(language, token, applicationId);
      await load();
      await loadSession(response.data.session.id);
    } catch (error) {
      setState({ loading: false, sending: false, error: error.message, message: "" });
    }
  }

  async function send(event) {
    event.preventDefault();
    if (!session || !message.trim() || state.sending) return;
    const value = message.trim();
    setMessage("");
    setState((current) => ({ ...current, sending: true, error: "", message: "" }));
    try {
      await aiBuilderApi.sendMessage(language, token, applicationId, session.id, value);
      await loadSession(session.id);
      setState((current) => ({ ...current, sending: false }));
    } catch (error) {
      setMessage(value);
      setState({ loading: false, sending: false, error: error.message, message: "" });
    }
  }

  async function apply(plan) {
    if (!Number.isInteger(builder.draft?.revision)) {
      setState((current) => ({ ...current, error: "Draft revision tapılmadı.", message: "" }));
      return;
    }
    setConfirmApply(null);
    setState((current) => ({ ...current, loading: true, error: "", message: "" }));
    try {
      await aiBuilderApi.applyPlan(
        language,
        token,
        applicationId,
        session.id,
        plan.id,
        { expectedDraftRevision: builder.draft.revision },
      );
      await Promise.all([
        dispatch(bootstrapBuilder(applicationId)),
        dispatch(fetchApplication(applicationId)),
        loadSession(session.id),
      ]);
      setState({
        loading: false,
        sending: false,
        error: "",
        message: "AI planı draft-a tətbiq edildi. İndi önizləyə bilərsiniz; canlı yayım ayrıca təsdiq tələb edir.",
      });
    } catch (error) {
      setState({ loading: false, sending: false, error: error.message, message: "" });
    }
  }

  const activePlan = session?.plans?.find((plan) => plan.status === "DRAFT");

  return (
    <div>
      <SectionHeading
        eyebrow="SmartWeb Architect AI"
        title="Söhbətlə işlək sistem qurun"
        text="AI ehtiyacınızı suallarla dəqiqləşdirir, məlumat modeli və səhifə planı hazırlayır. Heç nə təsdiqiniz olmadan draft-a yazılmır və canlıya yayımlanmır."
      />

      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.message && <Notice>{state.message}</Notice>}

      {state.loading && !session ? (
        <div className="rounded-3xl border border-slate-200 bg-white">
          <PageState type="loading" title="AI söhbətləri yüklənir" />
        </div>
      ) : !session ? (
        <section className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-white to-indigo-50 p-8 text-center shadow-sm">
          <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200"><Sparkles className="size-7" /></span>
          <h3 className="mt-5 text-2xl font-black">İlk AI layihələndirməsini başladın</h3>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">Məsələn: “Xidmət komandası üçün müştəri, sifariş və tapşırıq idarəetmə sistemi qurmaq istəyirəm.”</p>
          <Button className="mt-6" onClick={createSession}><MessageSquarePlus className="size-4" /> Yeni söhbət</Button>
        </section>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <section className="flex min-h-[620px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <header className="flex items-center justify-between border-b border-slate-100 p-4">
              <div><p className="font-black">{session.title}</p><p className="text-xs text-slate-500">Yalnız SmartWeb daxilində sistem quruculuğu</p></div>
              <Button variant="secondary" onClick={createSession}><MessageSquarePlus className="size-4" /> Yeni</Button>
            </header>
            <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/70 p-5">
              {!session.messages.length && <Welcome />}
              {session.messages.map((item) => <Message key={item.id} message={item} />)}
              {state.sending && <div className="flex items-center gap-2 text-sm font-bold text-indigo-600"><LoaderCircle className="size-4 animate-spin" /> AI plan üzərində düşünür...</div>}
            </div>
            <form className="border-t border-slate-100 bg-white p-4" onSubmit={send}>
              <div className="flex items-end gap-3">
                <textarea
                  className="min-h-24 flex-1 resize-none rounded-2xl border border-slate-200 p-3 text-sm outline-none focus:border-indigo-400"
                  maxLength={8000}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Qurmaq istədiyiniz sistemi izah edin..."
                  value={message}
                />
                <Button disabled={!message.trim() || state.sending} type="submit"><Send className="size-4" /> Göndər</Button>
              </div>
            </form>
          </section>

          <aside className="space-y-4">
            <PlanCard
              builder={builder}
              onApply={setConfirmApply}
              onPreview={() => window.dispatchEvent(new Event("smartweb:open-preview"))}
              plan={activePlan ?? session.plans?.[0]}
            />
            {sessions.length > 1 && (
              <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-black uppercase tracking-[.14em] text-slate-400">Əvvəlki söhbətlər</p>
                <div className="mt-3 space-y-2">
                  {sessions.slice(0, 8).map((item) => <button className={`w-full rounded-xl border p-3 text-left text-sm ${item.id === session.id ? "border-indigo-300 bg-indigo-50" : "border-slate-100"}`} key={item.id} onClick={() => loadSession(item.id)} type="button"><strong className="block truncate">{item.title}</strong><span className="mt-1 block text-xs text-slate-500">{item._count.messages} mesaj</span></button>)}
                </div>
              </section>
            )}
          </aside>
        </div>
      )}
      {confirmApply && (
        <ConfirmDialog
          busy={state.loading}
          confirmLabel="Tətbiq et"
          danger={false}
          description="AI planındakı model və səhifələr layihənin draft versiyasına əlavə edilsin? Bu əməliyyat sistemi yayımlamayacaq."
          onClose={() => setConfirmApply(null)}
          onConfirm={() => apply(confirmApply)}
          title="AI planını tətbiq et"
        />
      )}
    </div>
  );
}

function Welcome() {
  return <div className="rounded-2xl border border-indigo-100 bg-white p-5 text-sm leading-6 text-slate-600"><strong className="block text-slate-950">Başlayaq.</strong>Sistemin nə üçün istifadə olunacağını, kimlərin istifadə edəcəyini və əsas iş axınını yazın. Mən çatmayan məlumatları suallarla dəqiqləşdirəcəyəm.</div>;
}

function Message({ message }) {
  const user = message.role === "USER";
  const Icon = user ? UserRound : Bot;
  return <div className={`flex gap-3 ${user ? "flex-row-reverse" : ""}`}><span className={`grid size-9 shrink-0 place-items-center rounded-xl ${user ? "bg-slate-900 text-white" : "bg-indigo-600 text-white"}`}><Icon className="size-4" /></span><div className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${user ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-700"}`}>{message.content}</div></div>;
}

function PlanCard({ plan, builder, onApply, onPreview }) {
  if (!plan) return <section className="rounded-3xl border border-dashed border-slate-300 bg-white p-6 text-center"><Bot className="mx-auto size-8 text-slate-300" /><h3 className="mt-3 font-black">Plan hələ hazır deyil</h3><p className="mt-2 text-sm leading-6 text-slate-500">AI sualları tamamladıqdan sonra burada model və səhifələrin önizləməsi görünəcək.</p></section>;
  const definition = plan.plan ?? {};
  const applied = plan.status === "APPLIED";
  return <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-[.14em] text-indigo-600">Strukturlaşdırılmış plan</p><h3 className="mt-1 text-lg font-black">{applied ? "Draft-a tətbiq edilib" : "Təsdiqinizi gözləyir"}</h3></div><span className={`rounded-full px-2.5 py-1 text-xs font-black ${applied ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{plan.status}</span></div>
    {plan.requirementsSummary && <p className="mt-3 text-sm leading-6 text-slate-600">{plan.requirementsSummary}</p>}
    <div className="mt-4 grid grid-cols-3 gap-3"><Metric icon={Database} label="Model" value={definition.models?.length ?? 0} /><Metric icon={FileText} label="Səhifə" value={definition.pages?.length ?? 0} /><Metric icon={Sparkles} label="Demo data" value={definition.demoRecords?.length ?? 0} /></div>
    <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
      {definition.models?.map((model) => <div className="rounded-xl bg-slate-50 p-3" key={model.key}><strong className="text-sm">{model.name}</strong><p className="mt-1 text-xs text-slate-500">{model.fields.length} sahə · {model.ownershipMode}</p></div>)}
      {definition.pages?.map((page) => <div className="rounded-xl border border-slate-100 p-3" key={page.key}><strong className="text-sm">{page.name}</strong><p className="mt-1 text-xs text-slate-500">{page.template} · /{page.slug}</p></div>)}
    </div>
    <div className="mt-5 flex flex-wrap gap-2">
      {!applied && <Button disabled={builder.draft?.revision !== plan.baseDraftRevision} onClick={() => onApply(plan)}><CheckCircle2 className="size-4" /> Draft-a tətbiq et</Button>}
      {applied && <Button variant="secondary" onClick={onPreview}><Eye className="size-4" /> Önizlə</Button>}
    </div>
    {!applied && builder.draft?.revision !== plan.baseDraftRevision && <p className="mt-3 text-xs font-bold text-rose-600">Draft plan hazırlandıqdan sonra dəyişib. Yeni plan yaradın.</p>}
    <p className="mt-4 text-xs leading-5 text-slate-500">AI heç vaxt avtomatik publish etmir. Canlı yayım yalnız “Önizləmə və yayım” bölməsində sizin ayrıca təsdiqinizlə edilir.</p>
  </section>;
}

function Metric({ icon: Icon, label, value }) {
  return <div className="rounded-2xl bg-indigo-50 p-3"><Icon className="size-4 text-indigo-600" /><p className="mt-2 text-xl font-black">{value}</p><p className="text-xs text-slate-500">{label}</p></div>;
}

function Notice({ children, tone = "success" }) {
  return <div className={`mb-5 rounded-xl border p-4 text-sm font-bold ${tone === "error" ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{children}</div>;
}
