import { useState } from "react";
import { QrCode, ScanLine, ShieldCheck, ShieldX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { authApi } from "@/services/api";
import { useAppSelector } from "@/store/exports";

function normalizeToken(value) {
  try {
    const url = new URL(value);
    return url.searchParams.get("token") ?? value.trim();
  } catch {
    return value.trim();
  }
}

export function QrLoginApprovalPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const { tokens } = useAppSelector((state) => state.auth);
  const language = useAppSelector((state) => state.ui.language);
  const [token, setToken] = useState(params.get("token") ?? "");
  const [scanned, setScanned] = useState(null);
  const [state, setState] = useState({
    loading: false,
    error: null,
    success: null,
  });
  async function action(kind) {
    setState({ loading: true, error: null, success: null });
    try {
      const challengeToken = normalizeToken(token);
      const response =
        kind === "scan"
          ? await authApi.qrScan(language, tokens.accessToken, {
              challengeToken,
            })
          : kind === "approve"
            ? await authApi.qrApprove(language, tokens.accessToken, {
                challengeToken,
              })
            : await authApi.qrDeny(language, tokens.accessToken, {
                challengeToken,
              });
      if (kind === "scan") setScanned(response.data);
      setState({ loading: false, error: null, success: response.message });
    } catch (error) {
      setState({ loading: false, error: error.message, success: null });
    }
  }
  return (
    <div className="dashboard-page mx-auto max-w-4xl">
      <header className="mb-7">
        <p className="text-sm font-semibold text-blue-600">
          {t("qrApproval.eyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
          {t("qrApproval.title")}
        </h1>
        <p className="mt-2 text-slate-500">{t("qrApproval.subtitle")}</p>
      </header>
      <section className="dashboard-surface p-6 sm:p-8">
        <span className="grid size-12 place-items-center rounded-xl bg-blue-50 text-blue-600">
          <QrCode />
        </span>
        <label className="mt-5 block space-y-2">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {t("qrApproval.token")}
          </span>
          <textarea
            className="field min-h-28 w-full resize-y"
            onChange={(event) => {
              setToken(event.target.value);
              setScanned(null);
            }}
            placeholder="smartweb://qr-login?token=..."
            value={token}
          />
        </label>
        {state.error && (
          <p
            className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
            role="alert"
          >
            {state.error}
          </p>
        )}
        {state.success && (
          <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
            {state.success}
          </p>
        )}
        {scanned && (
          <div className="mt-4 rounded-xl border border-slate-200 p-4 text-sm">
            <strong>{t("qrApproval.browser")}</strong>
            <p className="mt-1 text-slate-500">
              {scanned.browser?.ipAddress || "—"} ·{" "}
              {scanned.browser?.device?.platform || "—"}
            </p>
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          {!scanned ? (
            <Button
              disabled={state.loading || !token.trim()}
              onClick={() => action("scan")}
            >
              <ScanLine className="size-4" />
              {t("qrApproval.scan")}
            </Button>
          ) : (
            <>
              <Button
                disabled={state.loading}
                onClick={() => action("approve")}
              >
                <ShieldCheck className="size-4" />
                {t("qrApproval.approve")}
              </Button>
              <Button
                disabled={state.loading}
                onClick={() => action("deny")}
                variant="danger"
              >
                <ShieldX className="size-4" />
                {t("qrApproval.deny")}
              </Button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export default QrLoginApprovalPage;
