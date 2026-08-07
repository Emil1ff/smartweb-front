import {
  CalendarCheck,
  Check,
  Clock3,
  RefreshCw,
  Stethoscope,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { capabilitiesApi } from "@/services/api";
import { liveMatchesApplication, liveTypeStartsWith } from "@/utils/liveEvents";

const statusLabels = {
  PENDING: "Təsdiq gözləyir",
  CONFIRMED: "Təsdiqlənib",
  CANCELLED: "Ləğv edilib",
  COMPLETED: "Tamamlanıb",
  NO_SHOW: "Gəlməyib",
};

export function RuntimeAppointments({ applicationId, capability, panelId }) {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [providers, setProviders] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [providerMembershipId, setProviderMembershipId] = useState("");
  const [startAt, setStartAt] = useState("");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const scopes = useMemo(
    () => new Set(capability.audienceScopes ?? []),
    [capability.audienceScopes],
  );
  const canBook = scopes.has("PARTICIPANT");
  const canManage =
    scopes.has("INITIATOR") || scopes.has("MODERATOR");

  const load = useCallback(
    async (signal) => {
      setStatus("loading");
      setError("");
      try {
        const [providerResponse, appointmentResponse] = await Promise.all([
          capabilitiesApi.appointmentProviders(
            language,
            token,
            applicationId,
            panelId,
            signal,
          ),
          capabilitiesApi.appointmentList(
            language,
            token,
            applicationId,
            { panelId, limit: 100 },
            signal,
          ),
        ]);
        const nextProviders = providerResponse.data.providers ?? [];
        setProviders(nextProviders);
        setAppointments(appointmentResponse.data.appointments ?? []);
        setProviderMembershipId((current) => current || nextProviders[0]?.id || "");
        setStatus("ready");
      } catch (requestError) {
        if (requestError.name === "AbortError") return;
        setError(requestError.message || "Randevu məlumatları yüklənmədi.");
        setStatus("failed");
      }
    },
    [applicationId, language, panelId, token],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    return () => controller.abort();
  }, [load]);

  useLiveDomainEvent(
    (event) =>
      liveMatchesApplication(event, applicationId) &&
      liveTypeStartsWith(event, "application.capability.appointment."),
    () => {
      void load();
    },
    250,
  );

  const mutate = async (operation, successMessage) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
      setMessage(successMessage);
      await load();
    } catch (requestError) {
      setError(requestError.message || "Əməliyyat tamamlanmadı.");
    } finally {
      setBusy(false);
    }
  };

  const book = (event) => {
    event.preventDefault();
    if (!providerMembershipId || !startAt) {
      setError("Provayder və tarix seçilməlidir.");
      return;
    }
    mutate(
      () =>
        capabilitiesApi.appointmentBook(
          language,
          token,
          applicationId,
          panelId,
          {
            providerMembershipId,
            startAt: new Date(startAt).toISOString(),
            ...(reason.trim() ? { reason: reason.trim() } : {}),
          },
        ),
      "Randevu sorğunuz yaradıldı.",
    );
  };

  const transition = (appointment, action) =>
    mutate(
      () =>
        capabilitiesApi.appointmentTransition(
          language,
          token,
          applicationId,
          appointment.id,
          panelId,
          { action, version: appointment.version },
        ),
      "Randevu statusu yeniləndi.",
    );

  return (
    <section className="col-span-12 mt-2 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-indigo-50 to-cyan-50 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
            <CalendarCheck className="size-5" />
          </span>
          <div>
            <h3 className="text-xl font-black text-slate-950">
              {capability.displayName || "Randevu və təqvim"}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              İş saatlarına uyğun rezervasiya edin və randevularınızı izləyin.
            </p>
          </div>
        </div>
        <Button disabled={busy || status === "loading"} onClick={() => load()} variant="secondary">
          <RefreshCw className="size-4" /> Yenilə
        </Button>
      </header>

      <div className={`grid gap-6 p-5 sm:p-6 ${canBook ? "xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]" : ""}`}>
        {canBook && (
          <form className="rounded-2xl border border-slate-200 bg-slate-50 p-4" onSubmit={book}>
            <div className="flex items-center gap-2">
              <Stethoscope className="size-5 text-indigo-600" />
              <h4 className="font-black text-slate-950">Yeni randevu</h4>
            </div>
            <label className="mt-4 block text-sm font-bold text-slate-700">
              Xidmət göstərən
              <select
                className={inputClass}
                onChange={(event) => setProviderMembershipId(event.target.value)}
                value={providerMembershipId}
              >
                <option value="">Provayder seçin</option>
                {providers.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {memberName(provider)}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-sm font-bold text-slate-700">
              Tarix və saat
              <input
                className={inputClass}
                min={localDateTimeMinimum()}
                onChange={(event) => setStartAt(event.target.value)}
                type="datetime-local"
                value={startAt}
              />
            </label>
            <label className="mt-3 block text-sm font-bold text-slate-700">
              Qısa qeyd
              <textarea
                className={`${inputClass} min-h-24 resize-y`}
                maxLength={500}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Görüş səbəbini qısa yazın"
                value={reason}
              />
            </label>
            <Button className="mt-4 w-full" disabled={busy || !providers.length} type="submit">
              Randevu götür
            </Button>
            {!!providers.length && (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-black uppercase tracking-wide text-slate-400">
                  Seçilmiş provayderin iş saatları
                </p>
                {(providers.find(({ id }) => id === providerMembershipId)?.appointmentAvailability ?? []).map(
                  (availability) => (
                    <p className="rounded-lg bg-white px-3 py-2 text-xs text-slate-600" key={availability.id}>
                      {weekdayName(availability.weekday)} · {minuteToTime(availability.startMinute)}–{minuteToTime(availability.endMinute)}
                    </p>
                  ),
                )}
              </div>
            )}
          </form>
        )}

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h4 className="font-black text-slate-950">
              {canManage ? "İdarə etdiyiniz randevular" : "Randevularınız"}
            </h4>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-black text-slate-600">
              {appointments.length}
            </span>
          </div>
          {message && (
            <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700" role="status">
              {message}
            </p>
          )}
          {error && (
            <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700" role="alert">
              {error}
            </p>
          )}
          <div className="mt-3 space-y-3">
            {appointments.map((appointment) => (
              <RuntimeAppointmentRow
                appointment={appointment}
                busy={busy}
                canManage={canManage}
                key={appointment.id}
                onTransition={(action) => transition(appointment, action)}
              />
            ))}
            {status === "loading" && (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Randevular yüklənir…</p>
            )}
            {status === "ready" && !appointments.length && (
              <div className="grid min-h-48 place-items-center rounded-2xl border border-dashed border-slate-200 p-6 text-center">
                <div>
                  <Clock3 className="mx-auto size-8 text-slate-300" />
                  <p className="mt-3 font-bold text-slate-700">Hələ randevu yoxdur</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function RuntimeAppointmentRow({ appointment, busy, canManage, onTransition }) {
  const pending = appointment.status === "PENDING";
  const confirmed = appointment.status === "CONFIRMED";
  const active = pending || confirmed;
  return (
    <article className="rounded-2xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <strong className="text-sm text-slate-950">
            {memberName(appointment.provider)}
          </strong>
          <p className="mt-1 text-sm text-slate-500">
            {new Intl.DateTimeFormat("az-AZ", {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(appointment.startAt))}
          </p>
        </div>
        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-black text-slate-700">
          {statusLabels[appointment.status] ?? appointment.status}
        </span>
      </div>
      {active && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {canManage && pending && (
            <Button disabled={busy} onClick={() => onTransition("CONFIRM")}>
              <Check className="size-4" /> Təsdiqlə
            </Button>
          )}
          {canManage && confirmed && new Date(appointment.startAt) <= new Date() && (
            <Button disabled={busy} onClick={() => onTransition("COMPLETE")} variant="secondary">
              Tamamla
            </Button>
          )}
          <Button disabled={busy} onClick={() => onTransition("CANCEL")} variant="danger">
            <XCircle className="size-4" /> Ləğv et
          </Button>
        </div>
      )}
    </article>
  );
}

function memberName(member) {
  const profile = member?.user?.profile;
  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ");
  return fullName || member?.user?.username || member?.user?.email || "İstifadəçi";
}

function minuteToTime(value) {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function weekdayName(value) {
  return ["Bazar", "B.e.", "Ç.a.", "Çərşənbə", "C.a.", "Cümə", "Şənbə"][value];
}

function localDateTimeMinimum() {
  const date = new Date(Date.now() + 60_000);
  date.setSeconds(0, 0);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

const inputClass =
  "mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-[var(--runtime-primary)] focus:ring-2 focus:ring-indigo-100";
