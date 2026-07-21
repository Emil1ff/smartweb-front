import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { authApi } from "@/services/api";
import { useAppSelector } from "@/store/exports";
import { InlineFeedback, SecurityCard } from "./SecurityCard";

export function AccountPanel() {
  const { t } = useTranslation();
  const { user, tokens } = useAppSelector((state) => state.auth);
  const language = useAppSelector((state) => state.ui.language);
  const [state, setState] = useState({
    loading: false,
    error: null,
    success: null,
  });
  async function verify() {
    setState({ loading: true, error: null, success: null });
    try {
      const response = await authApi.requestEmailVerification(language, {
        email: user.email,
      });
      setState({ loading: false, error: null, success: response.message });
    } catch (error) {
      setState({ loading: false, error: error.message, success: null });
    }
  }
  return (
    <SecurityCard
      action={
        !user?.emailVerified && (
          <Button disabled={state.loading} onClick={verify} variant="secondary">
            {t("security.account.verify")}
          </Button>
        )
      }
      description={t("security.account.description")}
      title={t("security.account.title")}
    >
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <Info
          label={t("security.account.username")}
          value={`@${user?.username}`}
        />
        <Info label={t("security.account.email")} value={user?.email} />
        <Info
          label={t("security.account.phone")}
          value={user?.phoneNumber || "—"}
        />
        <Info
          label={t("security.account.emailStatus")}
          value={
            user?.emailVerified
              ? t("security.account.verified")
              : t("security.account.pending")
          }
        />
        <Info label={t("security.account.session")} value={tokens?.sessionId} />
        <Info
          label={t("security.account.twoFactor")}
          value={
            user?.security?.twoFactorEnabled
              ? t("security.account.enabled")
              : t("security.account.disabled")
          }
        />
      </dl>
      <div className="mt-4">
        <InlineFeedback error={state.error} success={state.success} />
      </div>
    </SecurityCard>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </dt>
      <dd className="mt-1 break-all font-medium text-slate-800 dark:text-slate-200">
        {value}
      </dd>
    </div>
  );
}
