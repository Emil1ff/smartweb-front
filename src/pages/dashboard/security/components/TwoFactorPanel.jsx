import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { authApi } from "@/services/api";
import {
  clearAuthenticatedSession,
  useAppDispatch,
  useAppSelector,
} from "@/store/exports";
import { InlineFeedback, SecurityCard } from "./SecurityCard";

export function TwoFactorPanel() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user, tokens } = useAppSelector((state) => state.auth);
  const language = useAppSelector((state) => state.ui.language);
  const enabled = user?.security?.twoFactorEnabled;
  const [setup, setSetup] = useState(null);
  const [recoveryCodes, setRecoveryCodes] = useState(null);
  const [form, setForm] = useState({ code: "", password: "" });
  const [state, setState] = useState({
    loading: false,
    error: null,
    success: null,
  });
  const call = async (operation) => {
    setState({ loading: true, error: null, success: null });
    try {
      return await operation();
    } catch (error) {
      setState({ loading: false, error: error.message, success: null });
      return null;
    }
  };
  async function beginSetup() {
    const response = await call(() =>
      authApi.setupTwoFactor(language, tokens.accessToken),
    );
    if (response) {
      setSetup(response.data);
      setState({ loading: false, error: null, success: response.message });
    }
  }
  async function enable() {
    const response = await call(() =>
      authApi.enableTwoFactor(language, tokens.accessToken, {
        code: form.code,
      }),
    );
    if (response) {
      setRecoveryCodes(response.data.recoveryCodes);
      setState({ loading: false, error: null, success: response.message });
    }
  }
  async function disable() {
    const response = await call(() =>
      authApi.disableTwoFactor(language, tokens.accessToken, form),
    );
    if (response) {
      dispatch(clearAuthenticatedSession());
      navigate("/auth/sign-in", { replace: true });
    }
  }
  async function regenerate() {
    const response = await call(() =>
      authApi.regenerateRecoveryCodes(language, tokens.accessToken, form),
    );
    if (response) {
      setRecoveryCodes(response.data.recoveryCodes);
      setState({ loading: false, error: null, success: response.message });
    }
  }
  function finishAfterEnable() {
    dispatch(clearAuthenticatedSession());
    navigate("/auth/sign-in", { replace: true });
  }
  return (
    <SecurityCard
      description={t("security.twoFactor.description")}
      title={t("security.twoFactor.title")}
    >
      <InlineFeedback error={state.error} success={state.success} />
      {recoveryCodes ? (
        <div className="mt-4">
          <p className="text-sm font-semibold text-amber-700">
            {t("security.twoFactor.saveCodes")}
          </p>
          <div className="mt-3 grid gap-2 rounded-xl bg-slate-950 p-4 font-mono text-sm text-white sm:grid-cols-2">
            {recoveryCodes.map((code) => (
              <code key={code}>{code}</code>
            ))}
          </div>
          {!enabled && (
            <Button className="mt-4" onClick={finishAfterEnable}>
              {t("security.twoFactor.signInAgain")}
            </Button>
          )}
        </div>
      ) : enabled ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Input
            label={t("security.twoFactor.password")}
            onChange={(value) => setForm({ ...form, password: value })}
            type="password"
            value={form.password}
          />
          <Input
            label={t("security.twoFactor.code")}
            onChange={(value) => setForm({ ...form, code: value })}
            value={form.code}
          />
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <Button
              disabled={state.loading}
              onClick={regenerate}
              variant="secondary"
            >
              {t("security.twoFactor.regenerate")}
            </Button>
            <Button disabled={state.loading} onClick={disable} variant="danger">
              {t("security.twoFactor.disable")}
            </Button>
          </div>
        </div>
      ) : setup ? (
        <div className="mt-4 grid gap-6 md:grid-cols-[220px_1fr]">
          <img
            alt="TOTP QR"
            className="size-55 rounded-xl border border-slate-200"
            src={setup.qrCodeDataUrl}
          />
          <div>
            <p className="text-sm text-slate-500">
              {t("security.twoFactor.scan")}
            </p>
            <code className="mt-3 block break-all rounded-lg bg-slate-100 p-3 text-xs">
              {setup.secret}
            </code>
            <div className="mt-4">
              <Input
                label={t("security.twoFactor.code")}
                onChange={(value) => setForm({ ...form, code: value })}
                value={form.code}
              />
            </div>
            <Button className="mt-4" disabled={state.loading} onClick={enable}>
              {t("security.twoFactor.enable")}
            </Button>
          </div>
        </div>
      ) : (
        <Button className="mt-4" disabled={state.loading} onClick={beginSetup}>
          {t("security.twoFactor.setup")}
        </Button>
      )}
    </SecurityCard>
  );
}

function Input({ label, onChange, type = "text", value }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </span>
      <input
        className="field w-full"
        minLength={type === "password" ? 8 : 6}
        onChange={(event) => onChange(event.target.value)}
        type={type}
        value={value}
      />
    </label>
  );
}
