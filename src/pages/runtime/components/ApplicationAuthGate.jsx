import {
  AtSign,
  CheckCircle2,
  KeyRound,
  Layers3,
  LoaderCircle,
  LockKeyhole,
  UserPlus,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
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
  const { applicationId: routeApplicationId } = useParams();
  const applicationId = explicitApplicationId ?? routeApplicationId;
  const location = useLocation();
  const dispatch = useDispatch();
  const language = useSelector((state) => state.ui.language);
  const { user, tokens, loading, isInitialized } = useSelector(
    (state) => state.auth,
  );
  const [application, setApplication] = useState(initialApplication);
  const [registrationPublic, setRegistrationPublic] = useState(
    initialApplication?.registrationMode === "PUBLIC",
  );
  const [access, setAccess] = useState({
    status: "checking",
    message: "",
    userId: null,
  });
  const returnPath = `${location.pathname}${location.search}${location.hash}`;

  useEffect(() => {
    rememberAuthReturnPath(returnPath);
  }, [returnPath]);

  useEffect(() => {
    if (access.status === "ready") clearAuthReturnPath();
  }, [access.status]);

  useEffect(() => {
    if (!isInitialized && !loading) dispatch(initializeAuth());
  }, [dispatch, isInitialized, loading]);

  useEffect(() => {
    let active = true;
    applicationAccessApi
      .registrationInfo(language, applicationId)
      .then((response) => {
        if (active) {
          setApplication(response.data.application);
          setRegistrationPublic(true);
        }
      })
      .catch(() => {
        if (active) setRegistrationPublic(false);
      });
    return () => {
      active = false;
    };
  }, [applicationId, language]);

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
          setAccess({ status: "ready", message: "", userId: user.id });
        return;
      } catch {
        try {
          const info = await applicationAccessApi.registrationInfo(
            language,
            applicationId,
          );
          if (active) {
            setApplication(info.data.application);
            setRegistrationPublic(true);
          }
          if (!user.emailVerified) {
            if (active)
              setAccess({
                status: "verification",
                message: "Tətbiqə qoşulmaq üçün e-poçt ünvanınızı təsdiqləyin.",
                userId: user.id,
              });
            return;
          }
          await applicationAccessApi.join(
            language,
            tokens.accessToken,
            applicationId,
          );
          if (active)
            setAccess({ status: "ready", message: "", userId: user.id });
        } catch (error) {
          if (active)
            setAccess({
              status: "denied",
              message: error.message,
              userId: user.id,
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
    isInitialized,
    language,
    loading,
    tokens?.accessToken,
    user,
  ]);

  const status = !user
    ? "anonymous"
    : access.userId === user.id
      ? access.status
      : "checking";
  if (!isInitialized || loading || status === "checking")
    return <GateState title="Giriş yoxlanılır" />;
  if (status === "ready") return children;
  if (status === "anonymous")
    return (
      <ApplicationAuth
        application={application}
        applicationId={applicationId}
        registrationPublic={registrationPublic}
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
        application={application}
        email={user?.email}
        returnLocation={location}
      />
    );
  return (
    <DeniedState
      application={application}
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
  const name = application?.name ?? "Bu tətbiq";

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
      success: "Giriş uğurludur. Tətbiq icazəsi yoxlanılır...",
    });
  }

  async function submitRegister(event) {
    event.preventDefault();
    setState({ loading: true, error: "", success: "" });
    if (register.password !== register.confirmPassword)
      return setState({
        loading: false,
        error: "Şifrələr eyni deyil.",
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
      success:
        "Hesab yaradıldı. E-poçtunuza göndərilən linklə ünvanınızı təsdiqləyin.",
    });
  }

  const updateRegister = (key) => (event) =>
    setRegister((current) => ({ ...current, [key]: event.target.value }));
  return (
    <main className="grid min-h-screen bg-slate-950 lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden overflow-hidden p-14 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(79,70,229,.42),transparent_34%),radial-gradient(circle_at_80%_70%,rgba(6,182,212,.25),transparent_30%)]" />
        <div className="relative flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            <Layers3 className="size-5" />
          </span>
          <div>
            <p className="font-black">{name}</p>
            <p className="text-xs text-slate-400">Powered by SmartWeb</p>
          </div>
        </div>
        <div className="relative max-w-xl">
          <p className="text-xs font-black uppercase tracking-[.24em] text-cyan-300">
            Təhlükəsiz tətbiq girişi
          </p>
          <h1 className="mt-5 text-6xl font-black tracking-[-.06em]">
            İş məkanınıza daxil olun.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-400">
            Bu hesab yalnız icazə verilmiş tətbiq məlumatlarına və sizə təyin
            edilmiş funksiyalara çıxış verir.
          </p>
        </div>
        <p className="relative text-xs text-slate-500">
          Mərkəzi identity · Application-scoped access · RBAC
        </p>
      </section>
      <section className="flex min-h-screen items-center bg-white px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-lg">
          <div className="mb-9 lg:hidden">
            <p className="text-xl font-black">{name}</p>
            <p className="text-sm text-slate-500">Tətbiq hesabı</p>
          </div>
          <div className="mb-8 flex rounded-2xl bg-slate-100 p-1.5">
            <Tab active={mode === "login"} onClick={() => setMode("login")}>
              <KeyRound className="size-4" /> Daxil ol
            </Tab>
            {registrationPublic && (
              <Tab
                active={mode === "register"}
                onClick={() => setMode("register")}
              >
                <UserPlus className="size-4" /> Hesab yarat
              </Tab>
            )}
          </div>
          {mode === "login" ? (
            <form className="space-y-5" onSubmit={submitLogin}>
              <Heading
                title="Xoş gəlmisiniz"
                text={`${name} sisteminə davam etmək üçün hesabınıza daxil olun.`}
              />
              <Field
                icon={AtSign}
                label="E-poçt, istifadəçi adı və ya telefon"
                onChange={(event) =>
                  setLogin((current) => ({
                    ...current,
                    identifier: event.target.value,
                  }))
                }
                required
                value={login.identifier}
              />
              <Field
                icon={LockKeyhole}
                label="Şifrə"
                minLength={12}
                onChange={(event) =>
                  setLogin((current) => ({
                    ...current,
                    password: event.target.value,
                  }))
                }
                required
                type="password"
                value={login.password}
              />
              <Feedback state={state} />
              <Submit loading={state.loading}>Daxil ol</Submit>
              <div className="flex justify-between text-sm">
                <Link
                  className="font-bold text-indigo-600"
                  state={{ from: returnLocation }}
                  to="/auth/forgot-password"
                >
                  Şifrəni unutmusunuz?
                </Link>
                <Link
                  className="font-bold text-slate-500"
                  state={{ from: returnLocation }}
                  to="/auth/verify-email"
                >
                  E-poçtu təsdiqlə
                </Link>
              </div>
              <button
                className="h-12 w-full rounded-xl border border-slate-200 text-sm font-black text-slate-700 disabled:opacity-40"
                disabled={!googleEnabled}
                onClick={() =>
                  window.location.assign(
                    `${env.apiUrl}/${language}/auth/google`,
                  )
                }
                type="button"
              >
                Google ilə davam et
              </button>
              <Link
                className="flex h-12 w-full items-center justify-center rounded-xl bg-slate-100 text-sm font-black text-slate-700"
                state={{ from: returnLocation }}
                to="/auth/sign-in"
              >
                QR ilə daxil ol
              </Link>
            </form>
          ) : (
            <form
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={submitRegister}
            >
              <div className="sm:col-span-2">
                <Heading
                  title="Yeni hesab"
                  text={`${name} üçün təhlükəsiz istifadəçi hesabı yaradın.`}
                />
              </div>
              <Field
                label="Ad"
                onChange={updateRegister("firstName")}
                value={register.firstName}
              />
              <Field
                label="Soyad"
                onChange={updateRegister("lastName")}
                value={register.lastName}
              />
              <Field
                label="İstifadəçi adı"
                minLength={3}
                onChange={updateRegister("username")}
                required
                value={register.username}
              />
              <Field
                label="E-poçt"
                onChange={updateRegister("email")}
                required
                type="email"
                value={register.email}
              />
              <Field
                label="Şifrə"
                minLength={12}
                onChange={updateRegister("password")}
                required
                type="password"
                value={register.password}
              />
              <Field
                label="Şifrənin təkrarı"
                minLength={12}
                onChange={updateRegister("confirmPassword")}
                required
                type="password"
                value={register.confirmPassword}
              />
              <div className="sm:col-span-2">
                <Feedback state={state} />
                <Submit loading={state.loading}>Hesab yarat</Submit>
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}

function VerificationState({ application, email, returnLocation }) {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 p-6">
      <section className="w-full max-w-lg rounded-3xl bg-white p-8 text-center shadow-2xl">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-amber-100 text-amber-700">
          <AtSign className="size-7" />
        </span>
        <h1 className="mt-6 text-2xl font-black">E-poçtunuzu təsdiqləyin</h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          {application?.name ?? "Tətbiq"} sisteminə qoşulmaq üçün{" "}
          <strong>{email}</strong> ünvanını təsdiqləməlisiniz.
        </p>
        <Link
          className="mt-7 inline-flex h-12 items-center justify-center rounded-xl bg-indigo-600 px-6 text-sm font-black text-white"
          state={{ from: returnLocation }}
          to="/auth/verify-email"
        >
          Təsdiq səhifəsinə keç
        </Link>
      </section>
    </main>
  );
}

function DeniedState({ application, message, onLogout }) {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 p-6">
      <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-rose-100 text-rose-700">
          <LockKeyhole className="size-7" />
        </span>
        <h1 className="mt-6 text-2xl font-black">Giriş icazəsi yoxdur</h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          {application?.name ? `${application.name}: ` : ""}
          {message ||
            "Bu tətbiq yalnız dəvət olunmuş istifadəçilər üçün açıqdır."}
        </p>
        <div className="mt-7 flex justify-center gap-3">
          <Link
            className="inline-flex h-11 items-center rounded-xl border border-slate-200 px-5 text-sm font-black"
            to="/"
          >
            SmartWeb-ə qayıt
          </Link>
          <button
            className="h-11 rounded-xl bg-slate-950 px-5 text-sm font-black text-white"
            onClick={onLogout}
            type="button"
          >
            Başqa hesab
          </button>
        </div>
      </section>
    </main>
  );
}

function GateState({ title }) {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 text-white">
      <div className="text-center">
        <LoaderCircle className="mx-auto size-9 animate-spin text-cyan-300" />
        <p className="mt-4 text-sm font-bold">{title}</p>
      </div>
    </main>
  );
}
function Heading({ title, text }) {
  return (
    <div className="mb-7">
      <h1 className="text-3xl font-black tracking-tight text-slate-950">
        {title}
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">{text}</p>
    </div>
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
function Field({ icon: Icon, label, ...props }) {
  return (
    <label className="block text-sm font-bold text-slate-700">
      <span>{label}</span>
      <span className="relative mt-2 block">
        {Icon && (
          <Icon className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        )}
        <input
          className={`h-12 w-full rounded-xl border border-slate-200 px-4 outline-none transition focus:border-indigo-500 ${Icon ? "pl-10" : ""}`}
          {...props}
        />
      </span>
    </label>
  );
}
function Submit({ loading, children }) {
  return (
    <button
      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-black text-white shadow-lg shadow-indigo-200 disabled:opacity-60"
      disabled={loading}
      type="submit"
    >
      {loading ? (
        <LoaderCircle className="size-4 animate-spin" />
      ) : (
        <CheckCircle2 className="size-4" />
      )}
      {children}
    </button>
  );
}
function Feedback({ state }) {
  if (!state.error && !state.success) return null;
  return (
    <p
      className={`mb-4 rounded-xl p-3 text-sm font-bold ${state.error ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}
    >
      {state.error || state.success}
    </p>
  );
}

export default ApplicationAuthGate;
