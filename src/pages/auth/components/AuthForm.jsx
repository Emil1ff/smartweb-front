import { lazy, Suspense, useState } from "react";
import {
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Layers3,
  Sparkles,
} from "lucide-react";
import ReactCountryFlag from "react-country-flag";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/store/exports";
import { setLanguage } from "@/store/slices/uiSlice";

const AuthScene = lazy(() => import("@/pages/auth/components/AuthScene"));
const languages = [
  { code: "az", label: "Azərbaycan", country: "AZ" },
  { code: "en", label: "English", country: "GB" },
  { code: "ru", label: "Русский", country: "RU" },
];

export function AuthFormPage({
  title,
  subtitle,
  eyebrow,
  children,
  footer,
  aside,
}) {
  const dispatch = useAppDispatch();
  const language = useAppSelector((state) => state.ui.language);
  const { i18n, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const current =
    languages.find((item) => item.code === language) ?? languages[0];

  function changeLanguage(code) {
    dispatch(setLanguage(code));
    i18n.changeLanguage(code);
    setOpen(false);
  }

  return (
    <section className="auth-shell">
      <div className="grid min-h-screen lg:grid-cols-[minmax(520px,0.86fr)_minmax(0,1.14fr)]">
        <main className="relative z-20 flex min-h-screen flex-col bg-white">
          <header className="flex items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
            <Link
              className="group inline-flex items-center gap-3 text-slate-950"
              to="/"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-slate-950 text-white transition group-hover:bg-indigo-600">
                <Layers3 className="size-5" />
              </span>
              <span>
                <strong className="block text-base tracking-tight">
                  SmartWeb
                </strong>
                <small className="hidden text-[9px] font-bold uppercase tracking-[0.22em] text-slate-400 sm:block">
                  Visual system studio
                </small>
              </span>
            </Link>
            <LanguageMenu
              current={current}
              onChange={changeLanguage}
              open={open}
              setOpen={setOpen}
            />
          </header>

          <div className="flex flex-1 items-center px-5 py-8 sm:px-8 lg:px-12 xl:px-16">
            <div className="mx-auto w-full max-w-[480px]">
              {eyebrow && (
                <p className="mb-5 inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-indigo-600">
                  <span className="h-px w-7 bg-indigo-500" />
                  {eyebrow}
                </p>
              )}
              <h1 className="max-w-md text-[2.15rem] font-semibold leading-[1.08] tracking-[-0.045em] text-slate-950 sm:text-[2.8rem]">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-4 max-w-md text-sm leading-6 text-slate-500 sm:text-[15px]">
                  {subtitle}
                </p>
              )}
              <div className="mt-9">{children}</div>
              {footer && (
                <div className="mt-8 border-t border-slate-200 pt-5 text-center text-sm text-slate-500">
                  {footer}
                </div>
              )}
            </div>
          </div>

          <footer className="px-6 py-5 text-center text-[11px] text-slate-400">
            © {new Date().getFullYear()} SmartWeb · {t("auth.shell.rights")}
          </footer>
        </main>

        <aside className="auth-visual relative hidden min-h-screen overflow-hidden lg:block">
          <Suspense
            fallback={<div className="absolute inset-0 bg-slate-950" />}
          >
            <AuthScene />
          </Suspense>
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(2,6,23,0.2),transparent_35%),radial-gradient(circle_at_center,transparent_18%,rgba(2,6,23,0.78)_100%)]" />
          <div className="auth-visual-grid" />
          <div className="relative z-10 flex min-h-screen flex-col justify-between p-10 xl:p-14">
            <PlatformStory t={t} />
            <div className="flex items-end justify-between gap-8">
              <div className="max-w-52 pb-1 text-[10px] font-semibold uppercase leading-5 tracking-[0.2em] text-slate-500">
                Model · Connect · Automate · Publish
              </div>
              {aside && (
                <div className="pointer-events-auto w-[340px] shrink-0">
                  {aside}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

function LanguageMenu({ current, onChange, open, setOpen }) {
  return (
    <div className="relative">
      <button
        aria-expanded={open}
        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
        onClick={() => setOpen(!open)}
        type="button"
      >
        <ReactCountryFlag countryCode={current.country} svg />
        <span className="hidden sm:inline">{current.label}</span>
        <ChevronDown
          className={`size-3.5 transition ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-40 min-w-44 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl">
          {languages.map((item) => (
            <button
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-slate-700 transition hover:bg-slate-50"
              key={item.code}
              onClick={() => onChange(item.code)}
              type="button"
            >
              <ReactCountryFlag countryCode={item.country} svg />
              {item.label}
              {item.code === current.code && (
                <Check className="ml-auto size-4 text-indigo-600" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function PlatformStory({ t }) {
  return (
    <div className="max-w-xl">
      <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-300">
        <Sparkles className="size-3.5" />
        {t("auth.shell.badge")}
      </span>
      <h2 className="mt-6 text-4xl font-medium leading-[1.03] tracking-[-0.05em] text-white xl:text-[4.4rem]">
        {t("auth.shell.title")}
      </h2>
      <p className="mt-6 max-w-md text-sm leading-7 text-slate-400 xl:text-base">
        {t("auth.shell.subtitle")}
      </p>
    </div>
  );
}

export function FormField({
  label,
  hint,
  icon: Icon,
  className = "",
  ...props
}) {
  return (
    <label className={`block space-y-2 ${className}`}>
      {label && (
        <span className="text-sm font-semibold text-slate-700">{label}</span>
      )}
      <span className="relative block">
        {Icon && (
          <Icon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        )}
        <input className={`auth-input ${Icon ? "pl-10" : ""}`} {...props} />
      </span>
      {hint && (
        <small className="block text-xs leading-5 text-slate-400">{hint}</small>
      )}
    </label>
  );
}

export function PasswordField({ label, hint, className = "", ...props }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <label className={`block space-y-2 ${className}`}>
      {label && (
        <span className="text-sm font-semibold text-slate-700">{label}</span>
      )}
      <span className="relative block">
        <input
          className="auth-input pr-11"
          type={visible ? "text" : "password"}
          {...props}
        />
        <button
          aria-label={
            visible
              ? t("auth.common.hidePassword")
              : t("auth.common.showPassword")
          }
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          onClick={() => setVisible(!visible)}
          type="button"
        >
          {visible ? (
            <EyeOff className="size-4.5" />
          ) : (
            <Eye className="size-4.5" />
          )}
        </button>
      </span>
      {hint && (
        <small className="block text-xs leading-5 text-slate-400">{hint}</small>
      )}
    </label>
  );
}

export function SubmitButton({ loading, children, className = "" }) {
  return (
    <button
      className={`auth-primary-button ${className}`}
      disabled={loading}
      type="submit"
    >
      {loading && (
        <span className="size-4 animate-spin rounded-full border-2 border-white/35 border-b-white" />
      )}
      {children}
    </button>
  );
}

export function Feedback({ error, success }) {
  if (!error && !success) return null;
  return (
    <p
      className={`rounded-xl border px-4 py-3 text-sm leading-5 ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}
      role={error ? "alert" : "status"}
    >
      {error || success}
    </p>
  );
}
