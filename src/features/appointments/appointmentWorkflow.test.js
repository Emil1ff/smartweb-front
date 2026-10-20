import assert from "node:assert/strict";
import test from "node:test";
import {
  addCalendarDays,
  appointmentActions,
  appointmentDisplayMember,
  appointmentErrorMessage,
  appointmentListQuery,
  appointmentParticipantAccess,
  appointmentRuntimeAlignment,
  canBookAppointments,
} from "./appointmentWorkflow.js";

test("adds booking-horizon days as calendar dates", () => {
  assert.equal(addCalendarDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addCalendarDays("2026-12-31", 1), "2027-01-01");
});

test("builds a timezone-aware today/upcoming query and optional status", () => {
  assert.deepEqual(
    appointmentListQuery({
      panelId: "panel-1",
      timezone: "Asia/Baku",
      now: new Date("2026-10-18T12:00:00.000Z"),
      status: "CONFIRMED",
      view: "UPCOMING",
      horizonDays: 1,
    }),
    {
      panelId: "panel-1",
      from: "2026-10-17T20:00:00.000Z",
      to: "2026-10-19T20:00:00.000Z",
      status: "CONFIRMED",
      limit: 100,
    },
  );
});

test("supports an exact today view and caps the backend limit", () => {
  assert.deepEqual(
    appointmentListQuery({
      timezone: "UTC",
      now: new Date("2026-10-18T12:00:00.000Z"),
      view: "TODAY",
      limit: 500,
    }),
    {
      from: "2026-10-18T00:00:00.000Z",
      to: "2026-10-19T00:00:00.000Z",
      limit: 100,
    },
  );
});

test("preserves a 23-hour local day across DST", () => {
  const query = appointmentListQuery({
    timezone: "America/New_York",
    now: new Date("2026-03-08T12:00:00.000Z"),
    view: "TODAY",
  });
  assert.equal(query.from, "2026-03-08T05:00:00.000Z");
  assert.equal(query.to, "2026-03-09T04:00:00.000Z");
});

test("preserves a 25-hour local day across the fall DST boundary", () => {
  const query = appointmentListQuery({
    timezone: "America/New_York",
    now: new Date("2026-11-01T12:00:00.000Z"),
    view: "TODAY",
  });
  assert.equal(query.from, "2026-11-01T04:00:00.000Z");
  assert.equal(query.to, "2026-11-02T05:00:00.000Z");
});

test("does not pass unsupported status values to the API", () => {
  const query = appointmentListQuery({
    timezone: "UTC",
    now: new Date("2026-10-18T12:00:00.000Z"),
    status: "ACTIVE",
    horizonDays: 0,
  });
  assert.equal(query.status, undefined);
  assert.equal(query.from, "2026-10-18T00:00:00.000Z");
  assert.equal(query.to, "2026-10-19T00:00:00.000Z");
});

test("matches the authoritative appointment lifecycle", () => {
  const future = { startAt: "2026-10-18T13:00:00.000Z", endAt: "2026-10-18T13:30:00.000Z" };
  const past = { startAt: "2026-10-18T11:00:00.000Z", endAt: "2026-10-18T11:30:00.000Z" };
  const now = new Date("2026-10-18T12:00:00.000Z");
  assert.deepEqual(
    appointmentActions({ appointment: { status: "PENDING", ...future }, canManage: true, canReschedule: true, now }),
    { confirm: true, checkIn: false, complete: false, noShow: false, reschedule: true, cancel: true },
  );
  assert.deepEqual(
    appointmentActions({ appointment: { status: "CONFIRMED", ...past }, canManage: true, canReschedule: true, now }),
    { confirm: false, checkIn: true, complete: false, noShow: true, reschedule: true, cancel: true },
  );
  assert.deepEqual(
    appointmentActions({ appointment: { status: "CHECKED_IN", ...past }, canManage: true, canReschedule: true, now }),
    { confirm: false, checkIn: false, complete: true, noShow: false, reschedule: false, cancel: false },
  );
});

test("honors check-in and customer cancellation boundaries", () => {
  const appointment = {
    status: "CONFIRMED",
    startAt: "2026-10-18T12:00:00.000Z",
    endAt: "2026-10-18T12:30:00.000Z",
  };
  assert.equal(
    appointmentActions({ appointment, canManage: true, now: "2026-10-18T11:30:00.000Z" }).checkIn,
    true,
  );
  assert.equal(
    appointmentActions({ appointment, canManage: true, now: "2026-10-18T13:00:00.000Z" }).checkIn,
    true,
  );
  assert.equal(
    appointmentActions({ appointment, canManage: true, now: "2026-10-18T13:00:00.001Z" }).checkIn,
    false,
  );
  assert.equal(
    appointmentActions({ appointment, canManage: false, now: "2026-10-18T10:00:00.000Z" }).cancel,
    true,
  );
  assert.equal(
    appointmentActions({ appointment, canManage: false, now: "2026-10-18T10:00:00.001Z" }).cancel,
    false,
  );
});

test("keeps every terminal appointment immutable", () => {
  for (const status of ["CANCELLED", "COMPLETED", "NO_SHOW"]) {
    assert.equal(
      Object.values(
        appointmentActions({
          appointment: {
            status,
            startAt: "2026-10-18T11:00:00.000Z",
            endAt: "2026-10-18T11:30:00.000Z",
          },
          canManage: true,
          canReschedule: true,
          now: "2026-10-18T12:00:00.000Z",
        }),
      ).some(Boolean),
      false,
    );
  }
});

test("shows the customer to managers and provider to participants", () => {
  const appointment = {
    customer: { id: "customer" },
    provider: { id: "service-provider" },
  };
  assert.equal(appointmentDisplayMember(appointment, true).id, "customer");
  assert.equal(
    appointmentDisplayMember(appointment, false).id,
    "service-provider",
  );
});

test("authorizes appointment actions per participant instead of global role", () => {
  const appointment = {
    providerMembershipId: "provider",
    customerMembershipId: "customer",
  };
  assert.deepEqual(
    appointmentParticipantAccess(appointment, {
      membershipId: "customer",
      audienceScopes: ["INITIATOR", "PARTICIPANT"],
    }),
    {
      isProvider: false,
      isCustomer: true,
      isModerator: false,
      canManage: false,
      canReschedule: true,
      managesWorklist: false,
    },
  );
  assert.equal(
    appointmentParticipantAccess(appointment, {
      membershipId: "unrelated",
      audienceScopes: ["MODERATOR"],
    }).canManage,
    true,
  );
});

test("requires an active membership before exposing appointment booking", () => {
  assert.equal(
    canBookAppointments({ isOwner: true, audienceScopes: ["PARTICIPANT"] }),
    false,
  );
  assert.equal(
    canBookAppointments({
      membershipId: "member-1",
      audienceScopes: ["PARTICIPANT"],
    }),
    true,
  );
});

test("requires the current appointment config and panels to match the release", () => {
  const application = { status: "ACTIVE", publishedVersion: 3 };
  const installation = {
    id: "capability-1",
    status: "ACTIVE",
    manifestVersion: 1,
    config: { timezone: "Asia/Baku", slotMinutes: 30 },
    panelBindings: [{ panelId: "panel-1" }],
  };
  const publishedCapability = {
    id: "capability-1",
    version: 1,
    panelIds: ["panel-1"],
    manifest: {
      timezone: "Asia/Baku",
      slotMinutes: 30,
      cancellationWindowMinutes: 120,
      checkInEarlyMinutes: 30,
      checkInLateMinutes: 30,
    },
  };

  assert.equal(
    appointmentRuntimeAlignment({
      application,
      installation,
      publishedCapability,
    }),
    "READY",
  );
  assert.equal(
    appointmentRuntimeAlignment({
      application: {
        status: "ARCHIVED",
        publishedVersion: 0,
        lifecycle: { status: "ACTIVE", publishedVersion: 3 },
      },
      installation,
      publishedCapability,
    }),
    "READY",
    "the nested lifecycle projection is authoritative",
  );
  assert.equal(
    appointmentRuntimeAlignment({
      application,
      installation: {
        ...installation,
        config: {
          ...installation.config,
          extensionMetadata: { mode: "legacy" },
        },
      },
      publishedCapability: {
        ...publishedCapability,
        manifest: {
          ...publishedCapability.manifest,
          extensionMetadata: { mode: "retired" },
        },
      },
    }),
    "READY",
    "unrelated extension metadata must not block the appointment runtime",
  );
  assert.equal(
    appointmentRuntimeAlignment({
      application,
      installation: {
        ...installation,
        config: { ...installation.config, slotMinutes: 60 },
      },
      publishedCapability,
    }),
    "CONFIG_MISMATCH",
  );
  assert.equal(
    appointmentRuntimeAlignment({
      application: { ...application, publishedVersion: 0 },
      installation,
      publishedCapability,
    }),
    "UNPUBLISHED",
  );
});

test("maps stale appointment mutations to a clear conflict message", () => {
  assert.equal(
    appointmentErrorMessage(
      { code: "APPOINTMENT_VERSION_CONFLICT", message: "Conflict" },
      { fallback: "Failed", versionConflict: "Reloaded" },
    ),
    "Reloaded",
  );
  assert.equal(
    appointmentErrorMessage(new Error("Network"), {
      fallback: "Failed",
      versionConflict: "Reloaded",
    }),
    "Network",
  );
});
