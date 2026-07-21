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

export function PasswordPanel() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { tokens } = useAppSelector((state) => state.auth);
  const language = useAppSelector((state) => state.ui.language);
  const [form, setForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [state, setState] = useState({ loading: false, error: null });
  async function submit(event) {
    event.preventDefault();
    setState({ loading: true, error: null });
    if (form.newPassword !== form.confirmPassword)
      return setState({
        loading: false,
        error: t("auth.common.passwordMismatch"),
      });
    try {
      await authApi.changePassword(language, tokens.accessToken, {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      dispatch(clearAuthenticatedSession());
      navigate("/auth/sign-in", { replace: true });
    } catch (error) {
      setState({ loading: false, error: error.message });
    }
  }
  return (
    <SecurityCard
      description={t("security.password.description")}
      title={t("security.password.title")}
    >
      <form className="grid gap-4 sm:grid-cols-3" onSubmit={submit}>
        <PasswordInput
          label={t("security.password.current")}
          onChange={(value) => setForm({ ...form, currentPassword: value })}
          value={form.currentPassword}
        />
        <PasswordInput
          label={t("security.password.new")}
          minLength={12}
          onChange={(value) => setForm({ ...form, newPassword: value })}
          value={form.newPassword}
        />
        <PasswordInput
          label={t("security.password.confirm")}
          minLength={12}
          onChange={(value) => setForm({ ...form, confirmPassword: value })}
          value={form.confirmPassword}
        />
        <div className="sm:col-span-3">
          <InlineFeedback error={state.error} />
        </div>
        <div className="sm:col-span-3">
          <Button disabled={state.loading} type="submit">
            {state.loading
              ? t("auth.common.loading")
              : t("security.password.submit")}
          </Button>
        </div>
      </form>
    </SecurityCard>
  );
}

function PasswordInput({ label, minLength = 8, onChange, value }) {
  return (
    <label className="space-y-2">
      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </span>
      <input
        autoComplete="new-password"
        className="field w-full"
        minLength={minLength}
        onChange={(event) => onChange(event.target.value)}
        required
        type="password"
        value={value}
      />
    </label>
  );
}
