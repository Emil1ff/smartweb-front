import { useEffect, useState } from "react";
import { AtSign, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { env } from "@/configs";
import routes from "@/routes";
import { authApi } from "@/services/api";
import { useAppSelector, useAuth } from "@/store/exports";
import { getFirstActivePath } from "@/utils/getFirstActivePath";
import {
  AuthFormPage,
  Feedback,
  FormField,
  PasswordField,
  SubmitButton,
} from "@/pages/auth/components/AuthForm";
import { QrLoginCard } from "@/pages/auth/components/QrLoginCard";
import { useQrLogin } from "@/pages/auth/hooks/useQrLogin";
import { clearAuthReturnPath, getAuthReturnPath, rememberAuthReturnPath } from "@/utils/authReturnPath";

export function SignIn() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const { login, loading, user, isAuthenticated, isInitialized } = useAuth();
  const language = useAppSelector((state) => state.ui.language);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [googleEnabled, setGoogleEnabled] = useState(env.googleOAuthEnabled);
  const [desktopQr, setDesktopQr] = useState(
    () => window.matchMedia("(min-width: 1024px)").matches,
  );
  const returnPath = getAuthReturnPath(location);
  const { qr, remainingSeconds, refresh } = useQrLogin(language, desktopQr, returnPath);

  useEffect(() => {
    if (returnPath) rememberAuthReturnPath(returnPath);
  }, [returnPath]);

  useEffect(() => {
    let active = true;
    authApi.googleStatus(language)
      .then((response) => {
        if (active) setGoogleEnabled(Boolean(response.data?.enabled));
      })
      .catch(() => {
        if (active) setGoogleEnabled(env.googleOAuthEnabled);
      });
    return () => {
      active = false;
    };
  }, [language]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktopQr(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (isInitialized && isAuthenticated) {
      const destination = returnPath ?? getFirstActivePath(routes, user);
      clearAuthReturnPath();
      navigate(destination, { replace: true });
    }
  }, [isAuthenticated, isInitialized, navigate, returnPath, user]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    if (!identifier.trim())
      return setError(t("auth.signIn.identifierRequired"));
    if (!password.trim()) return setError(t("auth.signIn.passwordRequired"));

    const result = await login(identifier.trim(), password);
    if (!result.success) return setError(result.message);
    if (result.requiresTwoFactor) return navigate("/auth/two-factor", { state: { from: returnPath } });
    const destination = returnPath ?? getFirstActivePath(routes, result.user);
    clearAuthReturnPath();
    navigate(destination, { replace: true });
  }

  if (!isInitialized) {
    return (
      <section className="auth-canvas grid min-h-screen place-items-center">
        <div className="text-center">
          <LoaderCircle className="mx-auto size-10 animate-spin text-blue-600" />
          <p className="mt-4 text-sm font-medium text-slate-500">
            {t("auth.signIn.loading")}
          </p>
        </div>
      </section>
    );
  }

  const qrCard = desktopQr ? (
    <QrLoginCard
      onRefresh={refresh}
      qr={qr}
      remainingSeconds={remainingSeconds}
    />
  ) : null;
  return (
    <AuthFormPage
      aside={qrCard}
      eyebrow={t("auth.signIn.eyebrow")}
      footer={
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <span>{t("auth.register.hasAccount")}</span>
          <Link
            className="font-bold text-blue-600 hover:text-blue-700"
            state={{ from: returnPath }}
            to="/auth/register"
          >
            {t("auth.signIn.register")}
          </Link>
          <Link
            className="font-semibold text-slate-500 hover:text-blue-600"
            to="/auth/verify-email"
          >
            {t("auth.signIn.verify")}
          </Link>
        </div>
      }
      subtitle={t("auth.signIn.subtitle")}
      title={t("auth.signIn.title")}
    >
      <form className="space-y-5" onSubmit={handleSubmit}>
        <FormField
          autoComplete="username"
          icon={AtSign}
          label={t("auth.signIn.identifierLabel")}
          onChange={(event) => setIdentifier(event.target.value)}
          placeholder={t("auth.signIn.identifierPlaceholder")}
          value={identifier}
        />
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">
              {t("auth.signIn.passwordLabel")}
            </span>
            <Link
              className="text-xs font-bold text-blue-600 hover:text-blue-700"
              to="/auth/forgot-password"
            >
              {t("auth.signIn.forgot")}
            </Link>
          </div>
          <PasswordField
            aria-label={t("auth.signIn.passwordLabel")}
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••••••"
            value={password}
          />
        </div>
        <Feedback error={error} />
        <SubmitButton loading={loading}>
          {loading ? t("auth.signIn.loading") : t("auth.signIn.submit")}
        </SubmitButton>
        <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-[0.16em] text-slate-400">
          <span className="h-px flex-1 bg-slate-200" />
          {t("auth.signIn.or")}
          <span className="h-px flex-1 bg-slate-200" />
        </div>
        <button
          className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
          disabled={!googleEnabled}
          onClick={() => {
            if (returnPath) rememberAuthReturnPath(returnPath);
            window.location.assign(`${env.apiUrl}/${language}/auth/google`);
          }}
          title={
            !googleEnabled
              ? t("auth.signIn.googleDisabled")
              : undefined
          }
          type="button"
        >
          <span className="grid size-6 place-items-center rounded-full bg-white text-base font-black text-blue-600 shadow-sm ring-1 ring-slate-200">
            G
          </span>
          {t("auth.signIn.google")}
        </button>
      </form>

      <div className="mt-6 flex items-center justify-center gap-3 sm:justify-start">
        <img
          alt="Download on the App Store"
          className="h-10 w-auto rounded-md object-contain"
          src="/store/app-light.png"
        />
        <img
          alt="Get it on Google Play"
          className="h-10 w-auto rounded-md object-contain"
          src="/store/play-light.png"
        />
      </div>
      <Link
        className="mt-5 block text-center text-xs font-semibold text-slate-400 hover:text-blue-600 sm:text-left"
        to="/privacy-policy"
      >
        {t("auth.signIn.privacy")}
      </Link>
    </AuthFormPage>
  );
}

export default SignIn;
