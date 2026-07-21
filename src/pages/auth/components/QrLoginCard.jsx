import {
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
  ScanLine,
  Smartphone,
} from "lucide-react";
import { useTranslation } from "react-i18next";

export function QrLoginCard({ qr, remainingSeconds, onRefresh }) {
  const { t } = useTranslation();
  return (
    <div className="w-full rounded-3xl border border-white/12 bg-slate-950/50 p-4 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-xl border border-cyan-300/15 bg-cyan-300/10 text-cyan-300">
          <ScanLine className="size-4.5" />
        </span>
        <div>
          <h2 className="text-sm font-bold text-white">{t("auth.qr.title")}</h2>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {t("auth.qr.shortSubtitle")}
          </p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-[minmax(112px,0.9fr)_1fr] gap-4">
        <QrState onRefresh={onRefresh} qr={qr} t={t} />
        <div className="flex min-w-0 flex-col">
          <div className="flex items-start justify-between gap-2 rounded-xl border border-white/8 bg-white/5 px-3 py-2.5 text-[11px] leading-4 text-slate-300">
            <span className="flex min-w-0 items-start gap-2">
              <Smartphone className="mt-0.5 size-3.5 shrink-0 text-cyan-300" />
              <span>
                {qr.status === "SCANNED"
                  ? t("auth.qr.scanned")
                  : t("auth.qr.waiting")}
              </span>
            </span>
            {qr.data && !["EXPIRED", "DENIED"].includes(qr.status) && (
              <strong className="shrink-0 rounded-md bg-white/10 px-1.5 py-0.5 text-white">
                {remainingSeconds}s
              </strong>
            )}
          </div>
          <div className="mt-3 grid flex-1 content-center gap-2">
            {[
              t("auth.qr.mobileStep1"),
              t("auth.qr.mobileStep2"),
              t("auth.qr.mobileStep3"),
            ].map((text, index) => (
              <div
                className="flex items-center gap-2 text-[10px] text-slate-400"
                key={text}
              >
                <span className="grid size-5 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 font-bold text-sky-200">
                  {index + 1}
                </span>
                {text}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function QrState({ qr, onRefresh, t }) {
  if (qr.loading)
    return (
      <div className="grid aspect-square place-items-center rounded-2xl bg-white">
        <LoaderCircle className="size-7 animate-spin text-indigo-600" />
      </div>
    );
  if (!qr.data || ["EXPIRED", "DENIED"].includes(qr.status))
    return (
      <div className="grid aspect-square place-items-center rounded-2xl bg-white p-3 text-center">
        <div>
          <RefreshCw className="mx-auto size-6 text-slate-400" />
          <p className="mt-2 text-[10px] font-semibold leading-4 text-slate-600">
            {qr.error || t("auth.qr.expired")}
          </p>
          <button
            className="mt-2 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[10px] font-bold text-white"
            onClick={onRefresh}
            type="button"
          >
            {t("auth.qr.refresh")}
          </button>
        </div>
      </div>
    );
  return (
    <div className="relative rounded-2xl bg-white p-2">
      <img
        alt="SmartWeb QR login"
        className="aspect-square w-full rounded-xl"
        src={qr.data.qrCodeDataUrl}
      />
      {qr.status === "SCANNED" && (
        <span className="absolute inset-2 grid place-items-center rounded-xl bg-slate-950/80 text-white">
          <span className="px-2 text-center">
            <CheckCircle2 className="mx-auto size-7 text-emerald-400" />
            <strong className="mt-1 block text-[10px] leading-4">
              {t("auth.qr.confirmOnPhone")}
            </strong>
          </span>
        </span>
      )}
    </div>
  );
}
