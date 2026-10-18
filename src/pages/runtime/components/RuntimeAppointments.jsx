import {
  CalendarClock,
  CalendarCheck,
  Check,
  Clock3,
  RefreshCw,
  Stethoscope,
  UserCheck,
  UserX,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  APPOINTMENT_STATUS_VALUES,
  APPOINTMENT_VIEW_VALUES,
  addCalendarDays,
  appointmentActions,
  appointmentDisplayMember,
  appointmentErrorMessage,
  appointmentListQuery,
  appointmentParticipantAccess,
  calendarDateInTimeZone,
  canBookAppointments,
  isAppointmentVersionConflict,
} from "@/features/appointments/appointmentWorkflow";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { capabilitiesApi } from "@/services/api";
import { liveMatchesApplication, liveTypeStartsWith } from "@/utils/liveEvents";

const dateFnsLocale = { az: "az-AZ", en: "en-US", ru: "ru-RU" };

export function RuntimeAppointments({
  access,
  applicationId,
  capability,
  panelId,
}) {
  const { t } = useTranslation();
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const capabilityTimezone = capability.manifest?.timezone || "UTC";
  const [providers, setProviders] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [appointmentStatus, setAppointmentStatus] = useState("");
  const [appointmentView, setAppointmentView] = useState("UPCOMING");
  const [providerMembershipId, setProviderMembershipId] = useState("");
  const [slotDate, setSlotDate] = useState(() =>
    calendarDateInTimeZone(new Date(), capabilityTimezone),
  );
  const [slots, setSlots] = useState([]);
  const [slotsStatus, setSlotsStatus] = useState("idle");
  const [slotTimezone, setSlotTimezone] = useState("");
  const [slotError, setSlotError] = useState("");
  const [startAt, setStartAt] = useState("");
  const [rescheduleAppointmentId, setRescheduleAppointmentId] = useState("");
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [rescheduleSlotsStatus, setRescheduleSlotsStatus] = useState("idle");
  const [rescheduleStartAt, setRescheduleStartAt] = useState("");
  const [rescheduleTimezone, setRescheduleTimezone] = useState("");
  const [rescheduleError, setRescheduleError] = useState("");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const [pendingTransition, setPendingTransition] = useState(null);
  const appointmentPrincipal = useMemo(
    () => ({
      membershipId: access?.membership?.id,
      isOwner: access?.isOwner === true,
      audienceScopes: capability.audienceScopes ?? [],
    }),
    [access?.isOwner, access?.membership?.id, capability.audienceScopes],
  );
  const canBook = canBookAppointments(appointmentPrincipal);
  const canModerate =
    appointmentPrincipal.isOwner ||
    appointmentPrincipal.audienceScopes.includes("MODERATOR");
  const bookingMinimumDate = calendarDateInTimeZone(
    new Date(currentTime),
    capabilityTimezone,
  );
  const bookingMaximumDate = addCalendarDays(bookingMinimumDate, 366);
  const bookingSlotDate =
    slotDate < bookingMinimumDate
      ? bookingMinimumDate
      : slotDate > bookingMaximumDate
        ? bookingMaximumDate
        : slotDate;

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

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
            appointmentListQuery({
              panelId,
              timezone: capabilityTimezone,
              status: appointmentStatus,
              view: appointmentView,
            }),
            signal,
          ),
        ]);
        const nextProviders = providerResponse.data.providers ?? [];
        setProviders(nextProviders);
        setAppointments(appointmentResponse.data.appointments ?? []);
        setProviderMembershipId((current) => {
          const currentProvider = nextProviders.find(
            ({ id }) => id === current,
          );
          if (currentProvider?.appointmentAvailability?.length) return current;
          return (
            nextProviders.find(
              ({ appointmentAvailability }) => appointmentAvailability?.length,
            )?.id ?? ""
          );
        });
        setStatus("ready");
      } catch (requestError) {
        if (requestError.name === "AbortError") return;
        setError(requestError.message || t("runtime.appointments.loadFailed"));
        setStatus("failed");
      }
    },
    [
      applicationId,
      appointmentStatus,
      appointmentView,
      capabilityTimezone,
      language,
      panelId,
      t,
      token,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    return () => controller.abort();
  }, [load]);

  const loadSlots = useCallback(
    async (signal) => {
      setStartAt("");
      setSlotError("");
      if (!canBook || !providerMembershipId || !bookingSlotDate) {
        setSlots([]);
        setSlotsStatus("idle");
        return;
      }
      setSlotsStatus("loading");
      try {
        const response = await capabilitiesApi.appointmentSlots(
          language,
          token,
          applicationId,
          { panelId, providerMembershipId, date: bookingSlotDate },
          signal,
        );
        setSlots(response.data.slots ?? []);
        setSlotTimezone(response.data.timezone ?? "");
        setSlotsStatus("ready");
      } catch (requestError) {
        if (requestError.name === "AbortError") return;
        setSlots([]);
        setSlotError(
          requestError.message || t("runtime.appointments.slotsLoadFailed"),
        );
        setSlotsStatus("failed");
      }
    },
    [
      applicationId,
      canBook,
      language,
      panelId,
      providerMembershipId,
      bookingSlotDate,
      t,
      token,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => loadSlots(controller.signal));
    return () => controller.abort();
  }, [loadSlots]);

  const rescheduleAppointment = useMemo(
    () =>
      appointments.find(
        ({ id }) => id === rescheduleAppointmentId,
      ) ?? null,
    [appointments, rescheduleAppointmentId],
  );

  const loadRescheduleSlots = useCallback(
    async (signal) => {
      setRescheduleStartAt("");
      setRescheduleError("");
      if (!rescheduleAppointment || !rescheduleDate) {
        setRescheduleSlots([]);
        setRescheduleSlotsStatus("idle");
        return;
      }
      setRescheduleSlotsStatus("loading");
      try {
        const response = await capabilitiesApi.appointmentSlots(
          language,
          token,
          applicationId,
          {
            panelId,
            providerMembershipId:
              rescheduleAppointment.providerMembershipId,
            appointmentId: rescheduleAppointment.id,
            date: rescheduleDate,
          },
          signal,
        );
        setRescheduleSlots(response.data.slots ?? []);
        setRescheduleTimezone(response.data.timezone ?? "");
        setRescheduleSlotsStatus("ready");
      } catch (requestError) {
        if (requestError.name === "AbortError") return;
        setRescheduleSlots([]);
        setRescheduleError(
          requestError.message || t("runtime.appointments.slotsLoadFailed"),
        );
        setRescheduleSlotsStatus("failed");
      }
    }, [
      applicationId,
      language,
      panelId,
      rescheduleAppointment,
      rescheduleDate,
      t,
      token,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => loadRescheduleSlots(controller.signal));
    return () => controller.abort();
  }, [loadRescheduleSlots]);

  useLiveDomainEvent(
    (event) =>
      liveMatchesApplication(event, applicationId) &&
      liveTypeStartsWith(event, "application.capability.appointment."),
    () => {
      void Promise.all([load(), loadSlots(), loadRescheduleSlots()]);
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
      await Promise.all([load(), loadSlots()]);
    } catch (requestError) {
      if (isAppointmentVersionConflict(requestError)) await load();
      setError(
        appointmentErrorMessage(requestError, {
          fallback: t("runtime.appointments.actionFailed"),
          versionConflict: t("runtime.appointments.versionConflict"),
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const book = (event) => {
    event.preventDefault();
    if (!providerMembershipId || !bookingSlotDate || !startAt) {
      setError(t("runtime.appointments.providerAndSlotRequired"));
      return;
    }
    void mutate(
      async () => {
        await capabilitiesApi.appointmentBook(
          language,
          token,
          applicationId,
          panelId,
          {
            providerMembershipId,
            startAt,
            ...(reason.trim() ? { reason: reason.trim() } : {}),
          },
        );
        setReason("");
      },
      t("runtime.appointments.bookSuccess"),
    );
  };

  const resetReschedule = () => {
    setRescheduleAppointmentId("");
    setRescheduleDate("");
    setRescheduleSlots([]);
    setRescheduleSlotsStatus("idle");
    setRescheduleStartAt("");
    setRescheduleTimezone("");
    setRescheduleError("");
  };

  const toggleReschedule = (appointment) => {
    if (rescheduleAppointmentId === appointment.id) {
      resetReschedule();
      return;
    }
    const appointmentDate = calendarDateInTimeZone(
      new Date(appointment.startAt),
      appointment.timezone,
    );
    const today = calendarDateInTimeZone(new Date(), appointment.timezone);
    setRescheduleAppointmentId(appointment.id);
    setRescheduleDate(appointmentDate < today ? today : appointmentDate);
    setRescheduleSlots([]);
    setRescheduleStartAt("");
    setRescheduleError("");
  };

  const submitReschedule = (event, appointment) => {
    event.preventDefault();
    if (!rescheduleStartAt) {
      setRescheduleError(t("runtime.appointments.rescheduleSlotRequired"));
      return;
    }
    void mutate(
      async () => {
        await capabilitiesApi.appointmentReschedule(
          language,
          token,
          applicationId,
          appointment.id,
          panelId,
          {
            version: appointment.version,
            startAt: rescheduleStartAt,
          },
        );
        resetReschedule();
      },
      t("runtime.appointments.rescheduleSuccess"),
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

  const requestTransition = (appointment, action) => {
    if (["CANCEL", "COMPLETE", "NO_SHOW"].includes(action)) {
      setPendingTransition({ appointment, action });
      return;
    }
    void transition(appointment, action);
  };

  const confirmTransition = async () => {
    if (!pendingTransition) return;
    const { appointment, action } = pendingTransition;
    try {
      await transition(appointment, action);
    } finally {
      setPendingTransition(null);
    }
  };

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
            <div className="flex flex-wrap items-center gap-2">
              <Stethoscope className="size-5 text-indigo-600" />
              <h4 className="font-black text-slate-950">
                {t("runtime.appointments.newAppointment")}
              </h4>
            </div>
            <label className="mt-4 block text-sm font-bold text-slate-700">
              {t("runtime.appointments.provider")}
              <select
                className={inputClass}
                onChange={(event) => {
                  setProviderMembershipId(event.target.value);
                  setStartAt("");
                }}
                value={providerMembershipId}
              >
                <option value="">{t("runtime.appointments.selectProvider")}</option>
                {providers.map((provider) => (
                  <option
                    disabled={!provider.appointmentAvailability?.length}
                    key={provider.id}
                    value={provider.id}
                  >
                    {memberName(provider, t)}
                    {!provider.appointmentAvailability?.length
                      ? ` — ${t("runtime.appointments.noProviderAvailability")}`
                      : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-sm font-bold text-slate-700">
              {t("runtime.appointments.date")}
              <input
                className={inputClass}
                max={bookingMaximumDate}
                min={bookingMinimumDate}
                onChange={(event) => {
                  setSlotDate(event.target.value);
                  setStartAt("");
                }}
                type="date"
                value={bookingSlotDate}
              />
            </label>
            <label className="mt-3 block text-sm font-bold text-slate-700">
              {t("runtime.appointments.availableTime")}
              <select
                className={inputClass}
                disabled={slotsStatus !== "ready" || !slots.length}
                onChange={(event) => setStartAt(event.target.value)}
                value={startAt}
              >
                <option value="">
                  {slotsStatus === "loading"
                    ? t("runtime.appointments.slotsLoading")
                    : slots.length
                      ? t("runtime.appointments.selectTime")
                      : t("runtime.appointments.noSlots")}
                </option>
                {slots.map((slot) => (
                  <option key={slot.startAt} value={slot.startAt}>
                    {minuteToTime(slot.startMinute)}–
                    {minuteToTime(slot.endMinute % 1440)}
                  </option>
                ))}
              </select>
              {slotTimezone && (
                <span className="mt-1 block text-xs font-medium text-slate-400">
                  {t("runtime.appointments.timezone", {
                    timezone: slotTimezone,
                  })}
                </span>
              )}
              {slotError && (
                <span className="mt-2 block text-xs font-bold text-rose-600">
                  {slotError}
                </span>
              )}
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
            <Button
              className="mt-4 w-full"
              disabled={busy || slotsStatus !== "ready" || !startAt}
              type="submit"
            >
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-black text-slate-950">
                {canModerate
                  ? t("runtime.appointments.manageTitle")
                  : t("runtime.appointments.yourTitle")}
              </h4>
              <p className="mt-0.5 text-xs text-slate-500">
                {t("runtime.appointments.upcomingWindow")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor={`appointment-view-${panelId}`}>
                {t("runtime.appointments.viewFilter")}
              </label>
              <select
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600"
                id={`appointment-view-${panelId}`}
                onChange={(event) => {
                  resetReschedule();
                  setAppointmentView(event.target.value);
                }}
                value={appointmentView}
              >
                {APPOINTMENT_VIEW_VALUES.map((value) => (
                  <option key={value} value={value}>
                    {t(`runtime.appointments.views.${value}`)}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor={`appointment-status-${panelId}`}>
                {t("runtime.appointments.statusFilter")}
              </label>
              <select
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600"
                id={`appointment-status-${panelId}`}
                onChange={(event) => {
                  resetReschedule();
                  setAppointmentStatus(event.target.value);
                }}
                value={appointmentStatus}
              >
                <option value="">{t("runtime.appointments.allStatuses")}</option>
                {APPOINTMENT_STATUS_VALUES.map((value) => (
                  <option key={value} value={value}>
                    {statusLabels[value] ?? value}
                  </option>
                ))}
              </select>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-black text-slate-600">
                {appointments.length}
              </span>
            </div>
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
                appointmentPrincipal={appointmentPrincipal}
                busy={busy}
                cancellationWindowMinutes={capability.manifest?.cancellationWindowMinutes}
                checkInEarlyMinutes={capability.manifest?.checkInEarlyMinutes}
                checkInLateMinutes={capability.manifest?.checkInLateMinutes}
                currentTime={currentTime}
                key={appointment.id}
                locale={dateFnsLocale[language] ?? "az-AZ"}
                onRescheduleDateChange={(value) => {
                  setRescheduleDate(value);
                  setRescheduleStartAt("");
                }}
                onRescheduleStartChange={setRescheduleStartAt}
                onRescheduleSubmit={(event) =>
                  submitReschedule(event, appointment)
                }
                onTransition={(action) =>
                  requestTransition(appointment, action)
                }
                onToggleReschedule={() => toggleReschedule(appointment)}
                rescheduleDate={rescheduleDate}
                rescheduleError={rescheduleError}
                rescheduleOpen={rescheduleAppointmentId === appointment.id}
                rescheduleSlots={rescheduleSlots}
                rescheduleSlotsStatus={rescheduleSlotsStatus}
                rescheduleStartAt={rescheduleStartAt}
                rescheduleTimezone={rescheduleTimezone}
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
            {status === "ready" && appointments.length === 100 && (
              <p className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-800">
                {t("runtime.appointments.resultLimitNotice")}
              </p>
            )}
          </div>
        </div>
      </div>
      {pendingTransition && (
        <ConfirmDialog
          busy={busy}
          cancelLabel={t("runtime.appointments.confirmation.dismiss")}
          confirmLabel={t(
            `runtime.appointments.confirmation.${pendingTransition.action}.confirm`,
          )}
          description={t(
            `runtime.appointments.confirmation.${pendingTransition.action}.description`,
          )}
          danger={pendingTransition.action !== "COMPLETE"}
          onClose={() => setPendingTransition(null)}
          onConfirm={confirmTransition}
          title={t(
            `runtime.appointments.confirmation.${pendingTransition.action}.title`,
          )}
        />
      )}
    </section>
  );
}

function RuntimeAppointmentRow({
  appointment,
  appointmentPrincipal,
  busy,
  cancellationWindowMinutes,
  checkInEarlyMinutes,
  checkInLateMinutes,
  currentTime,
  locale,
  onRescheduleDateChange,
  onRescheduleStartChange,
  onRescheduleSubmit,
  onTransition,
  onToggleReschedule,
  rescheduleDate,
  rescheduleError,
  rescheduleOpen,
  rescheduleSlots,
  rescheduleSlotsStatus,
  rescheduleStartAt,
  rescheduleTimezone,
  statusLabels,
  t,
}) {
  const participantAccess = appointmentParticipantAccess(
    appointment,
    appointmentPrincipal,
  );
  const actions = appointmentActions({
    appointment,
    canManage: participantAccess.canManage,
    canReschedule: participantAccess.canReschedule,
    now: currentTime,
    cancellationWindowMinutes,
    checkInEarlyMinutes,
    checkInLateMinutes,
  });
  const active = appointment.status === "PENDING" || appointment.status === "CONFIRMED";
  const displayMember = appointmentDisplayMember(
    appointment,
    participantAccess.managesWorklist,
  );
  const appointmentTimezone = appointment.timezone || "UTC";
  const minimumDate = calendarDateInTimeZone(
    new Date(currentTime),
    appointmentTimezone,
  );
  return (
    <article className="rounded-2xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <strong className="text-sm text-slate-950">
            {memberName(displayMember, t)}
          </strong>
          <p className="mt-1 text-sm text-slate-500">
            {new Intl.DateTimeFormat(locale, {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: appointmentTimezone,
            }).format(new Date(appointment.startAt))}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {t("runtime.appointments.timezone", {
              timezone: appointmentTimezone,
            })}
          </p>
          {appointment.reason && (
            <p className="mt-1 break-words text-xs text-slate-500">
              {t("runtime.appointments.reason")}: {appointment.reason}
            </p>
          )}
        </div>
        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-black text-slate-700">
          {statusLabels[appointment.status] ?? appointment.status}
        </span>
      </div>
      {Object.values(actions).some(Boolean) && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {actions.confirm && (
            <Button disabled={busy} onClick={() => onTransition("CONFIRM")}>
              <Check className="size-4" /> {t("runtime.appointments.confirm")}
            </Button>
          )}
          {actions.checkIn && (
            <Button disabled={busy} onClick={() => onTransition("CHECK_IN")}>
              <UserCheck className="size-4" /> {t("runtime.appointments.checkIn")}
            </Button>
          )}
          {actions.complete && (
            <Button
              disabled={busy}
              onClick={() => onTransition("COMPLETE")}
              variant="secondary"
            >
              {t("runtime.appointments.complete")}
            </Button>
          )}
          {actions.noShow && (
            <Button
              disabled={busy}
              onClick={() => onTransition("NO_SHOW")}
              variant="secondary"
            >
              <UserX className="size-4" /> {t("runtime.appointments.noShow")}
            </Button>
          )}
          {actions.reschedule && (
            <Button
              aria-controls={`runtime-reschedule-${appointment.id}`}
              aria-expanded={rescheduleOpen}
              disabled={busy}
              onClick={onToggleReschedule}
              variant="secondary"
            >
              <CalendarClock className="size-4" />
              {t("runtime.appointments.reschedule")}
            </Button>
          )}
          {actions.cancel && (
            <Button
              disabled={busy}
              onClick={() => onTransition("CANCEL")}
              variant="danger"
            >
              <XCircle className="size-4" /> {t("runtime.appointments.cancel")}
            </Button>
          )}
        </div>
      )}
      {rescheduleOpen && active && actions.reschedule && (
        <form
          className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3"
          id={`runtime-reschedule-${appointment.id}`}
          onSubmit={onRescheduleSubmit}
        >
          <p className="text-sm font-black text-slate-900">
            {t("runtime.appointments.rescheduleTitle")}
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="text-xs font-bold text-slate-600">
              {t("runtime.appointments.date")}
              <input
                className={inputClass}
                max={addCalendarDays(minimumDate, 366)}
                min={minimumDate}
                onChange={(event) =>
                  onRescheduleDateChange(event.target.value)
                }
                required
                type="date"
                value={rescheduleDate}
              />
            </label>
            <label className="text-xs font-bold text-slate-600">
              {t("runtime.appointments.availableTime")}
              <select
                className={inputClass}
                disabled={
                  rescheduleSlotsStatus !== "ready" ||
                  !rescheduleSlots.length
                }
                onChange={(event) =>
                  onRescheduleStartChange(event.target.value)
                }
                required
                value={rescheduleStartAt}
              >
                <option value="">
                  {rescheduleSlotsStatus === "loading"
                    ? t("runtime.appointments.slotsLoading")
                    : rescheduleSlots.length
                      ? t("runtime.appointments.selectTime")
                      : t("runtime.appointments.noSlots")}
                </option>
                {rescheduleSlots.map((slot) => (
                  <option key={slot.startAt} value={slot.startAt}>
                    {minuteToTime(slot.startMinute)}–
                    {minuteToTime(slot.endMinute % 1440)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {rescheduleTimezone && (
            <p className="mt-2 text-xs font-medium text-slate-500">
              {t("runtime.appointments.timezone", {
                timezone: rescheduleTimezone,
              })}
            </p>
          )}
          {rescheduleError && (
            <p className="mt-2 text-xs font-bold text-rose-600" role="alert">
              {rescheduleError}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              disabled={
                busy ||
                rescheduleSlotsStatus !== "ready" ||
                !rescheduleStartAt
              }
              type="submit"
            >
              {t("runtime.appointments.saveReschedule")}
            </Button>
            <Button
              disabled={busy}
              onClick={onToggleReschedule}
              type="button"
              variant="secondary"
            >
              {t("runtime.appointments.closeReschedule")}
            </Button>
          </div>
        </form>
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

const inputClass =
  "mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-[var(--runtime-primary)] focus:ring-2 focus:ring-indigo-100";
