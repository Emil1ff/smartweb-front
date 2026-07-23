import { AlertTriangle } from "lucide-react";

export function BootstrapFailureNotice({ message, onRetry }) {
  return (
    <Notice>
      <p className="font-bold">Avtomatik quraşdırma tamamlanmadı</p>
      <p className="mt-1">{message}</p>
      <button
        className="mt-2 font-bold text-amber-950 underline underline-offset-2"
        onClick={onRetry}
        type="button"
      >
        Əsas sistemi yenidən qur
      </button>
    </Notice>
  );
}

export function LegacySplitNotice({ count }) {
  return (
    <Notice>
      <p className="font-bold">Köhnə quruluş aşkarlandı</p>
      <p className="mt-1">
        Bu workspace-də {count} ayrı sistem var. Yeni axında Admin, Resident və
        digər auditoriyalar ayrıca sistem deyil, eyni sistemin əlaqəli panelləri
        kimi yaradılır. Mövcud məlumat avtomatik birləşdirilmir.
      </p>
    </Notice>
  );
}

function Notice({ children }) {
  return (
    <div
      className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
      role="alert"
    >
      <AlertTriangle className="mt-0.5 size-5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
