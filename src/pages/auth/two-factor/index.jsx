import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/store/exports";
import { verifyTwoFactorLogin } from "@/store/slices/authSlice";
import routes from "@/routes";
import { getFirstActivePath } from "@/utils/getFirstActivePath";
import { clearAuthReturnPath, getAuthReturnPath } from "@/utils/authReturnPath";
import {
  AuthFormPage,
  Feedback,
  FormField,
  SubmitButton,
} from "@/pages/auth/components/AuthForm";

export function TwoFactorLogin() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const returnPath = getAuthReturnPath(location);
  const challenge = useAppSelector((state) => state.auth.twoFactorChallenge);
  const [code, setCode] = useState("");
  const [state, setState] = useState({ loading: false, error: null });
  async function submit(event) {
    event.preventDefault();
    setState({ loading: true, error: null });
    const result = await dispatch(verifyTwoFactorLogin(code.trim()));
    if (verifyTwoFactorLogin.rejected.match(result))
      return setState({ loading: false, error: result.payload });
    const destination = returnPath ?? getFirstActivePath(routes, result.payload.user);
    clearAuthReturnPath();
    navigate(destination, { replace: true });
  }
  return (
    <AuthFormPage
      footer={
        <Link className="font-semibold text-blue-600" state={{ from: returnPath }} to="/auth/sign-in">
          {t("auth.common.backToLogin")}
        </Link>
      }
      subtitle={t("auth.twoFactorLogin.subtitle")}
      title={t("auth.twoFactorLogin.title")}
    >
      {challenge ? (
        <form className="space-y-5" onSubmit={submit}>
          <FormField
            autoComplete="one-time-code"
            label={t("auth.twoFactorLogin.code")}
            minLength={6}
            onChange={(event) => setCode(event.target.value)}
            required
            value={code}
          />
          <p className="text-xs text-slate-500">
            {t("auth.twoFactorLogin.hint")}
          </p>
          <Feedback error={state.error} />
          <SubmitButton loading={state.loading}>
            {state.loading
              ? t("auth.common.loading")
              : t("auth.twoFactorLogin.submit")}
          </SubmitButton>
        </form>
      ) : (
        <Feedback error={t("auth.twoFactorLogin.missing")} />
      )}
    </AuthFormPage>
  );
}

export default TwoFactorLogin;
