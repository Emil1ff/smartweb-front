import { Check, Copy, ExternalLink, Globe2, LoaderCircle, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { applicationsApi } from "@/services/api";
import { publicApplicationUrl } from "@/utils/publicSiteUrl";
import {
  DOMAIN_ACTIONS,
  hasDomainAction,
  suspensionDetails,
} from "@/features/applicationLifecycle/applicationLifecyclePolicy";

const PLAN_CODES = new Set(["CUSTOM_DOMAIN_PLAN_REQUIRED", "CUSTOM_DOMAIN_LIMIT_REACHED"]);

export function DomainsSection({ application, liveTick = 0 }) {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [domains, setDomains] = useState([]);
  const [routing, setRouting] = useState(null);
  const [hostname, setHostname] = useState("");
  const [challenge, setChallenge] = useState(null);
  const [confirmRemove, setConfirmRemove] = useState(null);
  const loadSequence = useRef(0);
  const [state, setState] = useState({ loading: true, error: "", code: "", message: "" });
  const billingHref = "/studio/plans";
  const showPlanUpgrade =
    PLAN_CODES.has(state.code) || /plan|limit/i.test(state.error || "");

  const load = useCallback(async (signal) => {
    const sequence = ++loadSequence.current;
    setState((current) => ({
      ...current,
      loading: true,
      error: "",
      code: "",
    }));
    try {
      const response = await applicationsApi.domains(
        language,
        token,
        application.id,
        signal,
      );
      if (sequence !== loadSequence.current) return;
      setDomains(response.data.domains ?? []);
      setRouting(response.data.routing ?? null);
      setState((current) => ({ ...current, loading: false, error: "", code: "" }));
    } catch (error) {
      if (signal?.aborted || sequence !== loadSequence.current) return;
      setDomains([]);
      setRouting(null);
      setState({ loading: false, error: error.message, code: error.code ?? "", message: "" });
    }
  }, [application.id, language, token]);
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(controller.signal), 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load, liveTick]);

  async function run(operation, success) {
    setState({ loading: true, error: "", code: "", message: "" });
    try {
      const response = await operation();
      if (response.data?.verification) setChallenge(response.data.verification);
      await load();
      setState({ loading: false, error: "", code: "", message: success });
      return response;
    } catch (error) {
      if (error.code === "DOMAIN_VERSION_CONFLICT") await load();
      if ([401, 403].includes(error.status)) {
        setDomains([]);
        setRouting(null);
      }
      setState({ loading: false, error: error.message, code: error.code ?? "", message: "" });
      return null;
    }
  }

  async function create() {
    const value = hostname.trim();
    if (!value) return;
    const result = await run(
      () => applicationsApi.createDomain(language, token, application.id, { hostname: value }),
      "Domen iddia edildi. Aşağıdakı TXT və CNAME qeydlərini DNS provayderinizdə yaradın.",
    );
    if (result) setHostname("");
  }

  const hasPrimaryCustom = domains.some(
    (domain) => domain.type === "CUSTOM" && domain.status === "ACTIVE" && domain.isPrimary,
  );

  return (
    <div>
      <header className="mb-6">
        <p className="text-xs font-black uppercase tracking-[.18em] text-indigo-600">Domen və yayım ünvanı</p>
        <h1 className="mt-2 text-3xl font-black">Saytınızı öz domeninizdə açın</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
          Platforma ünvanı həmişə təhlükəsiz fallback kimi qalır. Xüsusi domen DNS ilə təsdiqləndikdən sonra primary edilə bilər;
          primary custom domen seçildikdə platforma subdomain canonical ünvana yönləndirilir.
        </p>
      </header>
      {state.error && (
        <div className="mb-4 rounded-xl bg-rose-50 p-4 text-sm font-bold text-rose-700">
          {state.error}
          {showPlanUpgrade && (
            <Link className="ml-2 underline" to={billingHref}>
              Planlara bax
            </Link>
          )}
        </div>
      )}
      {state.message && <p className="mb-4 rounded-xl bg-emerald-50 p-4 text-sm font-bold text-emerald-700">{state.message}</p>}

      <section className="grid gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:grid-cols-[1fr_360px]">
        <div>
          <h2 className="text-lg font-black">Yeni xüsusi domen</h2>
          <p className="mt-1 text-sm text-slate-500">Məsələn: portal.sirket.az. http:// və yol yazmayın.</p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-slate-600">
            <li>Domeni iddia edin — birdəfəlik TXT dəyəri göstərilir.</li>
            <li>TXT ownership və CNAME/ALIAS routing qeydlərini DNS-ə əlavə edin.</li>
            <li>DNS-i yoxlayın; ACTIVE olduqdan sonra Primary edin.</li>
          </ol>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-indigo-400"
              onChange={(event) => setHostname(event.target.value)}
              placeholder="portal.example.com"
              value={hostname}
            />
            <Button disabled={state.loading || !hostname.trim()} onClick={create}>
              {state.loading ? <LoaderCircle className="size-4 animate-spin" /> : <Globe2 className="size-4" />} Domeni qoş
            </Button>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Limit və ya plan uyğunsuzluğu üçün{" "}
            <Link className="font-bold text-indigo-600 underline" to={billingHref}>
              planı yeniləyin
            </Link>
            .
          </p>
        </div>
        <div className="rounded-2xl bg-slate-950 p-4 text-white">
          <p className="text-xs font-black uppercase tracking-[.14em] text-cyan-300">Routing target</p>
          <p className="mt-2 break-all font-mono text-sm">{routing?.target ?? "Yüklənir..."}</p>
          <p className="mt-2 text-xs leading-5 text-slate-400">
            Subdomain üçün CNAME, əsas domen üçün ALIAS/ANAME və ya CNAME flattening istifadə edin.
          </p>
        </div>
      </section>

      {challenge && <DnsChallenge challenge={challenge} onClose={() => setChallenge(null)} />}

      <section className="mt-5 grid gap-4 lg:grid-cols-2">
        {domains.map((domain) => (
          <DomainCard
            siteSlug={application.slug}
            key={domain.id}
            busy={state.loading}
            domain={domain}
            hasPrimaryCustom={hasPrimaryCustom}
            routingTarget={routing?.target}
            onPrimary={() =>
              run(
                () =>
                  applicationsApi.updateDomain(language, token, application.id, domain.id, {
                    version: domain.version,
                    isPrimary: true,
                  }),
                "Primary domen dəyişdirildi.",
              )
            }
            onRemove={() => setConfirmRemove(domain)}
            onRotate={() =>
              run(
                () =>
                  applicationsApi.rotateDomainChallenge(language, token, application.id, domain.id, {
                    version: domain.version,
                  }),
                "Yeni birdəfəlik DNS challenge yaradıldı.",
              )
            }
            onVerify={() =>
              run(
                () =>
                  applicationsApi.verifyDomain(language, token, application.id, domain.id, {
                    version: domain.version,
                  }),
                "DNS təsdiqləndi; domen aktivdir, TLS sertifikatı hazırlanır.",
              )
            }
          />
        ))}
      </section>
      {confirmRemove && (
        <ConfirmDialog
          busy={state.loading}
          confirmLabel="Sil"
          description={`${confirmRemove.hostname} domeni silinsin?`}
          onClose={() => setConfirmRemove(null)}
          onConfirm={async () => {
            const result = await run(
              () =>
                applicationsApi.removeDomain(
                  language,
                  token,
                  application.id,
                  confirmRemove.id,
                  { version: confirmRemove.version },
                ),
              "Xüsusi domen silindi; platforma fallback qorundu.",
            );
            if (result) setConfirmRemove(null);
          }}
          title="Domeni sil"
        />
      )}
    </div>
  );
}

function DomainCard({
  siteSlug,
  domain,
  busy,
  routingTarget,
  hasPrimaryCustom,
  onVerify,
  onRotate,
  onPrimary,
  onRemove,
}) {
  const custom = domain.type === "CUSTOM";
  const pending =
    custom &&
    ["PENDING_VERIFICATION", "VERIFICATION_FAILED", "VERIFIED"].includes(
      domain.status,
    );
  const canVerify = hasDomainAction(domain, DOMAIN_ACTIONS.VERIFY);
  const canRotate = hasDomainAction(domain, DOMAIN_ACTIONS.ROTATE_CHALLENGE);
  const canSetPrimary =
    custom &&
    domain.status === "ACTIVE" &&
    !domain.isPrimary &&
    hasDomainAction(domain, DOMAIN_ACTIONS.UPDATE);
  const canRemove = hasDomainAction(domain, DOMAIN_ACTIONS.REMOVE);
  const suspension = suspensionDetails(domain);

  return (
    <article
      className={`rounded-3xl border bg-white p-5 shadow-sm ${
        domain.isPrimary ? "border-indigo-300 ring-2 ring-indigo-50" : "border-slate-200"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-11 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
          {domain.status === "ACTIVE" ? <ShieldCheck className="size-5" /> : <Globe2 className="size-5" />}
        </span>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-black ${
            domain.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
          }`}
        >
          {domain.status}
        </span>
      </div>
      <h2 className="mt-4 break-all text-lg font-black">{domain.hostname}</h2>
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        <span className="rounded-lg bg-slate-100 px-2 py-1">{domain.type}</span>
        <span className="rounded-lg bg-slate-100 px-2 py-1">TLS {domain.tlsStatus}</span>
        {domain.isPrimary && (
          <span className="rounded-lg bg-indigo-50 px-2 py-1 font-bold text-indigo-700">PRIMARY</span>
        )}
        {!domain.isPrimary && domain.redirectToPrimary && (
          <span className="rounded-lg bg-slate-100 px-2 py-1 font-bold text-slate-600">→ PRIMARY</span>
        )}
        {domain.type === "PLATFORM" && hasPrimaryCustom && (
          <span className="rounded-lg bg-amber-50 px-2 py-1 font-bold text-amber-700">Redirect aktiv</span>
        )}
      </div>
      {(suspension.source || suspension.reasonCode) && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <p className="font-black">Suspension səbəbi</p>
          <p className="mt-1">
            {suspension.source || "UNKNOWN"}
            {suspension.reasonCode
              ? ` · ${suspension.reasonCode}`
              : ""}
          </p>
          {suspension.statusBeforeSuspension && (
            <p className="mt-1 text-amber-700">
              Əvvəlki status: {suspension.statusBeforeSuspension}
            </p>
          )}
        </div>
      )}

      {pending && (
        <ol className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
          <li>
            <span className="font-bold text-slate-800">1. Ownership TXT</span>
            <p className="mt-1 break-all font-mono text-xs">
              {domain.verificationRecordName || `_smartweb-verification.${domain.hostname}`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Dəyər yalnız iddia/challenge zamanı göstərilir; itirilibsə Challenge yeniləyin.
            </p>
          </li>
          <li>
            <span className="font-bold text-slate-800">2. Routing CNAME/ALIAS</span>
            <p className="mt-1 break-all font-mono text-xs">{routingTarget || "domains.smartweb.app"}</p>
          </li>
          <li>
            <span className="font-bold text-slate-800">3. DNS-i yoxla</span>
            <p className="mt-1 text-xs text-slate-500">Təsdiqdən sonra status ACTIVE olur; TLS edge tərəfindən hazırlanır.</p>
          </li>
        </ol>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {(canVerify || canRotate) && (
          <>
            {canVerify && (
            <Button disabled={busy} onClick={onVerify}>
              DNS-i yoxla
            </Button>
            )}
            {canRotate && (
            <Button disabled={busy} onClick={onRotate} variant="secondary">
              <RefreshCw className="size-4" /> Challenge yenilə
            </Button>
            )}
          </>
        )}
        {canSetPrimary && (
          <Button disabled={busy} onClick={onPrimary}>
            Primary et
          </Button>
        )}
        {custom && canRemove && (
          <Button className="text-rose-600" disabled={busy} onClick={onRemove} variant="ghost">
            <Trash2 className="size-4" /> Sil
          </Button>
        )}
        {domain.status === "ACTIVE" && (
          <a
            className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-bold text-slate-600"
            href={publicApplicationUrl(siteSlug, domain.hostname)}
            rel="noreferrer"
            target="_blank"
          >
            Aç <ExternalLink className="size-4" />
          </a>
        )}
      </div>
    </article>
  );
}

function DnsChallenge({ challenge, onClose }) {
  return (
    <section className="mt-5 rounded-3xl border border-cyan-200 bg-cyan-50 p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[.15em] text-cyan-700">Birdəfəlik DNS məlumatı</p>
          <h2 className="mt-1 text-lg font-black">Bu dəyərləri indi saxlayın</h2>
          <p className="mt-1 text-sm text-slate-600">
            Təhlükəsizlik üçün TXT token sonradan API-dən yenidən qaytarılmır. Aşağıdakı addımları DNS panelində tamamlayın,
            sonra kartda &quot;DNS-i yoxla&quot; basın.
          </p>
        </div>
        <button className="text-sm font-bold text-slate-500" onClick={onClose} type="button">
          Bağla
        </button>
      </div>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm font-bold text-slate-700">
        <li>Ownership TXT qeydini əlavə edin</li>
        <li>Routing CNAME/ALIAS qeydini əlavə edin</li>
        <li>Propagasiyadan sonra DNS-i yoxlayın</li>
      </ol>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <DnsRow label="1. Ownership TXT adı" value={challenge.ownership.name} />
        <DnsRow label="1. Ownership TXT dəyəri" value={challenge.ownership.value} />
        <DnsRow label="2. Routing CNAME adı" value={challenge.routing.name} />
        <DnsRow label="2. Routing CNAME dəyəri" value={challenge.routing.value} />
      </div>
    </section>
  );
}

function DnsRow({ label, value }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-xl border border-cyan-100 bg-white p-3">
      <p className="text-xs font-bold text-slate-500">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all text-xs font-bold">{value}</code>
        <button
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100"
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          }}
          type="button"
        >
          {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
        </button>
      </div>
    </div>
  );
}
