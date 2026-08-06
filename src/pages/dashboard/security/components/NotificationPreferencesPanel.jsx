import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { notificationApi } from "@/services/api";
import { useAppSelector } from "@/store/exports";
import { InlineFeedback, SecurityCard } from "./SecurityCard";

const PREF_KEYS = [
  { key: "email", labelKey: "security.notifications.email" },
  { key: "security", labelKey: "security.notifications.security" },
  { key: "marketing", labelKey: "security.notifications.marketing" },
  { key: "push", labelKey: "security.notifications.push" },
  { key: "sms", labelKey: "security.notifications.sms" },
];

const DEFAULTS = {
  email: true,
  sms: false,
  push: false,
  marketing: false,
  security: true,
};

export function NotificationPreferencesPanel() {
  const { t } = useTranslation();
  const language = useAppSelector((state) => state.ui.language);
  const token = useAppSelector((state) => state.auth.tokens?.accessToken);
  const [prefs, setPrefs] = useState(DEFAULTS);
  const [state, setState] = useState({
    loading: true,
    saving: false,
    error: null,
    success: null,
  });

  useEffect(() => {
    let active = true;
    setState((current) => ({ ...current, loading: true, error: null }));
    notificationApi
      .preferences(language, token)
      .then((response) => {
        if (!active) return;
        const next = response.data?.preferences;
        setPrefs({
          email: next?.email ?? DEFAULTS.email,
          sms: next?.sms ?? DEFAULTS.sms,
          push: next?.push ?? DEFAULTS.push,
          marketing: next?.marketing ?? DEFAULTS.marketing,
          security: next?.security ?? DEFAULTS.security,
        });
        setState((current) => ({ ...current, loading: false }));
      })
      .catch((error) => {
        if (!active) return;
        setState({
          loading: false,
          saving: false,
          error: error.message,
          success: null,
        });
      });
    return () => {
      active = false;
    };
  }, [language, token]);

  function toggle(key) {
    setPrefs((current) => ({ ...current, [key]: !current[key] }));
    setState((current) => ({ ...current, success: null, error: null }));
  }

  async function save() {
    setState({ loading: false, saving: true, error: null, success: null });
    try {
      const response = await notificationApi.updatePreferences(
        language,
        token,
        prefs,
      );
      const next = response.data?.preferences ?? prefs;
      setPrefs({
        email: next.email,
        sms: next.sms,
        push: next.push,
        marketing: next.marketing,
        security: next.security,
      });
      setState({
        loading: false,
        saving: false,
        error: null,
        success: response.message || t("security.notifications.saved"),
      });
    } catch (error) {
      setState({
        loading: false,
        saving: false,
        error: error.message,
        success: null,
      });
    }
  }

  return (
    <SecurityCard
      action={
        <Button disabled={state.loading || state.saving} onClick={save}>
          {state.saving
            ? t("security.notifications.saving")
            : t("security.notifications.save")}
        </Button>
      }
      description={t("security.notifications.description")}
      title={t("security.notifications.title")}
    >
      {state.loading ? (
        <p className="text-sm text-slate-500">
          {t("security.notifications.loading")}
        </p>
      ) : (
        <ul className="space-y-3">
          {PREF_KEYS.map(({ key, labelKey }) => (
            <li
              className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800"
              key={key}
            >
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {t(labelKey)}
                </p>
              </div>
              <button
                aria-pressed={prefs[key]}
                className={`relative h-7 w-12 rounded-full transition ${prefs[key] ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-700"}`}
                onClick={() => toggle(key)}
                type="button"
              >
                <span
                  className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition ${prefs[key] ? "left-5" : "left-0.5"}`}
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4">
        <InlineFeedback error={state.error} success={state.success} />
      </div>
    </SecurityCard>
  );
}
