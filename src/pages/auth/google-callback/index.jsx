import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAppDispatch } from "@/store/exports";
import { exchangeGoogleLogin } from "@/store/slices/authSlice";
import routes from "@/routes";
import { getFirstActivePath } from "@/utils/getFirstActivePath";
import { clearAuthReturnPath, getAuthReturnPath } from "@/utils/authReturnPath";
import { AuthFormPage, Feedback } from "@/pages/auth/components/AuthForm";

export function GoogleCallback() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const returnPath = getAuthReturnPath();
  const [params] = useSearchParams();
  const ticket = params.get("ticket");
  const started = useRef(false);
  const [error, setError] = useState(ticket ? null : t("auth.oauth.missing"));
  useEffect(() => {
    if (started.current || !ticket) return;
    started.current = true;
    dispatch(exchangeGoogleLogin(ticket)).then((result) => {
      if (exchangeGoogleLogin.fulfilled.match(result)) {
        if (result.payload.requiresTwoFactor) {
          navigate("/auth/two-factor", {
            replace: true,
            state: returnPath ? { from: returnPath } : undefined,
          });
          return;
        }
        const destination = returnPath ?? getFirstActivePath(routes, result.payload.user);
        clearAuthReturnPath();
        navigate(destination, { replace: true });
      }
      else setError(result.payload);
    });
  }, [dispatch, navigate, returnPath, ticket]);
  return (
    <AuthFormPage
      footer={
        error && (
          <Link className="font-semibold text-blue-600" to="/auth/sign-in">
            {t("auth.common.backToLogin")}
          </Link>
        )
      }
      subtitle={t("auth.oauth.subtitle")}
      title={t("auth.oauth.title")}
    >
      <Feedback
        error={error}
        success={!error ? t("auth.oauth.processing") : null}
      />
    </AuthFormPage>
  );
}

export default GoogleCallback;
