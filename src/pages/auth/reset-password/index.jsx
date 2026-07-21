import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { authApi } from "@/services/api";
import { useAppSelector } from "@/store/exports";
import {
  AuthFormPage,
  Feedback,
  FormField,
  PasswordField,
  SubmitButton,
} from "@/pages/auth/components/AuthForm";

export function ResetPassword() {
  const { t } = useTranslation();
  const language = useAppSelector((state) => state.ui.language);
  const [params] = useSearchParams();
  const requestLanguage = params.get("lang") ?? language;
  const [form, setForm] = useState({
    token: params.get("token") ?? "",
    password: "",
    confirmPassword: "",
  });
  const [state, setState] = useState({
    loading: false,
    error: null,
    success: null,
  });
  async function submit(event) {
    event.preventDefault();
    setState({ loading: true, error: null, success: null });
    if (form.password !== form.confirmPassword)
      return setState({
        loading: false,
        error: t("auth.common.passwordMismatch"),
        success: null,
      });
    try {
      const response = await authApi.resetPassword(requestLanguage, {
        token: form.token,
        newPassword: form.password,
      });
      setState({ loading: false, error: null, success: response.message });
    } catch (error) {
      setState({ loading: false, error: error.message, success: null });
    }
  }
  return (
    <AuthFormPage
      footer={
        <Link className="font-semibold text-blue-600" to="/auth/sign-in">
          {t("auth.common.backToLogin")}
        </Link>
      }
      subtitle={t("auth.reset.subtitle")}
      title={t("auth.reset.title")}
    >
      <form className="space-y-5" onSubmit={submit}>
        <FormField
          label={t("auth.reset.token")}
          minLength={32}
          onChange={(event) => setForm({ ...form, token: event.target.value })}
          required
          value={form.token}
        />
        <PasswordField
          label={t("auth.reset.password")}
          minLength={12}
          onChange={(event) =>
            setForm({ ...form, password: event.target.value })
          }
          required
          value={form.password}
        />
        <PasswordField
          label={t("auth.register.confirmPassword")}
          minLength={12}
          onChange={(event) =>
            setForm({ ...form, confirmPassword: event.target.value })
          }
          required
          value={form.confirmPassword}
        />
        <Feedback error={state.error} success={state.success} />
        <SubmitButton loading={state.loading}>
          {state.loading ? t("auth.common.loading") : t("auth.reset.submit")}
        </SubmitButton>
      </form>
    </AuthFormPage>
  );
}

export default ResetPassword;
