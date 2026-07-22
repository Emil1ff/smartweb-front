import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { useAppDispatch } from "@/store/exports";
import { registerUser } from "@/store/slices/authSlice";
import routes from "@/routes";
import { getFirstActivePath } from "@/utils/getFirstActivePath";
import { clearAuthReturnPath, getAuthReturnPath, rememberAuthReturnPath } from "@/utils/authReturnPath";
import {
  AuthFormPage,
  Feedback,
  FormField,
  PasswordField,
  SubmitButton,
} from "@/pages/auth/components/AuthForm";

export function Register() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const returnPath = getAuthReturnPath(location);
  useEffect(() => {
    if (returnPath) rememberAuthReturnPath(returnPath);
  }, [returnPath]);
  const [form, setForm] = useState({
    username: "",
    email: "",
    firstName: "",
    lastName: "",
    phoneNumber: "",
    password: "",
    confirmPassword: "",
  });
  const [state, setState] = useState({ loading: false, error: null });
  const update = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setState({ loading: true, error: null });
    if (form.password !== form.confirmPassword)
      return setState({
        loading: false,
        error: t("auth.common.passwordMismatch"),
      });
    const body = Object.fromEntries(
      Object.entries(form).filter(
        ([key, value]) => key !== "confirmPassword" && value.trim(),
      ),
    );
    const result = await dispatch(registerUser(body));
    if (registerUser.rejected.match(result))
      return setState({ loading: false, error: result.payload });
    const destination = returnPath ?? getFirstActivePath(routes, result.payload.user);
    clearAuthReturnPath();
    navigate(destination, { replace: true });
  }

  return (
    <AuthFormPage
      footer={
        <>
          {t("auth.register.hasAccount")}{" "}
          <Link className="font-semibold text-blue-600" state={{ from: returnPath }} to="/auth/sign-in">
            {t("auth.register.signIn")}
          </Link>
        </>
      }
      subtitle={t("auth.register.subtitle")}
      title={t("auth.register.title")}
    >
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <FormField
          autoComplete="given-name"
          label={t("auth.register.firstName")}
          onChange={update("firstName")}
          value={form.firstName}
        />
        <FormField
          autoComplete="family-name"
          label={t("auth.register.lastName")}
          onChange={update("lastName")}
          value={form.lastName}
        />
        <FormField
          autoComplete="username"
          label={t("auth.register.username")}
          minLength={3}
          onChange={update("username")}
          required
          value={form.username}
        />
        <FormField
          autoComplete="email"
          label={t("auth.register.email")}
          onChange={update("email")}
          required
          type="email"
          value={form.email}
        />
        <FormField
          autoComplete="tel"
          label={t("auth.register.phone")}
          onChange={update("phoneNumber")}
          type="tel"
          value={form.phoneNumber}
        />
        <span className="hidden sm:block" />
        <PasswordField
          autoComplete="new-password"
          label={t("auth.register.password")}
          minLength={12}
          onChange={update("password")}
          required
          value={form.password}
        />
        <PasswordField
          autoComplete="new-password"
          label={t("auth.register.confirmPassword")}
          minLength={12}
          onChange={update("confirmPassword")}
          required
          value={form.confirmPassword}
        />
        <div className="sm:col-span-2">
          <Feedback error={state.error} />
        </div>
        <div className="sm:col-span-2">
          <SubmitButton loading={state.loading}>
            {state.loading
              ? t("auth.common.loading")
              : t("auth.register.submit")}
          </SubmitButton>
        </div>
      </form>
    </AuthFormPage>
  );
}

export default Register;
