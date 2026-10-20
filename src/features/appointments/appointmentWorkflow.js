import {
  applicationLifecycle,
  effectiveApplicationStatus,
} from "../applicationLifecycle/applicationLifecyclePolicy.js";

export const APPOINTMENT_STATUS_VALUES = [
  "PENDING",
  "CONFIRMED",
  "CHECKED_IN",
  "CANCELLED",
  "COMPLETED",
  "NO_SHOW",
];
export const APPOINTMENT_VIEW_VALUES = ["TODAY", "UPCOMING"];

export function appointmentListQuery({
  panelId,
  timezone = "UTC",
  now = new Date(),
  status = "",
  view = "UPCOMING",
  horizonDays = 366,
  limit = 100,
} = {}) {
  const current = validDate(now);
  const calendarDate = calendarDateInTimeZone(current, timezone);
  const endDate = addCalendarDays(
    calendarDate,
    view === "TODAY" ? 1 : horizonDays + 1,
  );
  const normalizedLimit = Math.min(100, Math.max(1, Number(limit) || 100));
  return {
    ...(panelId ? { panelId } : {}),
    from: zonedCalendarInstant(calendarDate, timezone).toISOString(),
    to: zonedCalendarInstant(endDate, timezone).toISOString(),
    ...(APPOINTMENT_STATUS_VALUES.includes(status) ? { status } : {}),
    limit: normalizedLimit,
  };
}

export function appointmentActions({
  appointment,
  canManage = false,
  canReschedule = false,
  now = Date.now(),
  checkInEarlyMinutes = 30,
  checkInLateMinutes = 30,
  cancellationWindowMinutes = 120,
} = {}) {
  const status = appointment?.status;
  const nowTime = validDate(now).getTime();
  const startTime = new Date(appointment?.startAt).getTime();
  const endTime = new Date(appointment?.endAt ?? appointment?.startAt).getTime();
  const started = startTime <= nowTime;
  const active = status === "PENDING" || status === "CONFIRMED";
  const checkInOpen =
    nowTime >= startTime - boundedMinutes(checkInEarlyMinutes, 30) * 60_000 &&
    nowTime <= endTime + boundedMinutes(checkInLateMinutes, 30) * 60_000;
  const customerCanCancel =
    nowTime <=
    startTime - boundedMinutes(cancellationWindowMinutes, 120) * 60_000;
  return {
    confirm: canManage && status === "PENDING",
    checkIn: canManage && status === "CONFIRMED" && checkInOpen,
    complete: canManage && status === "CHECKED_IN" && started,
    noShow: canManage && status === "CONFIRMED" && started,
    reschedule: canReschedule && active,
    cancel: active && (canManage || customerCanCancel),
  };
}

export function appointmentDisplayMember(appointment, managesWorklist) {
  return managesWorklist ? appointment?.customer : appointment?.provider;
}

export function appointmentParticipantAccess(
  appointment,
  { membershipId, isOwner = false, audienceScopes = [] } = {},
) {
  const scopes = new Set(audienceScopes);
  const isModerator = isOwner || scopes.has("MODERATOR");
  const isProvider =
    Boolean(membershipId) && appointment?.providerMembershipId === membershipId;
  const isCustomer =
    Boolean(membershipId) && appointment?.customerMembershipId === membershipId;
  return {
    isProvider,
    isCustomer,
    isModerator,
    canManage: isProvider || isModerator,
    canReschedule: isProvider || isCustomer || isModerator,
    managesWorklist: isProvider || isModerator,
  };
}

export function canBookAppointments({
  membershipId,
  isOwner = false,
  audienceScopes = [],
} = {}) {
  if (!membershipId) return false;
  return isOwner || audienceScopes.includes("PARTICIPANT");
}

export function appointmentRuntimeAlignment({
  application,
  installation,
  publishedCapability,
} = {}) {
  const lifecycle = applicationLifecycle(application);
  if (Number(lifecycle.publishedVersion ?? 0) < 1) return "UNPUBLISHED";
  if (effectiveApplicationStatus(application) !== "ACTIVE")
    return "APPLICATION_INACTIVE";
  if (installation?.status !== "ACTIVE") return "INSTALLATION_INACTIVE";
  if (!publishedCapability || publishedCapability.id !== installation.id)
    return "CAPABILITY_UNPUBLISHED";
  if (publishedCapability.version !== installation.manifestVersion)
    return "MANIFEST_MISMATCH";

  const currentPanels = (installation.panelBindings ?? [])
    .map(({ panelId }) => panelId)
    .sort();
  const publishedPanels = [...(publishedCapability.panelIds ?? [])].sort();
  if (JSON.stringify(currentPanels) !== JSON.stringify(publishedPanels))
    return "PANEL_MISMATCH";

  const currentConfig = normalizeAppointmentConfig(installation.config);
  const publishedConfig = normalizeAppointmentConfig(publishedCapability.manifest);
  return JSON.stringify(currentConfig) === JSON.stringify(publishedConfig)
    ? "READY"
    : "CONFIG_MISMATCH";
}

function normalizeAppointmentConfig(config = {}) {
  return {
    timezone: config.timezone || "UTC",
    slotMinutes: integerOr(config.slotMinutes, 30),
    cancellationWindowMinutes: integerOr(config.cancellationWindowMinutes, 120),
    checkInEarlyMinutes: integerOr(config.checkInEarlyMinutes, 30),
    checkInLateMinutes: integerOr(config.checkInLateMinutes, 30),
  };
}

export function isAppointmentVersionConflict(error) {
  return error?.code === "APPOINTMENT_VERSION_CONFLICT";
}

export function appointmentErrorMessage(error, { fallback, versionConflict }) {
  return isAppointmentVersionConflict(error)
    ? versionConflict
    : error?.message || fallback;
}

export function calendarDateInTimeZone(date, timezone = "UTC") {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(validDate(date));
    const value = (type) =>
      parts.find((part) => part.type === type)?.value ?? "";
    return `${value("year")}-${value("month")}-${value("day")}`;
  } catch {
    return validDate(date).toISOString().slice(0, 10);
  }
}

function zonedCalendarInstant(calendarDate, timezone) {
  const [year, month, day] = calendarDate.split("-").map(Number);
  const expected = Date.UTC(year, month - 1, day);
  let instant = expected;
  try {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const representedDate = calendarDateInTimeZone(new Date(instant), timezone);
      const [localYear, localMonth, localDay] = representedDate.split("-").map(Number);
      const localMidnight = Date.UTC(localYear, localMonth - 1, localDay);
      const localTime = localTimeInZone(new Date(instant), timezone);
      const represented = localMidnight + localTime;
      const correction = expected - represented;
      if (correction === 0) break;
      instant += correction;
    }
  } catch {
    return new Date(expected);
  }
  return new Date(instant);
}

function localTimeInZone(date, timezone) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return ((value("hour") * 60 + value("minute")) * 60 + value("second")) * 1000;
}

export function addCalendarDays(value, days) {
  const date = new Date(`${value}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function validDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function boundedMinutes(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : fallback;
}

function integerOr(value, fallback) {
  return Number.isInteger(value) ? value : fallback;
}
