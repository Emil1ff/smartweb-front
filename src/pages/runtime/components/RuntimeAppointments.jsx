import {
  CalendarCheck,
  Check,
  Clock3,
  RefreshCw,
  Stethoscope,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { capabilitiesApi } from "@/services/api";
import { liveMatchesApplication, liveTypeStartsWith } from "@/utils/liveEvents";

const dateFnsLocale = { az: "az-AZ", en: "en-US", ru: "ru-RU" };

export function RuntimeAppointments({ applicationId, capability, panelId }) {
  const { t } = useTranslation();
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
        setError(requestError.message || t("runtime.appointments.loadFailed"));
        setStatus("failed");
      }
    },
    [applicationId, language, panelId, t, token],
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
      setError(requestError.message || t("runtime.appointments.actionFailed"));
    } finally {
      setBusy(false);
    }
  };

  const book = (event) => {
    event.preventDefault();
    if (!providerMembershipId || !startAt) {
      setError(t("runtime.appointments.providerAndDateRequired"));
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
      t("runtime.appointments.bookSuccess"),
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
      t("runtime.appointments.statusUpdated"),
    );

  const statusLabels = t("runtime.appointments.status", { returnObjects: true });
  const weekdays = t("runtime.appointments.weekdays", { returnObjects: true });

  return (
    <section className="col-span-12 mt-2 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-indigo-50 to-cyan-50 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
            <CalendarCheck className="size-5" />
          </span>
          <div>
            <h3 className="text-xl font-black text-slate-950">
              {capability.displayName || t("runtime.appointments.defaultTitle")}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {t("runtime.appointments.subtitle")}
            </p>
          </div>
        </div>
        <Button disabled={busy || status === "loading"} onClick={() => load()} variant="secondary">
          <RefreshCw className="size-4" /> {t("runtime.appointments.refresh")}
        </Button>
      </header>

      <div className={`grid gap-6 p-5 sm:p-6 ${canBook ? "xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]" : ""}`}>
        {canBook && (
          <form className="rounded-2xl border border-slate-200 bg-slate-50 p-4" onSubmit={book}>
            <div className="flex items-center gap-2">
              <Stethoscope className="size-5 text-indigo-600" />
              <h4 className="font-black text-slate-950">
                {t("runtime.appointments.newAppointment")}
              </h4>
            </div>
            <label className="mt-4 block text-sm font-bold text-slate-700">
              {t("runtime.appointments.provider")}
              <select
                className={inputClass}
                onChange={(event) => setProviderMembershipId(event.target.value)}
                value={providerMembershipId}
              >
                <option value="">{t("runtime.appointments.selectProvider")}</option>
                {providers.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {memberName(provider, t)}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-sm font-bold text-slate-700">
              {t("runtime.appointments.dateTime")}
              <input
                className={inputClass}
                min={localDateTimeMinimum()}
                onChange={(event) => setStartAt(event.target.value)}
                type="datetime-local"
                value={startAt}
              />
            </label>
            <label className="mt-3 block text-sm font-bold text-slate-700">
              {t("runtime.appointments.note")}
              <textarea
                className={`${inputClass} min-h-24 resize-y`}
                maxLength={500}
                onChange={(event) => setReason(event.target.value)}
                placeholder={t("runtime.appointments.notePlaceholder")}
                value={reason}
              />
            </label>
            <Button className="mt-4 w-full" disabled={busy || !providers.length} type="submit">
              {t("runtime.appointments.book")}
            </Button>
            {!!providers.length && (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-black uppercase tracking-wide text-slate-400">
                  {t("runtime.appointments.providerHours")}
                </p>
                {(providers.find(({ id }) => id === providerMembershipId)?.appointmentAvailability ?? []).map(
                  (availability) => (
                    <p className="rounded-lg bg-white px-3 py-2 text-xs text-slate-600" key={availability.id}>
                      {weekdays[availability.weekday]} · {minuteToTime(availability.startMinute)}–{minuteToTime(availability.endMinute)}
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
              {canManage
                ? t("runtime.appointments.manageTitle")
                : t("runtime.appointments.yourTitle")}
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
                locale={dateFnsLocale[language] ?? "az-AZ"}
                onTransition={(action) => transition(appointment, action)}
                statusLabels={statusLabels}
                t={t}
              />
            ))}
            {status === "loading" && (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                {t("runtime.appointments.loading")}
              </p>
            )}
            {status === "ready" && !appointments.length && (
              <div className="grid min-h-48 place-items-center rounded-2xl border border-dashed border-slate-200 p-6 text-center">
                <div>
                  <Clock3 className="mx-auto size-8 text-slate-300" />
                  <p className="mt-3 font-bold text-slate-700">
                    {t("runtime.appointments.empty")}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function RuntimeAppointmentRow({
  appointment,
  busy,
  canManage,
  locale,
  onTransition,
  statusLabels,
  t,
}) {
  const pending = appointment.status === "PENDING";
  const confirmed = appointment.status === "CONFIRMED";
  const active = pending || confirmed;
  return (
    <article className="rounded-2xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <strong className="text-sm text-slate-950">
            {memberName(appointment.provider, t)}
          </strong>
          <p className="mt-1 text-sm text-slate-500">
            {new Intl.DateTimeFormat(locale, {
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
              <Check className="size-4" /> {t("runtime.appointments.confirm")}
            </Button>
          )}
          {canManage && confirmed && new Date(appointment.startAt) <= new Date() && (
            <Button disabled={busy} onClick={() => onTransition("COMPLETE")} variant="secondary">
              {t("runtime.appointments.complete")}
            </Button>
          )}
          <Button disabled={busy} onClick={() => onTransition("CANCEL")} variant="danger">
            <XCircle className="size-4" /> {t("runtime.appointments.cancel")}
          </Button>
        </div>
      )}
    </article>
  );
}

function memberName(member, t) {
  const profile = member?.user?.profile;
  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ");
  return (
    fullName ||
    member?.user?.username ||
    member?.user?.email ||
    t("runtime.appointments.unknownUser")
  );
}

function minuteToTime(value) {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function localDateTimeMinimum() {
  const date = new Date(Date.now() + 60_000);
  date.setSeconds(0, 0);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

const inputClass =
  "mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-[var(--runtime-primary)] focus:ring-2 focus:ring-indigo-100";
