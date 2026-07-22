import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { authApi } from "@/services/api";
import { useAppSelector } from "@/store/exports";
import {
  AuthFormPage,
  Feedback,
  FormField,
  SubmitButton,
} from "@/pages/auth/components/AuthForm";

export function ForgotPassword() {
  const { t } = useTranslation();
  const language = useAppSelector((state) => state.ui.language);
  const [email, setEmail] = useState("");
  const [state, setState] = useState({
    loading: false,
    error: null,
    success: null,
  });
  async function submit(event) {
    event.preventDefault();
    setState({ loading: true, error: null, success: null });
    try {
      const response = await authApi.forgotPassword(language, { email });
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
      subtitle={t("auth.forgot.subtitle")}
      title={t("auth.forgot.title")}
    >
      <form className="space-y-5" onSubmit={submit}>
        <FormField
          autoComplete="email"
          label={t("auth.common.email")}
          onChange={(event) => setEmail(event.target.value)}
          required
          type="email"
          value={email}
        />
        <Feedback error={state.error} success={state.success} />
        <SubmitButton loading={state.loading}>
          {state.loading ? t("auth.common.loading") : t("auth.forgot.submit")}
        </SubmitButton>
      </form>
    </AuthFormPage>
  );
}

export default ForgotPassword;
