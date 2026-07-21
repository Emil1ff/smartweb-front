import { useTranslation } from "react-i18next";
import { AccountPanel } from "./components/AccountPanel";
import { AuditPanel } from "./components/AuditPanel";
import { PasswordPanel } from "./components/PasswordPanel";
import { SessionsPanel } from "./components/SessionsPanel";
import { TwoFactorPanel } from "./components/TwoFactorPanel";

export function SecurityPage() {
  const { t } = useTranslation();
  return (
    <div className="dashboard-page">
      <header className="mb-7">
        <p className="text-sm font-semibold text-blue-600">
          {t("security.eyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
          {t("security.title")}
        </h1>
        <p className="mt-2 text-slate-500">{t("security.subtitle")}</p>
      </header>
      <div className="space-y-5">
        <AccountPanel />
        <PasswordPanel />
        <TwoFactorPanel />
        <SessionsPanel />
        <AuditPanel />
      </div>
    </div>
  );
}

export default SecurityPage;
