import {
  Bot,
  CheckCircle2,
  KeyRound,
  Mail,
  PlugZap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { platformIntegrationsApi } from "@/services/api";
import { liveTypeStartsWith } from "@/utils/liveEvents";

const catalog = {
  OPENAI: { label: "OpenAI", description: "AI Builder planlaşdırma və tətbiq yaratma modeli.", icon: Bot },
  GROQ: { label: "Groq", description: "AI Builder üçün sürətli chat-completions provider-i.", icon: Bot },
  SMTP: { label: "SMTP", description: "Auth və sistem e-poçtlarının çatdırılması.", icon: Mail },
  RESEND: { label: "Resend", description: "Production transactional e-poçtlarının API ilə göndərilməsi.", icon: Mail },
  GOOGLE_OAUTH: { label: "Google OAuth", description: "Google hesabı ilə təhlükəsiz giriş.", icon: KeyRound },
};

const resendWebhookEndpoint = "/api/webhooks/email/resend";
const resendWebhookEvents = [
  "email.sent",
  "email.delivery_delayed",
  "email.delivered",
  "email.bounced",
  "email.complained",
  "email.suppressed",
  "email.failed",
];

export default function IntegrationsCenterPage() {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [items, setItems] = useState([]);
  const [kinds, setKinds] = useState(Object.keys(catalog));
  const [selected, setSelected] = useState("OPENAI");
  const [state, setState] = useState({ loading: true, error: "", message: "" });

  const reload = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const response = await platformIntegrationsApi.list(language, token);
      setItems(response.data.integrations ?? []);
      setKinds(response.data.supportedKinds ?? Object.keys(catalog));
      setState((current) => ({ ...current, loading: false }));
    } catch (error) {
      setState({ loading: false, error: error.message, message: "" });
    }
  }, [language, token]);

  useEffect(() => {
    const timer = window.setTimeout(() => void reload(), 0);
    return () => window.clearTimeout(timer);
  }, [reload]);

  useLiveDomainEvent(
    (event) => liveTypeStartsWith(event, "platform.integration."),
    () => {
      void reload();
    },
  );

  async function run(operation, message) {
    setState({ loading: true, error: "", message: "" });
    try {
      await operation();
      await reload();
      setState((current) => ({ ...current, message }));
    } catch (error) {
      await reload();
      setState({ loading: false, error: error.message, message: "" });
    }
  }

  const integration = items.find((item) => item.kind === selected);

  return (
    <div className="dashboard-page">
      <header className="mb-6 rounded-3xl border border-violet-100 bg-gradient-to-br from-white via-white to-violet-50 p-6 shadow-sm">
        <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[.18em] text-violet-600">
          <PlugZap className="size-4" /> Platform control plane
        </p>
        <h1 className="mt-2 text-3xl font-black text-slate-950">Sistem inteqrasiyaları</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Groq, OpenAI, SMTP, Resend və Google OAuth açarlarını Root səviyyəsində idarə edin. Secret dəyərlər şifrəli saxlanılır və heç vaxt geri qaytarılmır.
        </p>
      </header>

      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.message && <Notice>{state.message}</Notice>}

      {state.loading && !items.length ? (
        <div className="rounded-3xl border border-slate-200 bg-white">
          <PageState title="İnteqrasiyalar yüklənir" type="loading" />
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
          <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="px-2 text-xs font-black uppercase tracking-[.15em] text-slate-400">Provider reyestri</p>
            <div className="mt-3 space-y-2">
              {kinds.map((kind) => {
                const value = items.find((item) => item.kind === kind);
                const meta = catalog[kind] ?? { label: kind, description: "", icon: PlugZap };
                const Icon = meta.icon;
                return (
                  <button
                    className={`w-full rounded-2xl border p-4 text-left transition ${selected === kind ? "border-violet-300 bg-violet-50" : "border-slate-100 hover:border-violet-200"}`}
                    key={kind}
                    onClick={() => setSelected(kind)}
                    type="button"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-black"><Icon className="size-4" />{meta.label}</span>
                      <Status value={value?.status ?? "NOT_CONFIGURED"} />
                    </span>
                    <span className="mt-2 block text-xs leading-5 text-slate-500">{meta.description}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <IntegrationForm
            busy={state.loading}
            key={`${selected}:${integration?.version ?? 0}`}
            integration={integration}
            kind={selected}
            language={language}
            run={run}
            token={token}
          />
        </div>
      )}
    </div>
  );
}

function IntegrationForm({ busy, integration, kind, language, run, token }) {
  const [form, setForm] = useState(() => createForm(kind, integration));
  const credentials = useMemo(() => credentialPayload(kind, form), [kind, form]);
  const apiKeyConfigured = credentialConfigured(integration, "apiKey");
  const webhookSecretConfigured = credentialConfigured(integration, "webhookSecret");
  const resendActivationReady = kind !== "RESEND"
    || Boolean(integration?.lastValidatedAt && !integration.lastErrorCode);

  const save = () => run(
    () => platformIntegrationsApi.save(language, token, kind, {
      displayName: form.displayName,
      publicConfig: publicConfig(kind, form),
      ...(Object.keys(credentials).length ? { credentials } : {}),
      ...(integration ? { version: integration.version } : {}),
    }),
    `${catalog[kind]?.label ?? kind} konfiqurasiyası saxlanıldı.`,
  );

  return (
    <section aria-busy={busy} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-black">{catalog[kind]?.label ?? kind}</h2>
          {kind === "RESEND" && hasDetailedCredentialStatus(integration) ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <CredentialStatus label="API key" configured={apiKeyConfigured} />
              <CredentialStatus label="Webhook signing secret" configured={webhookSecretConfigured} />
            </div>
          ) : (
            <p className="mt-1 text-sm text-slate-500">
              {integration?.credentialMask
                ? `Secret konfiqurasiya olunub: ${integration.credentialMask}`
                : "Provider hələ tam konfiqurasiya edilməyib."}
            </p>
          )}
        </div>
        <Status value={integration?.status ?? "NOT_CONFIGURED"} />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Field label="Görünən ad" value={form.displayName} onChange={(value) => setForm({ ...form, displayName: value })} />
        {isAiKind(kind) && <>
          <Field label="Model" value={form.model} placeholder={kind === "GROQ" ? "llama-3.3-70b-versatile" : "gpt-5"} onChange={(value) => setForm({ ...form, model: value })} />
          <Field label="Workspace üçün günlük sorğu limiti" type="number" value={form.dailyRequestLimit} onChange={(value) => setForm({ ...form, dailyRequestLimit: value })} />
          <Field label="Maksimum çıxış tokeni" type="number" value={form.maxOutputTokens} onChange={(value) => setForm({ ...form, maxOutputTokens: value })} />
          <Field className="md:col-span-2" label={`${catalog[kind]?.label} API key`} type="password" value={form.apiKey} placeholder={integration?.credentialsConfigured ? "Dəyişmirsə boş saxlayın" : "API key daxil edin"} onChange={(value) => setForm({ ...form, apiKey: value })} />
          <TextArea label="Sistem təlimatı" value={form.instructions} onChange={(value) => setForm({ ...form, instructions: value })} />
        </>}
        {kind === "SMTP" && <>
          <Field label="SMTP host" value={form.host} onChange={(value) => setForm({ ...form, host: value })} />
          <Field label="Port" type="number" value={form.port} onChange={(value) => setForm({ ...form, port: value })} />
          <Field label="From ünvanı" value={form.from} onChange={(value) => setForm({ ...form, from: value })} />
          <Field label="İstifadəçi adı" value={form.username} placeholder={integration?.credentialsConfigured ? "Dəyişmirsə boş saxlayın" : ""} onChange={(value) => setForm({ ...form, username: value })} />
          <Field label="Şifrə" type="password" value={form.password} placeholder={integration?.credentialsConfigured ? "Dəyişmirsə boş saxlayın" : ""} onChange={(value) => setForm({ ...form, password: value })} />
          <div className="flex items-end gap-5 pb-2">
            <Check label="SSL/TLS" checked={form.secure} onChange={(value) => setForm({ ...form, secure: value })} />
            <Check label="STARTTLS tələb et" checked={form.requireTls} onChange={(value) => setForm({ ...form, requireTls: value })} />
          </div>
        </>}
        {kind === "RESEND" && <>
          <Field label="From" value={form.from} placeholder="SmartWeb &lt;no-reply@example.com&gt;" onChange={(value) => setForm({ ...form, from: value })} />
          <Field label="Reply-To (ixtiyari)" type="email" value={form.replyTo} placeholder="support@example.com" onChange={(value) => setForm({ ...form, replyTo: value })} />
          <Field
            className="md:col-span-2"
            label="Resend API key"
            type="password"
            value={form.apiKey}
            placeholder={apiKeyConfigured ? "Dəyişmirsə boş saxlayın" : "API key daxil edin"}
            onChange={(value) => setForm({ ...form, apiKey: value })}
          />
          <Field
            className="md:col-span-2"
            label="Webhook signing secret"
            type="password"
            value={form.webhookSecret}
            placeholder={webhookSecretConfigured ? "Dəyişmirsə boş saxlayın" : "Webhook secret daxil edin"}
            onChange={(value) => setForm({ ...form, webhookSecret: value })}
          />
          <Field
            className="md:col-span-2"
            label="Test alıcısı (saxlanılmır)"
            type="email"
            value={form.testRecipient}
            placeholder="recipient@example.com"
            onChange={(value) => setForm({ ...form, testRecipient: value })}
          />
          <p className="-mt-2 text-xs leading-5 text-amber-700 md:col-span-2">
            Test düyməsi bu ünvana real e-poçt göndərir. Uğurlu cavab yalnız Resend-in sorğunu qəbul etdiyini göstərir; mailbox-a çatdırılmaya zəmanət vermir.
          </p>
          <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm leading-6 text-slate-700 md:col-span-2">
            <p className="font-black text-slate-900">Resend webhook sazlaması</p>
            <p className="mt-1">
              Backend route:{" "}
              <code className="rounded bg-white px-1.5 py-1 font-mono text-xs text-sky-800">{resendWebhookEndpoint}</code>
            </p>
            <p className="mt-1 text-xs">
              Resend panelinə tam public HTTPS URL yazın: <code>https://API_DOMAIN{resendWebhookEndpoint}</code>.
              Lokalhost və yalnız nisbi route provider tərəfindən çağırıla bilməz.
            </p>
            <p className="mt-2">Resend panelində bu lifecycle event-lərinə abunə olun:</p>
            <ul className="mt-1 grid list-inside list-disc gap-x-4 text-xs font-semibold text-slate-600 sm:grid-cols-2">
              {resendWebhookEvents.map((eventName) => <li key={eventName}><code>{eventName}</code></li>)}
            </ul>
            <p className="mt-3 border-t border-sky-200 pt-3 text-xs">
              Production göndərişi üçün öz sending domain-inizi Resend-də əlavə edib SPF və DKIM qeydlərini təsdiqləyin.
              <code className="mx-1">onboarding@resend.dev</code> yalnız onboarding/test üçündür, production göndəricisi deyil.
            </p>
          </div>
        </>}
        {kind === "GOOGLE_OAUTH" && <>
          <Field label="Client ID" value={form.clientId} onChange={(value) => setForm({ ...form, clientId: value })} />
          <Field label="Client secret" type="password" value={form.clientSecret} placeholder={integration?.credentialsConfigured ? "Dəyişmirsə boş saxlayın" : ""} onChange={(value) => setForm({ ...form, clientSecret: value })} />
          <Field className="md:col-span-2" label="Backend callback URL" value={form.callbackUrl} onChange={(value) => setForm({ ...form, callbackUrl: value })} />
          <Field label="State TTL (saniyə)" type="number" value={form.stateTtlSeconds} onChange={(value) => setForm({ ...form, stateTtlSeconds: value })} />
        </>}
      </div>

      {integration?.lastValidatedAt && (
        <p className="mt-4 text-xs text-slate-500">
          Son test: {new Date(integration.lastValidatedAt).toLocaleString()}
          {integration.lastErrorCode ? ` · ${integration.lastErrorCode}` : " · uğurlu"}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <Button disabled={busy || stateInvalid(kind, form)} onClick={save}>Konfiqurasiyanı saxla</Button>
        {integration && kind === "RESEND" && (
          <Button
            disabled={busy || !form.testRecipient.trim()}
            variant="secondary"
            onClick={() => run(
              () => platformIntegrationsApi.test(language, token, kind, {
                version: integration.version,
                recipient: form.testRecipient.trim(),
              }),
              "Resend sorğunu qəbul etdi. Bu nəticə e-poçtun mailbox-a çatdırıldığı demək deyil.",
            )}
          >
            Real test e-poçtu göndər
          </Button>
        )}
        {integration && kind !== "RESEND" && <Button disabled={busy} variant="secondary" onClick={() => run(() => platformIntegrationsApi.test(language, token, kind, { version: integration.version }), "Bağlantı testi uğurla tamamlandı.")}>Bağlantını test et</Button>}
        {integration?.status !== "ACTIVE" && integration && <Button disabled={busy || !resendActivationReady} variant="secondary" onClick={() => run(() => platformIntegrationsApi.activate(language, token, kind, integration.version), "İnteqrasiya aktiv edildi.")}>Aktiv et</Button>}
        {integration?.status === "ACTIVE" && <Button disabled={busy} variant="secondary" onClick={() => run(() => platformIntegrationsApi.disable(language, token, kind, integration.version), "İnteqrasiya dayandırıldı.")}>Dayandır</Button>}
      </div>
      {kind === "RESEND" && integration?.status !== "ACTIVE" && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold leading-5 text-amber-800">
          Diqqət: Resend-i aktivləşdirmək hazırda aktiv olan SMTP/mail provider-i əvəz edir. Aktivləşdirmədən əvvəl son konfiqurasiya ilə real test e-poçtu uğurla qəbul edilməlidir.
        </p>
      )}
    </section>
  );
}

function createForm(kind, item) {
  const config = item?.publicConfig ?? {};
  const base = { displayName: item?.displayName ?? catalog[kind]?.label ?? kind };
  if (isAiKind(kind)) return { ...base, model: config.model ?? (kind === "GROQ" ? "llama-3.3-70b-versatile" : "gpt-5"), dailyRequestLimit: config.dailyRequestLimit ?? 100, maxOutputTokens: config.maxOutputTokens ?? 6000, instructions: config.instructions ?? "", apiKey: "" };
  if (kind === "SMTP") return { ...base, host: config.host ?? "", port: config.port ?? 587, from: config.from ?? "", secure: config.secure ?? false, requireTls: config.requireTls ?? true, username: "", password: "" };
  if (kind === "RESEND") return { ...base, from: config.from ?? "", replyTo: config.replyTo ?? "", apiKey: "", webhookSecret: "", testRecipient: "" };
  return { ...base, clientId: config.clientId ?? "", clientSecret: "", callbackUrl: config.callbackUrl ?? "", stateTtlSeconds: config.stateTtlSeconds ?? 600 };
}

function publicConfig(kind, form) {
  if (isAiKind(kind)) return { model: form.model, dailyRequestLimit: Number(form.dailyRequestLimit), maxOutputTokens: Number(form.maxOutputTokens), instructions: form.instructions };
  if (kind === "SMTP") return { host: form.host, port: Number(form.port), from: form.from, secure: form.secure, requireTls: form.requireTls };
  if (kind === "RESEND") return { from: form.from, ...(form.replyTo.trim() ? { replyTo: form.replyTo.trim() } : {}) };
  return { clientId: form.clientId, callbackUrl: form.callbackUrl, stateTtlSeconds: Number(form.stateTtlSeconds) };
}

function credentialPayload(kind, form) {
  const source = isAiKind(kind)
    ? { apiKey: form.apiKey }
    : kind === "SMTP"
      ? { username: form.username, password: form.password }
      : kind === "RESEND"
        ? { apiKey: form.apiKey, webhookSecret: form.webhookSecret }
        : { clientSecret: form.clientSecret };
  return Object.fromEntries(Object.entries(source).filter(([, value]) => value?.trim()));
}

function stateInvalid(kind, form) {
  if (!form.displayName.trim()) return true;
  if (isAiKind(kind)) return !form.model.trim();
  if (kind === "SMTP") return !form.host.trim() || !form.from.trim() || !Number(form.port);
  if (kind === "RESEND") return !form.from.trim();
  return !form.clientId.trim() || !form.callbackUrl.trim();
}

function hasDetailedCredentialStatus(integration) {
  return Array.isArray(integration?.configuredCredentialFields)
    || (integration?.credentialStatus && typeof integration.credentialStatus === "object");
}

function credentialConfigured(integration, field) {
  if (!integration) return false;
  if (integration.credentialStatus && typeof integration.credentialStatus === "object") {
    return Boolean(integration.credentialStatus[field]);
  }
  if (Array.isArray(integration.configuredCredentialFields)) {
    return integration.configuredCredentialFields.includes(field);
  }
  return Boolean(integration.credentialsConfigured);
}

function isAiKind(kind) {
  return kind === "OPENAI" || kind === "GROQ";
}

function Field({ label, onChange, className = "", ...props }) {
  return <label className={className}><span className="mb-1.5 block text-sm font-bold text-slate-700">{label}</span><input className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-violet-400" onChange={(event) => onChange(event.target.value)} {...props} /></label>;
}
function TextArea({ label, onChange, ...props }) {
  return <label className="md:col-span-2"><span className="mb-1.5 block text-sm font-bold text-slate-700">{label}</span><textarea className="min-h-28 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-violet-400" onChange={(event) => onChange(event.target.value)} {...props} /></label>;
}
function Check({ label, checked, onChange }) {
  return <label className="flex items-center gap-2 text-sm font-bold text-slate-700"><input checked={checked} onChange={(event) => onChange(event.target.checked)} type="checkbox" />{label}</label>;
}
function CredentialStatus({ label, configured }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${configured ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{label}: {configured ? "konfiqurasiya olunub" : "konfiqurasiya olunmayıb"}</span>;
}
function Status({ value }) {
  const positive = value === "ACTIVE";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-black ${positive ? "bg-emerald-50 text-emerald-700" : value === "ERROR" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}>{value}</span>;
}
function Notice({ children, tone = "success" }) {
  return <div className={`my-4 flex items-center gap-2 rounded-xl border p-3 text-sm font-bold ${tone === "error" ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{tone === "success" && <CheckCircle2 className="size-4" />}{children}</div>;
}
