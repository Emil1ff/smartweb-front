import { BellRing, ShieldAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { markNotificationRead } from "@/store/slices/notificationsSlice";

const AUTO_DISMISS_MS = 8_000;

/**
 * Live popup for platform/application notification.created events.
 * Uses event.data preview from the live gateway when present.
 */
export function NotificationLiveToast() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const onEvent = (event) => {
      const detail = event.detail;
      if (!detail?.type?.includes("notification.created")) return;
      const data = detail.data ?? {};
      const title = typeof data.title === "string" ? data.title : null;
      const message = typeof data.message === "string" ? data.message : null;
      if (!title && !message) return;
      setToast({
        id: detail.id,
        title: title || "New notification",
        message: message || "",
        type: data.type || "INFO",
        actionUrl: data.actionUrl,
        recipientId: data.recipientId,
      });
    };
    window.addEventListener("smartweb:domain-event", onEvent);
    return () => window.removeEventListener("smartweb:domain-event", onEvent);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;

  const security = toast.type === "SECURITY";

  async function openToast() {
    if (toast.recipientId) {
      try {
        await dispatch(markNotificationRead(toast.recipientId));
      } catch {
        // Bell list refresh remains the source of truth.
      }
    }
    setToast(null);
    if (toast.actionUrl?.startsWith("/") && !toast.actionUrl.startsWith("//")) {
      navigate(toast.actionUrl);
    }
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[80] flex justify-center px-4 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:justify-end">
      <div
        className="pointer-events-auto w-full max-w-sm animate-[slideUp_0.28s_ease-out] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15 dark:border-slate-700 dark:bg-slate-950"
        role="status"
      >
        <div className="flex items-start gap-3 p-4">
          <span
            className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl ${
              security
                ? "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300"
                : "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300"
            }`}
          >
            {security ? (
              <ShieldAlert className="size-5" />
            ) : (
              <BellRing className="size-5" />
            )}
          </span>
          <button
            className="min-w-0 flex-1 text-left"
            onClick={() => void openToast()}
            type="button"
          >
            <strong className="block text-sm font-bold text-slate-900 dark:text-white">
              {toast.title}
            </strong>
            {toast.message ? (
              <p className="mt-1 line-clamp-3 text-xs leading-5 text-slate-500">
                {toast.message}
              </p>
            ) : null}
          </button>
          <button
            aria-label="Dismiss"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
            onClick={() => setToast(null)}
            type="button"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
      <style>{`@keyframes slideUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}`}</style>
    </div>
  );
}
