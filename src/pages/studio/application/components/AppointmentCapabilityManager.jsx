import {
  CalendarClock,
  Check,
  Clock3,
  Power,
  RefreshCw,
  UserRound,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { capabilitiesApi } from "@/services/api";
import { liveMatchesApplication, liveTypeStartsWith } from "@/utils/liveEvents";

const weekdays = [
  "Bazar",
  "Bazar ertəsi",
  "Çərşənbə axşamı",
  "Çərşənbə",
  "Cümə axşamı",
  "Cümə",
  "Şənbə",
];

const statusLabels = {
  PENDING: "Təsdiq gözləyir",
  CONFIRMED: "Təsdiqlənib",
  CANCELLED: "Ləğv edilib",
  COMPLETED: "Tamamlanıb",
  NO_SHOW: "Gəlməyib",
};

const statusTones = {
  PENDING: "bg-amber-50 text-amber-700",
  CONFIRMED: "bg-emerald-50 text-emerald-700",
  CANCELLED: "bg-rose-50 text-rose-700",
  COMPLETED: "bg-blue-50 text-blue-700",
  NO_SHOW: "bg-slate-100 text-slate-700",
};

export function AppointmentCapabilityManager({
  applicationId,
  installation,
  onClose,
}) {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const panelId = installation.panelBindings?.[0]?.panelId;
  const [providers, setProviders] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [status, setStatus] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [providerMembershipId, setProviderMembershipId] = useState("");
  const [weekday, setWeekday] = useState(1);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");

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

  const selectedProvider = useMemo(
    () => providers.find((provider) => provider.id === providerMembershipId),
    [providerMembershipId, providers],
  );

  const mutate = async (operation) => {
    setBusy(true);
    setError("");
    try {
      await operation();
      await load();
    } catch (requestError) {
      setError(requestError.message || "Əməliyyat tamamlanmadı.");
    } finally {
      setBusy(false);
    }
  };

  const createAvailability = (event) => {
    event.preventDefault();
    const startMinute = timeToMinute(startTime);
    const endMinute = timeToMinute(endTime);
    if (!providerMembershipId || startMinute >= endMinute) {
      setError("Provayderi və düzgün iş saatı aralığını seçin.");
      return;
    }
    mutate(() =>
      capabilitiesApi.appointmentCreateAvailability(
        language,
        token,
        applicationId,
        panelId,
        {
          providerMembershipId,
          weekday: Number(weekday),
          startMinute,
          endMinute,
        },
      ),
    );
  };

  const transition = (appointment, action) =>
    mutate(() =>
      capabilitiesApi.appointmentTransition(
        language,
        token,
        applicationId,
        appointment.id,
        panelId,
        { action, version: appointment.version },
      ),
    );

  return (
    <Modal
      title="Randevu və təqvim idarəetməsi"
      description="Provayder iş saatlarını, rezervasiyaları və status keçidlərini real capability məlumatları ilə idarə edin."
      onClose={onClose}
      size="extraWide"
    >
      <div className="grid gap-6 p-5 sm:p-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
        <section className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-indigo-100 text-indigo-700">
                <CalendarClock className="size-5" />
              </span>
              <div>
                <h3 className="font-black text-slate-950">İş saatı əlavə et</h3>
                <p className="text-xs text-slate-500">
                  Eyni provayderin üst-üstə düşən intervalları backend tərəfindən bloklanır.
                </p>
              </div>
            </div>
            <form className="mt-4 space-y-3" onSubmit={createAvailability}>
              <Field label="Provayder">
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
              </Field>
              <Field label="Həftənin günü">
                <select
                  className={inputClass}
                  onChange={(event) => setWeekday(event.target.value)}
                  value={weekday}
                >
                  {weekdays.map((label, index) => (
                    <option key={label} value={index}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Başlanğıc">
                  <input
                    className={inputClass}
                    onChange={(event) => setStartTime(event.target.value)}
                    type="time"
                    value={startTime}
                  />
                </Field>
                <Field label="Bitmə">
                  <input
                    className={inputClass}
                    onChange={(event) => setEndTime(event.target.value)}
                    type="time"
                    value={endTime}
                  />
                </Field>
              </div>
              <Button className="w-full" disabled={busy || !providers.length} type="submit">
                İş saatını saxla
              </Button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 p-4">
            <h3 className="font-black text-slate-950">Mövcudluq cədvəli</h3>
            <div className="mt-3 space-y-2">
              {(selectedProvider?.appointmentAvailability ?? []).map((item) => (
                <div
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2"
                  key={item.id}
                >
                  <div className="text-sm">
                    <strong>{weekdays[item.weekday]}</strong>
                    <span className="ml-2 text-slate-500">
                      {minuteToTime(item.startMinute)}–{minuteToTime(item.endMinute)}
                    </span>
                  </div>
                  <Button
                    aria-label="İş saatını deaktiv et"
                    className="min-h-8 px-2"
                    disabled={busy}
                    onClick={() =>
                      mutate(() =>
                        capabilitiesApi.appointmentUpdateAvailability(
                          language,
                          token,
                          applicationId,
                          item.id,
                          panelId,
                          { version: item.version, isActive: false },
                        ),
                      )
                    }
                    variant="ghost"
                  >
                    <Power className="size-4" />
                  </Button>
                </div>
              ))}
              {status === "ready" &&
                !(selectedProvider?.appointmentAvailability ?? []).length && (
                  <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                    Bu provayder üçün aktiv iş saatı yoxdur.
                  </p>
                )}
            </div>
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-black text-slate-950">Randevular</h3>
              <p className="text-xs text-slate-500">
                İştirakçıya görə məhdudlaşdırılmış canlı rezervasiya siyahısı.
              </p>
            </div>
            <Button disabled={status === "loading" || busy} onClick={() => load()} variant="secondary">
              <RefreshCw className="size-4" /> Yenilə
            </Button>
          </div>

          {error && (
            <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700" role="alert">
              {error}
            </p>
          )}
          {status === "loading" && (
            <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              Randevu məlumatları yüklənir…
            </p>
          )}
          <div className="mt-4 space-y-3">
            {appointments.map((appointment) => (
              <AppointmentRow
                appointment={appointment}
                busy={busy}
                key={appointment.id}
                onTransition={(action) => transition(appointment, action)}
              />
            ))}
            {status === "ready" && !appointments.length && (
              <div className="grid min-h-52 place-items-center rounded-2xl border border-dashed border-slate-200 p-6 text-center">
                <div>
                  <Clock3 className="mx-auto size-8 text-slate-300" />
                  <p className="mt-3 font-bold text-slate-700">Hələ randevu yoxdur</p>
                  <p className="mt-1 text-sm text-slate-500">
                    İstifadəçi panelindən ilk rezervasiya ediləndə burada görünəcək.
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </Modal>
  );
}

function AppointmentRow({ appointment, busy, onTransition }) {
  const canConfirm = appointment.status === "PENDING";
  const canClose = appointment.status === "CONFIRMED";
  const canCancel = ["PENDING", "CONFIRMED"].includes(appointment.status);
  return (
    <article className="rounded-2xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <UserRound className="size-4 text-indigo-600" />
            <strong className="text-sm text-slate-950">
              {memberName(appointment.customer)} → {memberName(appointment.provider)}
            </strong>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            {new Intl.DateTimeFormat("az-AZ", {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(appointment.startAt))}
          </p>
          {appointment.reason && (
            <p className="mt-1 text-xs text-slate-500">{appointment.reason}</p>
          )}
        </div>
        <span className={`rounded-lg px-2.5 py-1 text-xs font-black ${statusTones[appointment.status]}`}>
          {statusLabels[appointment.status] ?? appointment.status}
        </span>
      </div>
      {(canConfirm || canClose || canCancel) && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {canConfirm && (
            <Button disabled={busy} onClick={() => onTransition("CONFIRM")}>
              <Check className="size-4" /> Təsdiqlə
            </Button>
          )}
          {canClose && (
            <Button disabled={busy} onClick={() => onTransition("COMPLETE")} variant="secondary">
              Tamamla
            </Button>
          )}
          {canCancel && (
            <Button disabled={busy} onClick={() => onTransition("CANCEL")} variant="danger">
              <XCircle className="size-4" /> Ləğv et
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

function Field({ label, children }) {
  return (
    <label className="block text-sm font-bold text-slate-700">
      {label}
      <span className="mt-2 block">{children}</span>
    </label>
  );
}

function memberName(member) {
  const profile = member?.user?.profile;
  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ");
  return fullName || member?.user?.username || member?.user?.email || "İstifadəçi";
}

function timeToMinute(value) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function minuteToTime(value) {
  const hour = String(Math.floor(value / 60)).padStart(2, "0");
  const minute = String(value % 60).padStart(2, "0");
  return `${hour}:${minute}`;
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
