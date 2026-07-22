import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { authApi } from "@/services/api";
import { useAppSelector } from "@/store/exports";
import {
  AuthFormPage,
  Feedback,
  FormField,
  SubmitButton,
} from "@/pages/auth/components/AuthForm";
import { getAuthReturnPath } from "@/utils/authReturnPath";

export function VerifyEmail() {
  const { t } = useTranslation();
  const language = useAppSelector((state) => state.ui.language);
  const location = useLocation();
  const returnPath = getAuthReturnPath(location);
  const [params] = useSearchParams();
  const requestLanguage = params.get("lang") ?? language;
  const initialToken = params.get("token") ?? "";
  const [mode, setMode] = useState(initialToken ? "confirm" : "request");
  const [value, setValue] = useState(initialToken);
  const [state, setState] = useState({
    loading: false,
    error: null,
    success: null,
  });
  async function submit(event) {
    event.preventDefault();
    setState({ loading: true, error: null, success: null });
    try {
      const response =
        mode === "request"
          ? await authApi.requestEmailVerification(language, { email: value })
          : await authApi.confirmEmailVerification(requestLanguage, {
              token: value,
            });
      setState({ loading: false, error: null, success: response.message });
    } catch (error) {
      setState({ loading: false, error: error.message, success: null });
    }
  }
  function changeMode(next) {
    setMode(next);
    setValue(next === "confirm" ? initialToken : "");
    setState({ loading: false, error: null, success: null });
  }
  return (
    <AuthFormPage
      footer={
        <Link
          className="font-semibold text-blue-600"
          state={{ from: returnPath }}
          to={
            mode === "confirm" && state.success && returnPath
              ? returnPath
              : "/auth/sign-in"
          }
        >
          {mode === "confirm" && state.success && returnPath
            ? "Tətbiqə qayıt"
            : t("auth.common.backToLogin")}
        </Link>
      }
      subtitle={t("auth.verify.subtitle")}
      title={t("auth.verify.title")}
    >
      <div className="mb-5 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
        <button
          className={`rounded-md px-3 py-2 text-sm font-semibold ${mode === "request" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
          onClick={() => changeMode("request")}
          type="button"
        >
          {t("auth.verify.requestTab")}
        </button>
        <button
          className={`rounded-md px-3 py-2 text-sm font-semibold ${mode === "confirm" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
          onClick={() => changeMode("confirm")}
          type="button"
        >
          {t("auth.verify.confirmTab")}
        </button>
      </div>
      <form className="space-y-5" onSubmit={submit}>
        <FormField
          label={
            mode === "request" ? t("auth.common.email") : t("auth.verify.token")
          }
          minLength={mode === "confirm" ? 32 : undefined}
          onChange={(event) => setValue(event.target.value)}
          required
          type={mode === "request" ? "email" : "text"}
          value={value}
        />
        <Feedback error={state.error} success={state.success} />
        <SubmitButton loading={state.loading}>
          {state.loading
            ? t("auth.common.loading")
            : mode === "request"
              ? t("auth.verify.requestSubmit")
              : t("auth.verify.confirmSubmit")}
        </SubmitButton>
      </form>
    </AuthFormPage>
  );
}

export default VerifyEmail;
