import { AtSign, KeyRound, LockKeyhole, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import {
  AuthFormPage,
  Feedback,
  FormField,
  PasswordField,
  SubmitButton,
} from "@/pages/auth/components/AuthForm";
import { env } from "@/configs";
import { applicationAccessApi, authApi } from "@/services/api";
import {
  initializeAuth,
  loginUser,
  logoutUser,
  registerApplicationUser,
} from "@/store/slices/authSlice";
import {
  clearAuthReturnPath,
  rememberAuthReturnPath,
} from "@/utils/authReturnPath";
import { classifyApplicationLifecycleError } from "@/features/applicationLifecycle/applicationLifecyclePolicy";

const emptyRegistration = {
  username: "",
  email: "",
  firstName: "",
  lastName: "",
  password: "",
  confirmPassword: "",
};

export function ApplicationAuthGate({
  children,
  applicationId: explicitApplicationId,
  application: initialApplication = null,
}) {
  const { t } = useTranslation();
  const { applicationId: routeApplicationId } = useParams();
  const applicationId = explicitApplicationId ?? routeApplicationId;
  const location = useLocation();
  const dispatch = useDispatch();
  const language = useSelector((state) => state.ui.language);
  const { user, tokens, loading, isInitialized } = useSelector(
    (state) => state.auth,
  );
  const accessKey =
    user?.id && tokens?.accessToken
      ? `${applicationId ?? "missing"}:${user.id}:${tokens.accessToken}`
      : null;
  const [registration, setRegistration] = useState({
    applicationId,
    application: initialApplication,
    isPublic: initialApplication?.registrationMode === "PUBLIC",
    errorKey: "",
  });
  const [access, setAccess] = useState({
    key: null,
    status: "checking",
    message: "",
  });
  const returnPath = `${location.pathname}${location.search}${location.hash}`;
  const currentRegistration =
    registration.applicationId === applicationId
      ? registration
      : {
          applicationId,
          application:
            initialApplication?.id === applicationId
              ? initialApplication
              : null,
          isPublic:
            initialApplication?.id === applicationId &&
            initialApplication?.registrationMode === "PUBLIC",
        };
  const status =
    !user || !tokens?.accessToken
      ? "anonymous"
      : access.key === accessKey
        ? access.status
        : "checking";

  useEffect(() => {
    rememberAuthReturnPath(returnPath);
  }, [returnPath]);

  useEffect(() => {
    if (status === "ready") clearAuthReturnPath();
  }, [status]);

  useEffect(() => {
    if (!isInitialized && !loading) dispatch(initializeAuth());
  }, [dispatch, isInitialized, loading]);

  useEffect(() => {
    let active = true;
    applicationAccessApi
      .registrationInfo(language, applicationId)
      .then((response) => {
        if (active) {
          setRegistration({
            applicationId,
            application: response.data.application,
            isPublic: true,
            errorKey: "",
          });
        }
      })
      .catch((error) => {
        const lifecycle = classifyApplicationLifecycleError(error);
        if (active)
          setRegistration({
            applicationId,
            application:
              initialApplication?.id === applicationId
                ? initialApplication
                : null,
            isPublic: false,
            errorKey: lifecycle.terminal ? lifecycle.publicMessageKey : "",
          });
      });
    return () => {
      active = false;
    };
  }, [applicationId, initialApplication, language]);

  useEffect(() => {
    if (!isInitialized || loading) return undefined;
    if (!user || !tokens?.accessToken) return undefined;
    let active = true;
    const resolve = async () => {
      try {
        await applicationAccessApi.me(
          language,
          tokens.accessToken,
          applicationId,
        );
        if (active)
          setAccess({ key: accessKey, status: "ready", message: "" });
        return;
      } catch (accessError) {
        const accessFailure = classifyApplicationLifecycleError(accessError);
        if (accessFailure.terminal || !accessFailure.membershipRequired) {
          if (active)
            setAccess({
              key: accessKey,
              status: "denied",
              message: accessFailure.terminal
                ? t(accessFailure.publicMessageKey)
                : t("auth.applicationGate.deniedFallbackMessage"),
            });
          return;
        }
        try {
          const info = await applicationAccessApi.registrationInfo(
            language,
            applicationId,
          );
          if (active) {
            setRegistration({
              applicationId,
              application: info.data.application,
              isPublic: true,
              errorKey: "",
            });
          }
          if (!user.emailVerified) {
            if (active)
              setAccess({
                key: accessKey,
                status: "verification",
                message: "",
              });
            return;
          }
          await applicationAccessApi.join(
            language,
            tokens.accessToken,
            applicationId,
          );
          if (active)
            setAccess({ key: accessKey, status: "ready", message: "" });
        } catch (error) {
          const lifecycle = classifyApplicationLifecycleError(error);
          if (active)
            setAccess({
              key: accessKey,
              status: "denied",
              message: lifecycle.terminal
                ? t(lifecycle.publicMessageKey)
                : t("auth.applicationGate.deniedFallbackMessage"),
            });
        }
      }
    };
    void resolve();
    return () => {
      active = false;
    };
  }, [
    applicationId,
    accessKey,
    isInitialized,
    language,
    loading,
    tokens?.accessToken,
    t,
    user,
  ]);

  if (currentRegistration.errorKey)
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
        <PageState
          description={t(currentRegistration.errorKey)}
          title={t("applicationLifecycle.public.title")}
          type="empty"
        />
      </main>
    );

  if (!isInitialized || loading || status === "checking")
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50">
        <PageState type="loading" title={t("auth.applicationGate.gateLoading")} />
      </main>
    );
  if (status === "ready") return children;
  if (status === "anonymous")
    return (
      <ApplicationAuth
        application={currentRegistration.application}
        applicationId={applicationId}
        key={applicationId}
        registrationPublic={currentRegistration.isPublic}
        returnLocation={location}
        initialMode={
          new URLSearchParams(location.search).get("auth") === "register"
            ? "register"
            : "login"
        }
      />
    );
  if (status === "verification")
    return (
      <VerificationState
        application={currentRegistration.application}
        email={user?.email}
        key={applicationId}
        returnLocation={location}
      />
    );
  return (
    <DeniedState
      application={currentRegistration.application}
      key={applicationId}
      message={access.message}
      onLogout={() => dispatch(logoutUser())}
    />
  );
}

function ApplicationAuth({
  application,
  applicationId,
  registrationPublic,
  returnLocation,
  initialMode = "login",
}) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const language = useSelector((state) => state.ui.language);
  const [googleEnabled, setGoogleEnabled] = useState(env.googleOAuthEnabled);
  const [mode, setMode] = useState(initialMode);
  const [login, setLogin] = useState({ identifier: "", password: "" });
  const [register, setRegister] = useState(emptyRegistration);
  const [state, setState] = useState({
    loading: false,
    error: "",
    success: "",
  });
  const name = application?.name ?? t("auth.applicationGate.fallbackName");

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

  async function submitLogin(event) {
    event.preventDefault();
    setState({ loading: true, error: "", success: "" });
    const result = await dispatch(loginUser(login));
    if (loginUser.rejected.match(result))
      return setState({ loading: false, error: result.payload, success: "" });
    if (result.payload.requiresTwoFactor)
      return navigate("/auth/two-factor", { state: { from: returnLocation } });
    setState({
      loading: false,
      error: "",
      success: t("auth.applicationGate.loginSuccess"),
    });
  }

  async function submitRegister(event) {
    event.preventDefault();
    setState({ loading: true, error: "", success: "" });
    if (register.password !== register.confirmPassword)
      return setState({
        loading: false,
        error: t("auth.common.passwordMismatch"),
        success: "",
      });
    const body = Object.fromEntries(
      Object.entries(register).filter(
        ([key, value]) => key !== "confirmPassword" && value.trim(),
      ),
    );
    const result = await dispatch(
      registerApplicationUser({ applicationId, body }),
    );
    if (registerApplicationUser.rejected.match(result))
      return setState({ loading: false, error: result.payload, success: "" });
    await authApi
      .requestEmailVerification(language, { email: register.email })
      .catch(() => undefined);
    setState({
      loading: false,
      error: "",
      success: t("auth.applicationGate.registerSuccess"),
    });
  }

  const updateRegister = (key) => (event) =>
    setRegister((current) => ({ ...current, [key]: event.target.value }));

  return (
    <AuthFormPage
      eyebrow={t("auth.applicationGate.eyebrow")}
      title={
        mode === "login"
          ? t("auth.applicationGate.loginTitle", { name })
          : t("auth.applicationGate.registerTitle", { name })
      }
      subtitle={
        mode === "login"
          ? t("auth.applicationGate.loginSubtitle")
          : t("auth.applicationGate.registerSubtitle")
      }
    >
      <div className="mb-8 flex rounded-2xl bg-slate-100 p-1.5">
        <Tab active={mode === "login"} onClick={() => setMode("login")}>
          <KeyRound className="size-4" /> {t("auth.applicationGate.loginTab")}
        </Tab>
        {registrationPublic && (
          <Tab
            active={mode === "register"}
            onClick={() => setMode("register")}
          >
            <UserPlus className="size-4" /> {t("auth.applicationGate.registerTab")}
          </Tab>
        )}
      </div>
      {mode === "login" ? (
        <form className="space-y-5" onSubmit={submitLogin}>
          <FormField
            icon={AtSign}
            label={t("auth.signIn.identifierLabel")}
            onChange={(event) =>
              setLogin((current) => ({
                ...current,
                identifier: event.target.value,
              }))
            }
            required
            value={login.identifier}
          />
          <PasswordField
            label={t("auth.signIn.passwordLabel")}
            minLength={12}
            onChange={(event) =>
              setLogin((current) => ({
                ...current,
                password: event.target.value,
              }))
            }
            required
            value={login.password}
          />
          <Feedback error={state.error} success={state.success} />
          <SubmitButton loading={state.loading}>
            {t("auth.applicationGate.loginTab")}
          </SubmitButton>
          <div className="flex justify-between text-sm">
            <Link
              className="font-bold text-indigo-600"
              state={{ from: returnLocation }}
              to="/auth/forgot-password"
            >
              {t("auth.signIn.forgot")}
            </Link>
            <Link
              className="font-bold text-slate-500"
              state={{ from: returnLocation }}
              to="/auth/verify-email"
            >
              {t("auth.signIn.verify")}
            </Link>
          </div>
          <Button
            className="w-full"
            disabled={!googleEnabled}
            onClick={() =>
              window.location.assign(`${env.apiUrl}/${language}/auth/google`)
            }
            type="button"
            variant="secondary"
          >
            {t("auth.signIn.google")}
          </Button>
          <Link
            className="flex h-12 w-full items-center justify-center rounded-xl bg-slate-100 text-sm font-black text-slate-700"
            state={{ from: returnLocation }}
            to="/auth/sign-in"
          >
            {t("auth.applicationGate.qr")}
          </Link>
        </form>
      ) : (
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={submitRegister}>
          <FormField
            className="sm:col-span-1"
            label={t("auth.register.firstName")}
            onChange={updateRegister("firstName")}
            value={register.firstName}
          />
          <FormField
            className="sm:col-span-1"
            label={t("auth.register.lastName")}
            onChange={updateRegister("lastName")}
            value={register.lastName}
          />
          <FormField
            className="sm:col-span-1"
            label={t("auth.register.username")}
            minLength={3}
            onChange={updateRegister("username")}
            required
            value={register.username}
          />
          <FormField
            className="sm:col-span-1"
            label={t("auth.register.email")}
            onChange={updateRegister("email")}
            required
            type="email"
            value={register.email}
          />
          <PasswordField
            className="sm:col-span-1"
            label={t("auth.register.password")}
            minLength={12}
            onChange={updateRegister("password")}
            required
            value={register.password}
          />
          <PasswordField
            className="sm:col-span-1"
            label={t("auth.register.confirmPassword")}
            minLength={12}
            onChange={updateRegister("confirmPassword")}
            required
            value={register.confirmPassword}
          />
          <div className="sm:col-span-2 space-y-4">
            <Feedback error={state.error} success={state.success} />
            <SubmitButton loading={state.loading}>
              {t("auth.applicationGate.registerSubmit")}
            </SubmitButton>
          </div>
        </form>
      )}
    </AuthFormPage>
  );
}

function VerificationState({ application, email, returnLocation }) {
  const { t } = useTranslation();
  const name = application?.name ?? t("auth.applicationGate.fallbackName");
  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 p-6">
      <section className="w-full max-w-lg rounded-3xl bg-white p-8 text-center shadow-2xl">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-amber-100 text-amber-700">
          <AtSign className="size-7" />
        </span>
        <h1 className="mt-6 text-2xl font-black">
          {t("auth.applicationGate.verificationTitle")}
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          {t("auth.applicationGate.verificationDescription", {
            name,
            email,
          })}
        </p>
        <Link
          className="mt-7 inline-flex h-12 items-center justify-center rounded-xl bg-indigo-600 px-6 text-sm font-black text-white"
          state={{ from: returnLocation }}
          to="/auth/verify-email"
        >
          {t("auth.applicationGate.verificationAction")}
        </Link>
      </section>
    </main>
  );
}

function DeniedState({ application, message, onLogout }) {
  const { t } = useTranslation();
  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 p-6">
      <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-rose-100 text-rose-700">
          <LockKeyhole className="size-7" />
        </span>
        <h1 className="mt-6 text-2xl font-black">
          {t("auth.applicationGate.deniedTitle")}
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          {application?.name ? `${application.name}: ` : ""}
          {message || t("auth.applicationGate.deniedFallbackMessage")}
        </p>
        <div className="mt-7 flex justify-center gap-3">
          <Link
            className="inline-flex h-11 items-center rounded-xl border border-slate-200 px-5 text-sm font-black"
            to="/"
          >
            {t("auth.applicationGate.backToSmartWeb")}
          </Link>
          <Button onClick={onLogout} type="button" variant="primary">
            {t("auth.applicationGate.switchAccount")}
          </Button>
        </div>
      </section>
    </main>
  );
}

function Tab({ active, children, ...props }) {
  return (
    <button
      className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-black transition ${active ? "bg-white text-slate-950 shadow-sm" : "text-slate-500"}`}
      type="button"
      {...props}
    >
      {children}
    </button>
  );
}

export default ApplicationAuthGate;
