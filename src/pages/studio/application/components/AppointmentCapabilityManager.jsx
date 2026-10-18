import {
  CalendarClock,
  Check,
  Clock3,
  HeartPulse,
  Power,
  RefreshCw,
  UserCheck,
  UserRound,
  UserX,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import {
  APPOINTMENT_STATUS_VALUES,
  APPOINTMENT_VIEW_VALUES,
  addCalendarDays,
  appointmentActions,
  appointmentDisplayMember,
  appointmentErrorMessage,
  appointmentListQuery,
  appointmentParticipantAccess,
  appointmentRuntimeAlignment,
  calendarDateInTimeZone,
  isAppointmentVersionConflict,
} from "@/features/appointments/appointmentWorkflow";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { capabilitiesApi, publishingApi } from "@/services/api";
import { liveMatchesApplication, liveTypeStartsWith } from "@/utils/liveEvents";
import { SmartCareIdentityManager } from "./SmartCareIdentityManager";

const dateLocales = { az: "az-AZ", en: "en-US", ru: "ru-RU" };
const noPanelIds = [];

const statusTones = {
  PENDING: "bg-amber-50 text-amber-700",
  CONFIRMED: "bg-emerald-50 text-emerald-700",
  CHECKED_IN: "bg-cyan-50 text-cyan-700",
  CANCELLED: "bg-rose-50 text-rose-700",
  COMPLETED: "bg-blue-50 text-blue-700",
  NO_SHOW: "bg-slate-100 text-slate-700",
};

export function AppointmentCapabilityManager({
  access,
  application,
  applicationId,
  installation,
  members,
  onInstallationUpdated,
  onClose,
}) {
  const { t } = useTranslation();
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const panelBindings = useMemo(
    () => installation.panelBindings ?? [],
    [installation.panelBindings],
  );
  const [panelId, setPanelId] = useState(panelBindings[0]?.panelId ?? "");
  const [providers, setProviders] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [appointmentStatus, setAppointmentStatus] = useState("");
  const [appointmentView, setAppointmentView] = useState("TODAY");
  const [rescheduleAppointmentId, setRescheduleAppointmentId] = useState("");
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [rescheduleSlotsStatus, setRescheduleSlotsStatus] = useState("idle");
  const [rescheduleStartAt, setRescheduleStartAt] = useState("");
  const [rescheduleTimezone, setRescheduleTimezone] = useState("");
  const [rescheduleError, setRescheduleError] = useState("");
  const [status, setStatus] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [providerMembershipId, setProviderMembershipId] = useState("");
  const [weekday, setWeekday] = useState(1);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const [activeTab, setActiveTab] = useState(
    installation.status === "ACTIVE" || access?.isOwner !== true
      ? "appointments"
      : "smartcare",
  );
  const [pendingTransition, setPendingTransition] = useState(null);
  const runtimePrerequisitesReady =
    (application.publishedVersion ?? 0) > 0 &&
    application.status === "ACTIVE" &&
    installation.status === "ACTIVE";
  const runtimeRequestKey = [
    applicationId,
    application.publishedVersion ?? 0,
    application.status,
    installation.id,
    installation.version,
    installation.status,
    language,
  ].join(":");
  const [publishedRuntime, setPublishedRuntime] = useState({
    key: null,
    status: "idle",
    capability: null,
    panelIds: [],
    error: "",
  });
  const runtimeSnapshot =
    runtimePrerequisitesReady && publishedRuntime.key === runtimeRequestKey
      ? publishedRuntime
      : {
          status: runtimePrerequisitesReady ? "loading" : "blocked",
          capability: null,
          panelIds: noPanelIds,
          error: "",
        };
  const publishedCapability = runtimeSnapshot.capability;
  const runtimeStatus = runtimeSnapshot.status;
  const runtimeError = runtimeSnapshot.error;
  const canManageSmartCare = access?.isOwner === true;
  const runtimeAlignment = appointmentRuntimeAlignment({
    application,
    installation,
    publishedCapability,
  });
  const runtimeAligned =
    runtimeStatus === "ready" && runtimeAlignment === "READY";
  const runtimeConfig = publishedCapability?.manifest ?? {};
  const timezone = runtimeConfig.timezone || "UTC";
  const appointmentPrincipal = useMemo(
    () => ({
      membershipId: access?.membership?.id,
      isOwner: access?.isOwner === true,
      audienceScopes: publishedCapability?.audienceScopes ?? [],
    }),
    [
      access?.isOwner,
      access?.membership?.id,
      publishedCapability?.audienceScopes,
    ],
  );
  const canModerate =
    appointmentPrincipal.isOwner ||
    appointmentPrincipal.audienceScopes.includes("MODERATOR");
  const canManageAvailability =
    canModerate ||
    (Boolean(appointmentPrincipal.membershipId) &&
      appointmentPrincipal.audienceScopes.includes("INITIATOR"));
  const runtimePanelIds = runtimeSnapshot.panelIds ?? noPanelIds;
  const manageablePanelBindings = useMemo(() => {
    const allowed = new Set(runtimePanelIds);
    return panelBindings.filter(({ panelId: id }) => allowed.has(id));
  }, [panelBindings, runtimePanelIds]);
  const effectivePanelId = useMemo(
    () =>
      manageablePanelBindings.some(({ panelId: id }) => id === panelId)
        ? panelId
        : manageablePanelBindings[0]?.panelId ?? "",
    [manageablePanelBindings, panelId],
  );
  const runtimeReady =
    runtimeAligned && canManageAvailability && Boolean(effectivePanelId);
  const localizedStatusLabels = t("runtime.appointments.status", {
    lng: language,
    returnObjects: true,
  });
  const localizedWeekdays = t("runtime.appointments.weekdays", {
    lng: language,
    returnObjects: true,
  });

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!runtimePrerequisitesReady) return undefined;

    const controller = new AbortController();
    publishingApi
      .runtimeBootstrap(language, token, applicationId, controller.signal)
      .then((response) => {
        const capability = (response.data.capabilities ?? []).find(
          ({ id, key }) =>
            id === installation.id && key === "scheduling.appointments",
        );
        const alignment = appointmentRuntimeAlignment({
          application,
          installation,
          publishedCapability: capability,
        });
        setPublishedRuntime({
          key: runtimeRequestKey,
          status: alignment === "READY" ? "ready" : "blocked",
          capability: capability ?? null,
          panelIds: (response.data.panels ?? []).map(({ id }) => id),
          error: "",
        });
      })
      .catch((requestError) => {
        if (requestError.name === "AbortError") return;
        setPublishedRuntime({
          key: runtimeRequestKey,
          status: "failed",
          capability: null,
          panelIds: [],
          error: requestError.message || "",
        });
      });
    return () => controller.abort();
  }, [
    application,
    applicationId,
    installation,
    language,
    runtimePrerequisitesReady,
    runtimeRequestKey,
    token,
  ]);

  const load = useCallback(
    async (signal) => {
      if (!runtimeReady) {
        setProviders([]);
        setAppointments([]);
        setStatus("idle");
        return;
      }
      setStatus("loading");
      setError("");
      try {
        const [providerResponse, appointmentResponse] = await Promise.all([
          capabilitiesApi.appointmentProviders(
            language,
            token,
            applicationId,
            effectivePanelId,
            signal,
          ),
          capabilitiesApi.appointmentList(
            language,
            token,
            applicationId,
            appointmentListQuery({
              panelId: effectivePanelId,
              timezone,
              status: appointmentStatus,
              view: appointmentView,
            }),
            signal,
          ),
        ]);
        const availableProviders = providerResponse.data.providers ?? [];
        const nextProviders = canModerate
          ? availableProviders
          : availableProviders.filter(
              ({ id }) => id === appointmentPrincipal.membershipId,
            );
        setProviders(nextProviders);
        setAppointments(appointmentResponse.data.appointments ?? []);
        setProviderMembershipId((current) =>
          nextProviders.some(({ id }) => id === current)
            ? current
            : nextProviders[0]?.id || "",
        );
        setStatus("ready");
      } catch (requestError) {
        if (requestError.name === "AbortError") return;
        setError(requestError.message || "Randevu məlumatları yüklənmədi.");
        setStatus("failed");
      }
    },
    [
      applicationId,
      appointmentStatus,
      appointmentView,
      appointmentPrincipal.membershipId,
      canModerate,
      effectivePanelId,
      language,
      runtimeReady,
      timezone,
      token,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    return () => controller.abort();
  }, [load]);

  const rescheduleAppointment = useMemo(
    () =>
      appointments.find(({ id }) => id === rescheduleAppointmentId) ?? null,
    [appointments, rescheduleAppointmentId],
  );

  const loadRescheduleSlots = useCallback(
    async (signal) => {
      setRescheduleStartAt("");
      setRescheduleError("");
      if (!runtimeReady || !rescheduleAppointment || !rescheduleDate) {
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
            panelId: effectivePanelId,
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
          requestError.message ||
            t("runtime.appointments.slotsLoadFailed", { lng: language }),
        );
        setRescheduleSlotsStatus("failed");
      }
    }, [
      applicationId,
      effectivePanelId,
      language,
      rescheduleAppointment,
      rescheduleDate,
      runtimeReady,
      t,
      token,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() =>
      loadRescheduleSlots(controller.signal),
    );
    return () => controller.abort();
  }, [loadRescheduleSlots]);

  useLiveDomainEvent(
    (event) =>
      liveMatchesApplication(event, applicationId) &&
      liveTypeStartsWith(event, "application.capability.appointment."),
    () => {
      void Promise.all([load(), loadRescheduleSlots()]);
    },
    250,
  );

  const selectedProvider = useMemo(
    () => providers.find((provider) => provider.id === providerMembershipId),
    [providerMembershipId, providers],
  );
  const visibleTab =
    activeTab === "smartcare" && canManageSmartCare
      ? "smartcare"
      : "appointments";

  const mutate = async (operation, successMessage = "") => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
      await load();
      if (successMessage) setMessage(successMessage);
    } catch (requestError) {
      if (isAppointmentVersionConflict(requestError)) await load();
      setError(
        appointmentErrorMessage(requestError, {
          fallback: t("runtime.appointments.actionFailed", { lng: language }),
          versionConflict: t("runtime.appointments.versionConflict", {
            lng: language,
          }),
        }),
      );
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
        effectivePanelId,
        {
          providerMembershipId,
          weekday: Number(weekday),
          startMinute,
          endMinute,
        },
      ),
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
    const appointmentTimezone = appointment.timezone || timezone;
    const appointmentDate = calendarDateInTimeZone(
      new Date(appointment.startAt),
      appointmentTimezone,
    );
    const today = calendarDateInTimeZone(
      new Date(currentTime),
      appointmentTimezone,
    );
    setRescheduleAppointmentId(appointment.id);
    setRescheduleDate(appointmentDate < today ? today : appointmentDate);
    setRescheduleSlots([]);
    setRescheduleStartAt("");
    setRescheduleTimezone("");
    setRescheduleError("");
  };

  const submitReschedule = (event, appointment) => {
    event.preventDefault();
    if (!rescheduleStartAt) {
      setRescheduleError(
        t("runtime.appointments.rescheduleSlotRequired", { lng: language }),
      );
      return;
    }
    void mutate(
      async () => {
        await capabilitiesApi.appointmentReschedule(
          language,
          token,
          applicationId,
          appointment.id,
          effectivePanelId,
          { version: appointment.version, startAt: rescheduleStartAt },
        );
        resetReschedule();
      },
      t("runtime.appointments.rescheduleSuccess", { lng: language }),
    );
  };

  const transition = (appointment, action) =>
    mutate(() =>
      capabilitiesApi.appointmentTransition(
        language,
        token,
        applicationId,
        appointment.id,
        effectivePanelId,
        { action, version: appointment.version },
      ),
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

  return (
    <Modal
      title="Randevu və təqvim idarəetməsi"
      description="Provayder iş saatlarını, rezervasiyaları və status keçidlərini real capability məlumatları ilə idarə edin."
      onClose={onClose}
      size="extraWide"
    >
      <div
        aria-label={t("smartCare.tabs.label", { lng: language })}
        className="flex gap-2 border-b border-slate-100 px-5 py-3 sm:px-6"
        role="group"
      >
        <button
          aria-controls="appointment-manager-panel"
          aria-pressed={visibleTab === "appointments"}
          className={`rounded-xl px-4 py-2 text-sm font-black transition ${
            visibleTab === "appointments"
              ? "bg-indigo-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          } disabled:cursor-not-allowed disabled:opacity-50`}
          id="appointment-manager-tab"
          onClick={() => setActiveTab("appointments")}
          type="button"
        >
          <CalendarClock className="mr-2 inline size-4" />
          {t("smartCare.tabs.appointments", { lng: language })}
        </button>
        {canManageSmartCare && (
          <button
            aria-controls="smartcare-identity-panel"
            aria-pressed={visibleTab === "smartcare"}
            className={`rounded-xl px-4 py-2 text-sm font-black transition ${
              visibleTab === "smartcare"
                ? "bg-indigo-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
            id="smartcare-identity-tab"
            onClick={() => setActiveTab("smartcare")}
            type="button"
          >
            <HeartPulse className="mr-2 inline size-4" />
            {t("smartCare.tabs.identities", { lng: language })}
          </button>
        )}
      </div>
      {visibleTab === "smartcare" ? (
        <div
          aria-labelledby="smartcare-identity-tab"
          id="smartcare-identity-panel"
          role="region"
        >
          <SmartCareIdentityManager
            applicationId={applicationId}
            installation={installation}
            members={members}
            onInstallationUpdated={onInstallationUpdated}
          />
        </div>
      ) : (
        <div
          aria-labelledby="appointment-manager-tab"
          id="appointment-manager-panel"
          role="region"
        >
          {!runtimeReady ? (
            <div className="grid min-h-80 place-items-center p-6 text-center sm:p-10">
              <div className="max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6">
                <Clock3 className="mx-auto size-9 text-amber-600" />
                <h3 className="mt-3 font-black text-amber-950">
                  {t("smartCare.runtimeGate.title", { lng: language })}
                </h3>
                <p className="mt-2 text-sm leading-6 text-amber-900">
                  {t(
                    runtimeGateTranslationKey({
                      canManageAvailability,
                      runtimeAlignment,
                      runtimeStatus,
                    }),
                    { lng: language },
                  )}
                </p>
                {runtimeStatus === "failed" && runtimeError && (
                  <p className="mt-2 text-xs text-amber-800" role="alert">
                    {runtimeError}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <>
      <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
        <div className="grid gap-3 sm:grid-cols-3">
          {manageablePanelBindings.length > 1 && (
            <Field label="Panel">
              <select
                className={inputClass}
                disabled={busy || status === "loading"}
                onChange={(event) => {
                  resetReschedule();
                  setPanelId(event.target.value);
                }}
                value={effectivePanelId}
              >
                {manageablePanelBindings.map((binding) => (
                  <option key={binding.panelId} value={binding.panelId}>
                    {binding.panel?.name || binding.panel?.slug || binding.panelId}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label={t("runtime.appointments.viewFilter", { lng: language })}>
            <select
              className={inputClass}
              disabled={busy || status === "loading"}
              onChange={(event) => {
                resetReschedule();
                setAppointmentView(event.target.value);
              }}
              value={appointmentView}
            >
              {APPOINTMENT_VIEW_VALUES.map((value) => (
                <option key={value} value={value}>
                  {t(`runtime.appointments.views.${value}`, { lng: language })}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("runtime.appointments.statusFilter", { lng: language })}>
            <select
              className={inputClass}
              disabled={busy || status === "loading"}
              onChange={(event) => {
                resetReschedule();
                setAppointmentStatus(event.target.value);
              }}
              value={appointmentStatus}
            >
              <option value="">
                {t("runtime.appointments.allStatuses", { lng: language })}
              </option>
              {APPOINTMENT_STATUS_VALUES.map((value) => (
                <option key={value} value={value}>
                  {localizedStatusLabels[value] ?? value}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>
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
                  {localizedWeekdays.map((label, index) => (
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
                    <strong>{localizedWeekdays[item.weekday]}</strong>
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
                          effectivePanelId,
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
                {t("runtime.appointments.upcomingWindow", { lng: language })}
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
          {message && (
            <p
              className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700"
              role="status"
            >
              {message}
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
                appointmentPrincipal={appointmentPrincipal}
                cancellationWindowMinutes={runtimeConfig.cancellationWindowMinutes}
                checkInEarlyMinutes={runtimeConfig.checkInEarlyMinutes}
                checkInLateMinutes={runtimeConfig.checkInLateMinutes}
                currentTime={currentTime}
                key={appointment.id}
                language={language}
                locale={dateLocales[language] ?? "az-AZ"}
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
                statusLabels={localizedStatusLabels}
                t={t}
                timezone={timezone}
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
            {status === "ready" && appointments.length === 100 && (
              <p className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-800">
                {t("runtime.appointments.resultLimitNotice", { lng: language })}
              </p>
            )}
          </div>
        </section>
      </div>
            </>
          )}
        </div>
      )}
      {pendingTransition && (
        <ConfirmDialog
          busy={busy}
          cancelLabel={t("runtime.appointments.confirmation.dismiss", {
            lng: language,
          })}
          confirmLabel={t(
            `runtime.appointments.confirmation.${pendingTransition.action}.confirm`,
            { lng: language },
          )}
          description={t(
            `runtime.appointments.confirmation.${pendingTransition.action}.description`,
            { lng: language },
          )}
          danger={pendingTransition.action !== "COMPLETE"}
          onClose={() => setPendingTransition(null)}
          onConfirm={confirmTransition}
          title={t(
            `runtime.appointments.confirmation.${pendingTransition.action}.title`,
            { lng: language },
          )}
        />
      )}
    </Modal>
  );
}

function AppointmentRow({
  appointment,
  appointmentPrincipal,
  busy,
  cancellationWindowMinutes,
  checkInEarlyMinutes,
  checkInLateMinutes,
  currentTime,
  language,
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
  timezone,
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
  const active =
    appointment.status === "PENDING" || appointment.status === "CONFIRMED";
  const appointmentTimezone = appointment.timezone || timezone;
  const minimumDate = calendarDateInTimeZone(
    new Date(currentTime),
    appointmentTimezone,
  );
  const customer = appointmentDisplayMember(appointment, true);
  return (
    <article className="rounded-2xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <UserRound className="size-4 text-indigo-600" />
            <strong className="text-sm text-slate-950">
              {memberName(customer)} → {memberName(appointment.provider)}
            </strong>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            {new Intl.DateTimeFormat(locale, {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: appointmentTimezone,
            }).format(new Date(appointment.startAt))}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {t("runtime.appointments.timezone", {
              lng: language,
              timezone: appointmentTimezone,
            })}
          </p>
          {appointment.reason && (
            <p className="mt-1 break-words text-xs text-slate-500">
              {t("runtime.appointments.reason", { lng: language })}: {appointment.reason}
            </p>
          )}
        </div>
        <span className={`rounded-lg px-2.5 py-1 text-xs font-black ${statusTones[appointment.status]}`}>
          {statusLabels[appointment.status] ?? appointment.status}
        </span>
      </div>
      {Object.values(actions).some(Boolean) && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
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
            <Button disabled={busy} onClick={() => onTransition("COMPLETE")} variant="secondary">
              {t("runtime.appointments.complete")}
            </Button>
          )}
          {actions.noShow && (
            <Button disabled={busy} onClick={() => onTransition("NO_SHOW")} variant="secondary">
              <UserX className="size-4" /> {t("runtime.appointments.noShow")}
            </Button>
          )}
          {actions.reschedule && (
            <Button
              aria-controls={`studio-reschedule-${appointment.id}`}
              aria-expanded={rescheduleOpen}
              disabled={busy}
              onClick={onToggleReschedule}
              variant="secondary"
            >
              <CalendarClock className="size-4" />
              {t("runtime.appointments.reschedule", { lng: language })}
            </Button>
          )}
          {actions.cancel && (
            <Button disabled={busy} onClick={() => onTransition("CANCEL")} variant="danger">
              <XCircle className="size-4" /> {t("runtime.appointments.cancel")}
            </Button>
          )}
        </div>
      )}
      {rescheduleOpen && active && actions.reschedule && (
        <form
          className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3"
          id={`studio-reschedule-${appointment.id}`}
          onSubmit={onRescheduleSubmit}
        >
          <p className="text-sm font-black text-slate-900">
            {t("runtime.appointments.rescheduleTitle", { lng: language })}
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <Field
              label={t("runtime.appointments.date", { lng: language })}
            >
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
            </Field>
            <Field
              label={t("runtime.appointments.availableTime", {
                lng: language,
              })}
            >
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
                    ? t("runtime.appointments.slotsLoading", {
                        lng: language,
                      })
                    : rescheduleSlots.length
                      ? t("runtime.appointments.selectTime", { lng: language })
                      : t("runtime.appointments.noSlots", { lng: language })}
                </option>
                {rescheduleSlots.map((slot) => (
                  <option key={slot.startAt} value={slot.startAt}>
                    {minuteToTime(slot.startMinute)}–
                    {minuteToTime(slot.endMinute % 1440)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {rescheduleTimezone && (
            <p className="mt-2 text-xs font-medium text-slate-500">
              {t("runtime.appointments.timezone", {
                lng: language,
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
              {t("runtime.appointments.saveReschedule", { lng: language })}
            </Button>
            <Button
              disabled={busy}
              onClick={onToggleReschedule}
              type="button"
              variant="secondary"
            >
              {t("runtime.appointments.closeReschedule", { lng: language })}
            </Button>
          </div>
        </form>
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

function runtimeGateTranslationKey({
  canManageAvailability,
  runtimeAlignment,
  runtimeStatus,
}) {
  if (runtimeStatus === "loading") return "smartCare.runtimeGate.loading";
  if (runtimeStatus === "failed") return "smartCare.runtimeGate.unavailable";
  if (runtimeAlignment === "UNPUBLISHED")
    return "smartCare.runtimeGate.unpublished";
  if (
    runtimeAlignment === "APPLICATION_INACTIVE" ||
    runtimeAlignment === "INSTALLATION_INACTIVE"
  )
    return "smartCare.runtimeGate.inactive";
  if (!canManageAvailability)
    return "smartCare.runtimeGate.accessRequired";
  return "smartCare.runtimeGate.publishChanges";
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
