import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ImageIcon,
  Mail,
  Menu,
  Quote,
  UserRound,
  X,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  landingPageHref,
  landingAssetUrl,
  landingSectionId,
  safeLandingImage,
} from "@/features/landing/landingComponents";

export function LandingRenderer({
  application,
  components = [],
  device = "desktop",
  landing,
  page,
  pageHref = (slug) => `/${slug}`,
  pages = [],
  onSubmit,
  onAction,
  authHref,
  language = "az",
}) {
  const theme = landing?.settings?.theme ?? {};
  const visible = components
    .filter((component) => !component.grid?.[device]?.hidden)
    .sort(componentOrder);
  const isTexnoLand = visible.some(
    (component) => component.config?.variant === "TEXNOLAND",
  );
  const fontClass =
    theme.fontFamily === "CLASSIC"
      ? "font-serif"
      : theme.fontFamily === "ROUNDED"
        ? "font-sans tracking-wide"
        : "font-sans";

  return (
    <div
      className={`min-h-full overflow-hidden text-slate-950 ${fontClass} ${
        isTexnoLand ? "selection:bg-orange-200" : ""
      }`}
      style={{
        "--landing-primary":
          theme.primaryColor ?? (isTexnoLand ? "#f97316" : "#4f46e5"),
        "--landing-accent":
          theme.accentColor ?? (isTexnoLand ? "#ef4444" : "#06b6d4"),
        "--landing-bg": theme.backgroundColor ?? "#f8fafc",
        "--landing-surface": theme.surfaceColor ?? "#ffffff",
        backgroundColor: "var(--landing-bg)",
        scrollBehavior: "smooth",
      }}
    >
      {visible.length ? (
        visible.map((component) => (
          <div
            id={landingSectionId(component)}
            key={component.id ?? component.key}
            style={{ scrollMarginTop: "6rem" }}
          >
            <LandingComponent
              application={application}
              component={component}
              landing={landing}
              page={page}
              pageHref={pageHref}
              pages={pages}
              onSubmit={onSubmit}
              onAction={onAction}
              authHref={authHref}
              language={language}
            />
          </div>
        ))
      ) : (
        <LandingEmpty language={language} page={page} />
      )}
    </div>
  );
}

export function LandingComponent({
  application,
  component,
  landing,
  pageHref = (slug) => `/${slug}`,
  pages = [],
  onSubmit,
  onAction,
  authHref,
  language = "az",
}) {
  const config = component.config ?? {};
  const navigation = {
    authHref,
    pageHref,
    pages,
    componentKey: component.key,
    onAction,
    language,
  };
  const media = { applicationId: application?.id, language };
  if (component.type === "NAVBAR")
    return (
      <LandingNavbar
        application={application}
        config={config}
        fixed={landing?.settings?.navigationBehavior === "FIXED"}
        navigation={navigation}
        media={media}
      />
    );
  if (component.type === "HERO")
    return <LandingHero config={config} navigation={navigation} media={media} />;
  if (component.type === "TEXT") return <LandingText config={config} />;
  if (component.type === "IMAGE")
    return (
      <LandingImage
        config={config}
        language={language}
        media={media}
        navigation={navigation}
      />
    );
  if (component.type === "CTA")
    return <LandingCta config={config} navigation={navigation} />;
  if (component.type === "FEATURES")
    return <LandingFeatures config={config} />;
  if (component.type === "FAQ") return <LandingFaq config={config} />;
  if (component.type === "TESTIMONIALS")
    return <LandingTestimonials config={config} media={media} />;
  if (component.type === "CONTACT_FORM")
    return (
      <LandingContactForm
        componentKey={component.key}
        config={config}
        language={language}
        onSubmit={onSubmit}
      />
    );
  if (component.type === "FOOTER")
    return (
      <LandingFooter
        application={application}
        config={config}
        language={language}
        navigation={navigation}
        showPoweredBy={landing?.settings?.showPoweredBy !== false}
      />
    );
  return null;
}

function LandingNavbar({ application, config, fixed, navigation, media }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const logo = mediaSource(config.logoAssetId, config.logoUrl, media);
  return (
    <header
      className={`relative z-30 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xl sm:px-7 ${
        fixed ? "sticky top-0" : ""
      }`}
    >
      <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {logo ? (
            <img
              alt={config.logoAlt || ""}
              className="size-10 rounded-xl object-contain"
              src={logo}
            />
          ) : (
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--landing-primary)] font-black text-white">
              {(config.brandName ?? application?.name ?? "S")[0]}
            </span>
          )}
          <span className="truncate font-black">
            {config.brandName ?? application?.name}
          </span>
        </div>
        <button
          aria-expanded={open}
          aria-label={t("runtime.landingRenderer.toggleNav", {
            lng: navigation.language,
          })}
          className="grid size-10 place-items-center rounded-xl border border-slate-200 md:hidden"
          onClick={() => setOpen((value) => !value)}
          type="button"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
        <nav
          aria-label={t("runtime.landingRenderer.mainNav", {
            lng: navigation.language,
          })}
          className={`${open ? "flex" : "hidden"} absolute inset-x-5 top-[72px] flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl md:static md:flex md:flex-row md:items-center md:border-0 md:p-0 md:shadow-none`}
        >
          {array(config.items).map((action, index) => (
            <LandingAction
              action={action}
              className="rounded-lg px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-950"
              key={`${action.targetPageId}-${index}`}
              navigation={navigation}
            />
          ))}
          {config.action && (
            <LandingAction
              action={config.action}
              className="rounded-xl bg-[var(--landing-primary)] px-4 py-2.5 text-center text-sm font-black text-white"
              navigation={navigation}
            />
          )}
        </nav>
      </div>
    </header>
  );
}

function LandingHero({ config, navigation, media }) {
  const image = mediaSource(config.imageAssetId, config.imageUrl, media);
  const centered = config.alignment === "CENTER";
  const right = config.alignment === "RIGHT";
  return (
    <section className="relative overflow-hidden bg-slate-950 px-5 py-20 text-white sm:px-7 lg:py-28">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(6,182,212,.2),transparent_30%),radial-gradient(circle_at_15%_80%,rgba(79,70,229,.3),transparent_35%)]" />
      <div
        className={`relative mx-auto grid max-w-7xl items-center gap-12 ${
          image ? "lg:grid-cols-[1.05fr_.95fr]" : ""
        }`}
      >
        <div
          className={`${centered ? "mx-auto max-w-4xl text-center" : ""} ${
            right ? "ml-auto max-w-4xl text-right" : ""
          }`}
        >
          {config.eyebrow && (
            <p className="text-xs font-black uppercase tracking-[.24em] text-cyan-300">
              {config.eyebrow}
            </p>
          )}
          <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl lg:text-7xl">
            {config.title}
          </h1>
          {config.description && (
            <p
              className={`mt-6 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg ${
                centered ? "mx-auto" : right ? "ml-auto" : ""
              }`}
            >
              {config.description}
            </p>
          )}
          <div
            className={`mt-8 flex flex-wrap gap-3 ${
              centered ? "justify-center" : right ? "justify-end" : ""
            }`}
          >
            {config.primaryAction && (
              <LandingAction
                action={config.primaryAction}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--landing-primary)] px-5 text-sm font-black text-white"
                navigation={navigation}
              />
            )}
            {config.secondaryAction && (
              <LandingAction
                action={config.secondaryAction}
                className="inline-flex min-h-12 items-center rounded-xl border border-white/20 px-5 text-sm font-black text-white"
                navigation={navigation}
              />
            )}
          </div>
        </div>
        {image && (
          <img
            alt={config.imageAlt || ""}
            className="w-full rounded-3xl border border-white/10 object-cover shadow-2xl"
            src={image}
          />
        )}
      </div>
    </section>
  );
}

function LandingText({ config }) {
  const alignment =
    config.alignment === "CENTER"
      ? "text-center"
      : config.alignment === "RIGHT"
        ? "text-right"
        : "text-left";
  return (
    <section className="px-5 py-16 sm:px-7 lg:py-24">
      <div className={`mx-auto max-w-4xl ${alignment}`}>
        {config.eyebrow && (
          <p className="text-xs font-black uppercase tracking-[.2em] text-[var(--landing-primary)]">
            {config.eyebrow}
          </p>
        )}
        {config.title && (
          <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
            {config.title}
          </h2>
        )}
        {config.body && (
          <p className="mt-5 whitespace-pre-line text-base leading-8 text-slate-600">
            {config.body}
          </p>
        )}
      </div>
    </section>
  );
}

function LandingImage({ config, language, navigation, media }) {
  const { t } = useTranslation();
  const source = mediaSource(config.assetId, config.src, media);
  const image = source ? (
    <img
      alt={config.alt || ""}
      className={`max-h-[720px] w-full rounded-3xl ${
        config.fit === "CONTAIN"
          ? "object-contain"
          : config.fit === "FILL"
            ? "object-fill"
            : "object-cover"
      }`}
      src={source}
    />
  ) : (
    <div className="grid min-h-64 w-full place-items-center rounded-3xl border border-dashed border-slate-300 bg-[linear-gradient(135deg,var(--landing-surface),var(--landing-bg))] px-6 py-14 text-center sm:min-h-80 lg:min-h-[28rem]">
      <div>
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[var(--landing-primary)]/10 text-[var(--landing-primary)]">
          <ImageIcon className="size-7" />
        </span>
        <p className="mt-4 font-black text-slate-800">
          {config.sectionKey === "portfolio"
            ? t("runtime.landingRenderer.portfolioVisual", { lng: language })
            : t("runtime.landingRenderer.brandVisual", { lng: language })}
        </p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
          {config.caption ||
            t("runtime.landingRenderer.imageCaptionFallback", { lng: language })}
        </p>
      </div>
    </div>
  );
  return (
    <figure className="bg-[var(--landing-bg)] px-4 py-10 sm:px-7 sm:py-12">
      <div className="mx-auto max-w-7xl">
        {config.action ? (
          <LandingAction action={config.action} navigation={navigation}>
            {image}
          </LandingAction>
        ) : (
          image
        )}
        {config.caption && (
          <figcaption className="mt-3 text-center text-sm text-slate-500">
            {config.caption}
          </figcaption>
        )}
      </div>
    </figure>
  );
}

function LandingCta({ config, navigation }) {
  const alignment =
    config.alignment === "LEFT"
      ? "text-left items-start"
      : config.alignment === "RIGHT"
        ? "text-right items-end"
        : "text-center items-center";
  return (
    <section className="px-5 py-16 sm:px-7">
      <div
        className={`mx-auto flex max-w-7xl flex-col rounded-3xl bg-[var(--landing-primary)] p-8 text-white sm:p-12 ${alignment}`}
      >
        {config.eyebrow && (
          <p className="text-xs font-black uppercase tracking-[.2em] text-white/70">
            {config.eyebrow}
          </p>
        )}
        <h2 className="mt-2 text-3xl font-black sm:text-4xl">{config.title}</h2>
        {config.description && (
          <p className="mt-4 max-w-2xl leading-7 text-white/80">
            {config.description}
          </p>
        )}
        <div className="mt-7 flex flex-wrap gap-3">
          {config.primaryAction && (
            <LandingAction
              action={config.primaryAction}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-5 text-sm font-black text-slate-950"
              navigation={navigation}
            />
          )}
          {config.secondaryAction && (
            <LandingAction
              action={config.secondaryAction}
              className="inline-flex min-h-12 items-center rounded-xl border border-white/30 px-5 text-sm font-black text-white"
              navigation={navigation}
            />
          )}
        </div>
      </div>
    </section>
  );
}

function LandingFeatures({ config }) {
  const section = config.sectionKey;
  const isStats = section === "statistics";
  const isTeam = section === "team";
  const isPartners = section === "partners";
  return (
    <section className="bg-[var(--landing-bg)] px-4 py-14 sm:px-7 sm:py-16 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <SectionTitle config={config} />
        {config.description && (
          <p className="mx-auto mt-4 max-w-2xl text-center leading-7 text-slate-500">
            {config.description}
          </p>
        )}
        <div
          className={`mt-8 grid grid-cols-1 gap-4 sm:mt-10 sm:grid-cols-2 ${columnsClass(
            config.columns,
          )}`}
        >
          {array(config.items).map((item, index) => (
            <article
              className={`min-w-0 rounded-2xl border border-slate-200 bg-[var(--landing-surface)] p-5 shadow-sm transition sm:p-6 ${
                isStats
                  ? "text-center hover:-translate-y-1 hover:shadow-lg"
                  : isPartners
                    ? "flex min-h-32 items-center justify-center text-center"
                    : "hover:border-[var(--landing-primary)]/40 hover:shadow-lg"
              }`}
              key={`${item.title}-${index}`}
            >
              {!isStats && (
                <span
                  className={`grid place-items-center bg-[var(--landing-primary)]/10 text-[var(--landing-primary)] ${
                    isTeam
                      ? "size-16 rounded-full"
                      : isPartners
                        ? "mx-auto size-11 rounded-xl"
                        : "size-10 rounded-xl"
                  }`}
                >
                  {isTeam ? (
                    <UserRound className="size-7" />
                  ) : isPartners ? (
                    <Building2 className="size-5" />
                  ) : (
                    <CheckCircle2 className="size-5" />
                  )}
                </span>
              )}
              <h3
                className={`${isStats ? "text-3xl sm:text-4xl" : "mt-5 text-lg"} font-black`}
              >
                {item.title}
              </h3>
              {item.description && (
                <p className="mt-2 break-words text-sm leading-6 text-slate-500">
                  {item.description}
                </p>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function LandingFaq({ config }) {
  return (
    <section className="px-5 py-16 sm:px-7 lg:py-24">
      <div className="mx-auto max-w-4xl">
        <SectionTitle config={config} />
        {config.description && (
          <p className="mx-auto mt-4 max-w-2xl text-center text-slate-500">
            {config.description}
          </p>
        )}
        <div className="mt-9 space-y-3">
          {array(config.items).map((item, index) => (
            <details
              className="group rounded-2xl border border-slate-200 bg-white p-5"
              key={`${item.question}-${index}`}
            >
              <summary className="cursor-pointer list-none pr-6 font-black">
                {item.question}
              </summary>
              <p className="mt-4 whitespace-pre-line leading-7 text-slate-600">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function LandingTestimonials({ config, media }) {
  return (
    <section className="bg-slate-950 px-5 py-16 text-white sm:px-7 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <SectionTitle config={config} dark />
        {config.description && (
          <p className="mx-auto mt-4 max-w-2xl text-center text-slate-400">
            {config.description}
          </p>
        )}
        <div
          className={`mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 ${columnsClass(
            config.columns,
          )}`}
        >
          {array(config.items).map((item, index) => (
            <blockquote
              className="rounded-2xl border border-white/10 bg-white/5 p-6"
              key={`${item.name}-${index}`}
            >
              <Quote className="size-6 text-cyan-300" />
              <p className="mt-5 leading-7 text-slate-200">{item.quote}</p>
              <footer className="mt-6 flex items-center gap-3">
                {mediaSource(item.avatarAssetId, item.avatarUrl, media) ? (
                  <img
                    alt=""
                    className="size-10 rounded-full object-cover"
                    src={mediaSource(item.avatarAssetId, item.avatarUrl, media)}
                  />
                ) : (
                  <span className="grid size-10 place-items-center rounded-full bg-indigo-500 font-black">
                    {item.name?.[0] ?? "?"}
                  </span>
                )}
                <div>
                  <p className="font-black">{item.name}</p>
                  {item.role && (
                    <p className="text-xs text-slate-400">{item.role}</p>
                  )}
                </div>
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}

function LandingContactForm({ componentKey, config, language, onSubmit }) {
  const { t } = useTranslation();
  const [values, setValues] = useState({});
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState({ type: "idle", message: "" });

  async function submit(event) {
    event.preventDefault();
    if (!onSubmit || status.type === "loading") return;
    setStatus({
      type: "loading",
      message: t("runtime.landingRenderer.sending", { lng: language }),
    });
    try {
      await onSubmit({ componentKey, values, website });
      setValues({});
      setStatus({
        type: "success",
        message:
          config.successMessage ||
          t("runtime.landingRenderer.messageReceived", { lng: language }),
      });
    } catch (error) {
      setStatus({
        type: "error",
        message:
          error.message ||
          t("runtime.landingRenderer.sendFailed", { lng: language }),
      });
    }
  }
  return (
    <section className="px-5 py-16 sm:px-7 lg:py-24">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[.8fr_1.2fr]">
        <div>
          {config.eyebrow && (
            <p className="text-xs font-black uppercase tracking-[.2em] text-[var(--landing-primary)]">
              {config.eyebrow}
            </p>
          )}
          <h2 className="mt-3 text-3xl font-black sm:text-4xl">
            {config.title}
          </h2>
          {config.description && (
            <p className="mt-4 leading-7 text-slate-500">
              {config.description}
            </p>
          )}
        </div>
        <form
          aria-describedby="landing-contact-status"
          className="rounded-3xl border border-slate-200 bg-slate-50 p-6"
          onSubmit={submit}
        >
          <input
            autoComplete="off"
            className="hidden"
            onChange={(event) => setWebsite(event.target.value)}
            tabIndex={-1}
            value={website}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            {array(config.fields).map((field) => (
              <ContactField
                disabled={!onSubmit || status.type === "loading"}
                field={field}
                key={field.key}
                onChange={(value) =>
                  setValues((current) => ({ ...current, [field.key]: value }))
                }
                value={values[field.key] ?? (field.type === "CHECKBOX" ? false : "")}
              />
            ))}
          </div>
          {config.privacyText && (
            <p className="mt-4 text-xs leading-5 text-slate-500">
              {config.privacyText}
            </p>
          )}
          <button
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--landing-primary)] px-5 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!onSubmit || status.type === "loading"}
            type="submit"
          >
            <Mail className="size-4" />
            {config.submitLabel ||
              t("runtime.landingRenderer.send", { lng: language })}
          </button>
          <p
            className={`mt-3 text-xs font-semibold ${
              status.type === "error"
                ? "text-rose-700"
                : status.type === "success"
                  ? "text-emerald-700"
                  : "text-slate-500"
            }`}
            id="landing-contact-status"
          >
            {status.message ||
              (onSubmit
                ? t("runtime.landingRenderer.fillRequiredFields", { lng: language })
                : t("runtime.landingRenderer.previewNoSubmit", { lng: language }))}
          </p>
        </form>
      </div>
    </section>
  );
}

function LandingFooter({
  application,
  config,
  language,
  navigation,
  showPoweredBy,
}) {
  const { t } = useTranslation();
  return (
    <footer className="border-t border-slate-200 bg-white px-5 py-10 sm:px-7">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-black">
            {config.brandName ?? application?.name}
          </p>
          {config.description && (
            <p className="mt-2 max-w-lg text-sm text-slate-500">
              {config.description}
            </p>
          )}
          <p className="mt-3 text-xs text-slate-400">{config.copyright}</p>
        </div>
        <nav
          aria-label={t("runtime.landingRenderer.footerNav", { lng: language })}
          className="flex flex-wrap gap-4"
        >
          {array(config.links).map((action, index) => (
            <LandingAction
              action={action}
              className="text-sm font-bold text-slate-500 hover:text-slate-900"
              key={`${action.targetPageId}-${index}`}
              navigation={navigation}
            />
          ))}
        </nav>
      </div>
      {showPoweredBy && (
        <p className="mx-auto mt-8 max-w-7xl border-t border-slate-100 pt-5 text-center text-[11px] font-bold uppercase tracking-[.16em] text-slate-400">
          {t("runtime.landingRenderer.poweredBy", { lng: language })}
        </p>
      )}
    </footer>
  );
}

function ContactField({ disabled, field, onChange, value }) {
  if (field.type === "CHECKBOX")
    return (
      <label className="flex items-start gap-3 text-sm font-bold text-slate-700 sm:col-span-2">
        <input
          checked={Boolean(value)}
          className="mt-1"
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          required={field.required}
          type="checkbox"
        />
        {field.label}
      </label>
    );
  if (field.type === "TEXTAREA")
    return (
      <label className="block text-sm font-bold text-slate-700 sm:col-span-2">
        {field.label}
        <textarea
          className="mt-2 min-h-32 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder}
          required={field.required}
          value={value}
        />
      </label>
    );
  if (field.type === "SELECT")
    return (
      <label className="block text-sm font-bold text-slate-700">
        {field.label}
        <select
          className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          required={field.required}
          value={value}
        >
          {array(field.options).map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
    );
  return (
    <label className="block text-sm font-bold text-slate-700">
      {field.label}
      <input
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder={field.placeholder}
        required={field.required}
        type={
          field.type === "EMAIL"
            ? "email"
            : field.type === "TEL"
              ? "tel"
              : "text"
        }
        value={value}
      />
    </label>
  );
}

function SectionTitle({ config, dark = false }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      {config.eyebrow && (
        <p className="text-xs font-black uppercase tracking-[.2em] text-[var(--landing-primary)]">
          {config.eyebrow}
        </p>
      )}
      <h2
        className={`mt-3 text-3xl font-black tracking-tight sm:text-4xl ${
          dark ? "text-white" : "text-slate-950"
        }`}
      >
        {config.title}
      </h2>
    </div>
  );
}

function LandingAction({
  action,
  children,
  className = "",
  navigation,
}) {
  const { t } = useTranslation();
  const href = landingPageHref(
    action,
    navigation.pages,
    navigation.pageHref,
    navigation.authHref,
  );
  return (
    <a
      className={className}
      href={href}
      onClick={() => {
        if (action?.type)
          navigation.onAction?.({
            eventType: "CTA_CLICK",
            componentKey: navigation.componentKey,
            actionType: action.type,
          });
      }}
      rel={action?.type === "OPEN_URL" && action?.newTab ? "noreferrer" : undefined}
      target={action?.type === "OPEN_URL" && action?.newTab ? "_blank" : undefined}
    >
      {children ?? (
        <>
          {action?.label ||
            t("runtime.landingRenderer.defaultActionLabel", {
              lng: navigation.language,
            })}
          {className.includes("gap-2") && <ArrowRight className="size-4" />}
        </>
      )}
    </a>
  );
}

function mediaSource(assetId, legacyUrl, media) {
  return (
    landingAssetUrl(media?.applicationId, assetId, media?.language) ||
    safeLandingImage(legacyUrl)
  );
}

function LandingEmpty({ language, page }) {
  const { t } = useTranslation();
  return (
    <main className="grid min-h-[60vh] place-items-center px-6 py-20 text-center">
      <div>
        <p className="text-xs font-black uppercase tracking-[.2em] text-indigo-600">
          {page?.name ||
            t("runtime.landingRenderer.emptyPageLabel", { lng: language })}
        </p>
        <h1 className="mt-3 text-3xl font-black">
          {t("runtime.landingRenderer.emptyTitle", { lng: language })}
        </h1>
        <p className="mt-3 text-slate-500">
          {t("runtime.landingRenderer.emptyDescription", { lng: language })}
        </p>
      </div>
    </main>
  );
}

function componentOrder(a, b) {
  const left = a.order ?? a.grid?.desktop?.y ?? 0;
  const right = b.order ?? b.grid?.desktop?.y ?? 0;
  return left - right;
}

function array(value) {
  return Array.isArray(value) ? value : [];
}

function columnsClass(value) {
  return (
    {
      1: "lg:grid-cols-1",
      2: "lg:grid-cols-2",
      3: "lg:grid-cols-3",
      4: "lg:grid-cols-4",
    }[Number(value) || 3] ?? "lg:grid-cols-3"
  );
}
