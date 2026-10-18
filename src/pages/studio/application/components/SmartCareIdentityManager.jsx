import {
  HeartPulse,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  UsersRound,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  careProtectionDraftCanSave,
  careProtectionDraftIsDirty,
  careProtectionUpdateInput,
  createCareProtectionDraft,
  editCareProtectionDraft,
  reconcileCareProtectionDraft,
} from "@/features/smartCare/careProtectionDraft";
import { capabilitiesApi, smartCareApi } from "@/services/api";

const emptyDirectory = { patients: [], practitioners: [], careTeam: [] };

export function SmartCareIdentityManager({
  applicationId,
  installation,
  members,
  onInstallationUpdated,
}) {
  const { t } = useTranslation();
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [directory, setDirectory] = useState(emptyDirectory);
  const [status, setStatus] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [patientMembershipId, setPatientMembershipId] = useState("");
  const [patientNumber, setPatientNumber] = useState("");
  const [patientStatus, setPatientStatus] = useState("ACTIVE");
  const [practitionerMembershipId, setPractitionerMembershipId] = useState("");
  const [practitionerNumber, setPractitionerNumber] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [practitionerStatus, setPractitionerStatus] = useState("ACTIVE");
  const [assignmentPatientId, setAssignmentPatientId] = useState("");
  const [assignmentPractitionerId, setAssignmentPractitionerId] = useState("");
  const [assignmentRole, setAssignmentRole] = useState("PRIMARY");
  const [assignmentStartsAt, setAssignmentStartsAt] = useState("");
  const [endingAssignment, setEndingAssignment] = useState(null);
  const [storedCareProtectionDraft, setStoredCareProtectionDraft] = useState(() =>
    createCareProtectionDraft(installation),
  );
  const careProtectionDraft = reconcileCareProtectionDraft(
    storedCareProtectionDraft,
    installation,
  );

  const load = useCallback(
    async (signal) => {
      setStatus("loading");
      setError("");
      try {
        const response = await smartCareApi.directory(
          language,
          token,
          applicationId,
          signal,
        );
        const next = response.data ?? emptyDirectory;
        const normalized = {
          patients: next.patients ?? [],
          practitioners: next.practitioners ?? [],
          careTeam: next.careTeam ?? [],
        };
        setDirectory(normalized);
        setStatus("ready");
        return normalized;
      } catch (requestError) {
        if (requestError.name === "AbortError") return;
        setStatus("failed");
        setError(
          requestError.message ||
            t("smartCare.errors.loadFailed", { lng: language }),
        );
      }
    },
    [applicationId, language, t, token],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    return () => controller.abort();
  }, [load]);

  const activeMembers = useMemo(
    () =>
      (members ?? []).filter(
        (member) =>
          member.status === "ACTIVE" &&
          !member.deletedAt &&
          member.user?.isActive === true,
      ),
    [members],
  );
  const activeMembershipIds = useMemo(
    () => new Set(activeMembers.map(({ id }) => id)),
    [activeMembers],
  );
  const activePatients = directory.patients.filter(
    (profile) =>
      profile.status === "ACTIVE" &&
      activeMembershipIds.has(profile.membershipId),
  );
  const activePractitioners = directory.practitioners.filter(
    (profile) =>
      profile.status === "ACTIVE" &&
      activeMembershipIds.has(profile.membershipId),
  );
  const selectedPatient = directory.patients.find(
    (profile) => profile.membershipId === patientMembershipId,
  );
  const selectedPractitioner = directory.practitioners.find(
    (profile) => profile.membershipId === practitionerMembershipId,
  );

  const selectedAssignmentPatient = activePatients.find(
    (profile) => profile.id === assignmentPatientId,
  );
  const selectedAssignmentPractitioner = activePractitioners.find(
    (profile) => profile.id === assignmentPractitionerId,
  );
  const assignmentIsSelfCare =
    selectedAssignmentPatient?.membershipId &&
    selectedAssignmentPatient.membershipId ===
      selectedAssignmentPractitioner?.membershipId;
  const assignmentAlreadyActive = directory.careTeam.some(
    (assignment) =>
      assignment.status === "ACTIVE" &&
      !assignment.endedAt &&
      assignment.patientProfileId === assignmentPatientId &&
      assignment.practitionerProfileId === assignmentPractitionerId,
  );
  const careProtectionChanged = careProtectionDraftIsDirty(
    careProtectionDraft,
  );
  const careProtectionRemoteChanged =
    reconcileCareProtectionDraft(careProtectionDraft, installation)
      .remoteChanged;
  const canEditCapability = ["DRAFT", "SUSPENDED"].includes(
    installation.status,
  );
  const directoryBusy = busy || status !== "ready";

  const syncProfileEditors = (snapshot) => {
    if (!snapshot) return;
    if (patientMembershipId) {
      const patient = snapshot.patients.find(
        (profile) => profile.membershipId === patientMembershipId,
      );
      if (patient) {
        setPatientNumber(patient.medicalRecordNumber ?? "");
        setPatientStatus(patient.status ?? "ACTIVE");
      }
    }
    if (practitionerMembershipId) {
      const practitioner = snapshot.practitioners.find(
        (profile) => profile.membershipId === practitionerMembershipId,
      );
      if (practitioner) {
        setPractitionerNumber(practitioner.practitionerNumber ?? "");
        setLicenseNumber(practitioner.licenseNumber ?? "");
        setSpecialty(practitioner.specialty ?? "");
        setPractitionerStatus(practitioner.status ?? "ACTIVE");
      }
    }
  };

  const refreshDirectory = async () => {
    const snapshot = await load();
    syncProfileEditors(snapshot);
  };

  const mutate = async (
    operation,
    successKey,
    afterSuccess,
    afterVersionConflict,
  ) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
      const snapshot = await load();
      syncProfileEditors(snapshot);
      afterSuccess?.();
      setMessage(t(successKey, { lng: language }));
    } catch (requestError) {
      if (isVersionConflict(requestError)) {
        const snapshot = await load();
        syncProfileEditors(snapshot);
        afterVersionConflict?.(snapshot);
      }
      setError(
        isVersionConflict(requestError)
          ? t("smartCare.errors.versionConflict", { lng: language })
          : smartCareErrorMessage(requestError, t, language),
      );
    } finally {
      setBusy(false);
    }
  };

  const selectPatientMember = (membershipId) => {
    const profile = directory.patients.find(
      (item) => item.membershipId === membershipId,
    );
    setPatientMembershipId(membershipId);
    setPatientNumber(profile?.medicalRecordNumber ?? "");
    setPatientStatus(profile?.status ?? "ACTIVE");
  };

  const selectPractitionerMember = (membershipId) => {
    const profile = directory.practitioners.find(
      (item) => item.membershipId === membershipId,
    );
    setPractitionerMembershipId(membershipId);
    setPractitionerNumber(profile?.practitionerNumber ?? "");
    setLicenseNumber(profile?.licenseNumber ?? "");
    setSpecialty(profile?.specialty ?? "");
    setPractitionerStatus(profile?.status ?? "ACTIVE");
  };

  const savePatient = (event) => {
    event.preventDefault();
    if (directoryBusy || !patientMembershipId) return;
    mutate(
      () =>
        smartCareApi.savePatient(
          language,
          token,
          applicationId,
          patientMembershipId,
          {
            version: selectedPatient?.version ?? 0,
            ...(patientNumber.trim()
              ? { medicalRecordNumber: patientNumber.trim() }
              : {}),
            status: patientStatus,
          },
        ),
      "smartCare.messages.patientSaved",
    );
  };

  const savePractitioner = (event) => {
    event.preventDefault();
    if (directoryBusy || !practitionerMembershipId) return;
    mutate(
      () =>
        smartCareApi.savePractitioner(
          language,
          token,
          applicationId,
          practitionerMembershipId,
          {
            version: selectedPractitioner?.version ?? 0,
            ...(practitionerNumber.trim()
              ? { practitionerNumber: practitionerNumber.trim() }
              : {}),
            ...(licenseNumber.trim()
              ? { licenseNumber: licenseNumber.trim() }
              : {}),
            ...(specialty.trim() ? { specialty: specialty.trim() } : {}),
            status: practitionerStatus,
          },
        ),
      "smartCare.messages.practitionerSaved",
    );
  };

  const createAssignment = (event) => {
    event.preventDefault();
    if (
      directoryBusy ||
      !selectedAssignmentPatient ||
      !selectedAssignmentPractitioner ||
      assignmentIsSelfCare ||
      assignmentAlreadyActive
    )
      return;
    mutate(
      () =>
        smartCareApi.assign(language, token, applicationId, {
          patientProfileId: assignmentPatientId,
          practitionerProfileId: assignmentPractitionerId,
          role: assignmentRole,
          ...(assignmentStartsAt
            ? { startsAt: new Date(assignmentStartsAt).toISOString() }
            : {}),
        }),
      "smartCare.messages.assignmentCreated",
      () => {
        setAssignmentPatientId("");
        setAssignmentPractitionerId("");
        setAssignmentStartsAt("");
      },
    );
  };

  const endAssignment = () => {
    if (directoryBusy || !endingAssignment) return;
    const current = endingAssignment;
    mutate(
      () =>
        smartCareApi.endAssignment(
          language,
          token,
          applicationId,
          current.id,
          { version: current.version },
        ),
      "smartCare.messages.assignmentEnded",
      () => setEndingAssignment(null),
      () => setEndingAssignment(null),
    );
  };

  const saveProtection = async () => {
    if (!canEditCapability || !careProtectionChanged) return;
    const input = careProtectionUpdateInput(
      careProtectionDraft,
      installation,
    );
    if (!input) {
      setStoredCareProtectionDraft(careProtectionDraft);
      setError(
        t("smartCare.errors.protectionChangedRemotely", { lng: language }),
      );
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await capabilitiesApi.update(
        language,
        token,
        applicationId,
        installation.id,
        input,
      );
      if (response.data?.capability) {
        setStoredCareProtectionDraft(
          createCareProtectionDraft(response.data.capability),
        );
      }
      await onInstallationUpdated?.();
      setMessage(
        t("smartCare.messages.protectionSaved", { lng: language }),
      );
    } catch (requestError) {
      if (isVersionConflict(requestError)) {
        try {
          const snapshot = await onInstallationUpdated?.();
          const refreshed = snapshot?.installations?.find(
            (item) => item.id === installation.id,
          );
          if (refreshed)
            setStoredCareProtectionDraft(
              createCareProtectionDraft(refreshed),
            );
        } catch {
          // Keep the stale-save conflict as the actionable error even when
          // the best-effort refresh also fails.
        }
      }
      setError(
        isVersionConflict(requestError)
          ? t("smartCare.errors.versionConflict", { lng: language })
          : smartCareErrorMessage(requestError, t, language),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 p-5 sm:p-6">
      <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <h3 className="font-black text-slate-950">
                {t("smartCare.protection.title", { lng: language })}
              </h3>
              <p className="mt-1 max-w-3xl text-sm text-slate-600">
                {t("smartCare.protection.description", { lng: language })}
              </p>
            </div>
          </div>
          <Button
            disabled={
              !canEditCapability ||
              !careProtectionChanged ||
              careProtectionRemoteChanged ||
              !careProtectionDraftCanSave(
                careProtectionDraft,
                installation,
              ) ||
              busy
            }
            onClick={saveProtection}
          >
            {t("smartCare.protection.save", { lng: language })}
          </Button>
        </div>
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-indigo-200 bg-white p-3">
          <input
            checked={careProtectionDraft.value}
            className="mt-1"
            disabled={!canEditCapability || busy}
            onChange={(event) =>
              setStoredCareProtectionDraft(
                editCareProtectionDraft(
                  careProtectionDraft,
                  event.target.checked,
                ),
              )
            }
            type="checkbox"
          />
          <span>
            <strong className="block text-sm text-slate-900">
              {t("smartCare.protection.requireRelationship", {
                lng: language,
              })}
            </strong>
            <small className="mt-1 block leading-5 text-slate-500">
              {canEditCapability
                ? t("smartCare.protection.editableHelp", { lng: language })
                : t("smartCare.protection.suspendHelp", { lng: language })}
            </small>
          </span>
        </label>
        {careProtectionRemoteChanged && (
          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
            role="alert"
          >
            <span>
              {t("smartCare.protection.remoteChanged", { lng: language })}
            </span>
            <Button
              disabled={busy}
              onClick={() => {
                setStoredCareProtectionDraft(
                  createCareProtectionDraft(installation),
                );
                setError("");
              }}
              variant="secondary"
            >
              {t("smartCare.protection.loadLatest", { lng: language })}
            </Button>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-black text-slate-950">
            {t("smartCare.directory.title", { lng: language })}
          </h3>
          <p className="text-sm text-slate-500">
            {t("smartCare.directory.description", { lng: language })}
          </p>
        </div>
        <Button
          disabled={busy || status === "loading"}
          onClick={() => void refreshDirectory()}
          variant="secondary"
        >
          <RefreshCw className="size-4" />
          {t("smartCare.refresh", { lng: language })}
        </Button>
      </div>

      {message && (
        <p
          className="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700"
          role="status"
        >
          {message}
        </p>
      )}
      {error && (
        <p
          className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700"
          role="alert"
        >
          {error}
        </p>
      )}
      {status === "loading" && (
        <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
          {t("smartCare.loading", { lng: language })}
        </p>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <ProfileForm
          icon={HeartPulse}
          title={t("smartCare.patient.title", { lng: language })}
          description={t("smartCare.patient.description", { lng: language })}
          memberLabel={t("smartCare.member", { lng: language })}
          members={activeMembers}
          membershipId={patientMembershipId}
          onMembershipChange={selectPatientMember}
          onSubmit={savePatient}
          busy={directoryBusy}
          submitLabel={t(
            selectedPatient
              ? "smartCare.actions.updateProfile"
              : "smartCare.actions.createProfile",
            { lng: language },
          )}
        >
          <Field label={t("smartCare.patient.number", { lng: language })}>
            <input
              className={inputClass}
              maxLength={64}
              onChange={(event) => setPatientNumber(event.target.value)}
              pattern="[A-Za-z0-9][A-Za-z0-9._/-]{1,63}"
              placeholder={t("smartCare.generatedIfEmpty", { lng: language })}
              value={patientNumber}
            />
          </Field>
          <StatusField
            language={language}
            onChange={setPatientStatus}
            t={t}
            value={patientStatus}
          />
        </ProfileForm>

        <ProfileForm
          icon={Stethoscope}
          title={t("smartCare.practitioner.title", { lng: language })}
          description={t("smartCare.practitioner.description", {
            lng: language,
          })}
          memberLabel={t("smartCare.member", { lng: language })}
          members={activeMembers}
          membershipId={practitionerMembershipId}
          onMembershipChange={selectPractitionerMember}
          onSubmit={savePractitioner}
          busy={directoryBusy}
          submitLabel={t(
            selectedPractitioner
              ? "smartCare.actions.updateProfile"
              : "smartCare.actions.createProfile",
            { lng: language },
          )}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={t("smartCare.practitioner.number", { lng: language })}
            >
              <input
                className={inputClass}
                maxLength={64}
                onChange={(event) =>
                  setPractitionerNumber(event.target.value)
                }
                pattern="[A-Za-z0-9][A-Za-z0-9._/-]{1,63}"
                placeholder={t("smartCare.generatedIfEmpty", {
                  lng: language,
                })}
                value={practitionerNumber}
              />
            </Field>
            <Field
              label={t("smartCare.practitioner.license", { lng: language })}
            >
              <input
                className={inputClass}
                maxLength={64}
                onChange={(event) => setLicenseNumber(event.target.value)}
                pattern="[A-Za-z0-9][A-Za-z0-9._/-]{1,63}"
                value={licenseNumber}
              />
            </Field>
          </div>
          <Field
            label={t("smartCare.practitioner.specialty", { lng: language })}
          >
            <input
              className={inputClass}
              maxLength={120}
              minLength={2}
              onChange={(event) => setSpecialty(event.target.value)}
              value={specialty}
            />
          </Field>
          <StatusField
            language={language}
            onChange={setPractitionerStatus}
            t={t}
            value={practitionerStatus}
          />
        </ProfileForm>
      </div>

      <section className="rounded-2xl border border-slate-200 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cyan-50 text-cyan-700">
            <UsersRound className="size-5" />
          </span>
          <div>
            <h3 className="font-black text-slate-950">
              {t("smartCare.careTeam.title", { lng: language })}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {t("smartCare.careTeam.description", { lng: language })}
            </p>
          </div>
        </div>
        <form
          className="mt-4 grid gap-3 lg:grid-cols-4"
          onSubmit={createAssignment}
        >
          <Field label={t("smartCare.patient.label", { lng: language })}>
            <select
              className={inputClass}
              disabled={directoryBusy}
              onChange={(event) => setAssignmentPatientId(event.target.value)}
              value={assignmentPatientId}
            >
              <option value="">
                {t("smartCare.patient.select", { lng: language })}
              </option>
              {activePatients.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profileName(profile)} · {profile.medicalRecordNumber}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label={t("smartCare.practitioner.label", { lng: language })}
          >
            <select
              className={inputClass}
              disabled={directoryBusy}
              onChange={(event) =>
                setAssignmentPractitionerId(event.target.value)
              }
              value={assignmentPractitionerId}
            >
              <option value="">
                {t("smartCare.practitioner.select", { lng: language })}
              </option>
              {activePractitioners.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profileName(profile)} · {profile.practitionerNumber}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("smartCare.careTeam.role", { lng: language })}>
            <select
              className={inputClass}
              disabled={directoryBusy}
              onChange={(event) => setAssignmentRole(event.target.value)}
              value={assignmentRole}
            >
              {["PRIMARY", "CONSULTING", "COVERING"].map((role) => (
                <option key={role} value={role}>
                  {t(`smartCare.roles.${role}`, { lng: language })}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("smartCare.careTeam.startsAt", { lng: language })}>
            <input
              className={inputClass}
              disabled={directoryBusy}
              onChange={(event) => setAssignmentStartsAt(event.target.value)}
              type="datetime-local"
              value={assignmentStartsAt}
            />
          </Field>
          {assignmentIsSelfCare && (
            <p
              className="rounded-xl bg-amber-50 p-3 text-sm font-bold text-amber-800 lg:col-span-4"
              role="alert"
            >
              {t("smartCare.careTeam.selfCareBlocked", { lng: language })}
            </p>
          )}
          {assignmentAlreadyActive && (
            <p
              className="rounded-xl bg-amber-50 p-3 text-sm font-bold text-amber-800 lg:col-span-4"
              role="alert"
            >
              {t("smartCare.careTeam.duplicateBlocked", { lng: language })}
            </p>
          )}
          <div className="lg:col-span-4">
            <Button
              disabled={
                directoryBusy ||
                !selectedAssignmentPatient ||
                !selectedAssignmentPractitioner ||
                assignmentIsSelfCare ||
                assignmentAlreadyActive
              }
              type="submit"
            >
              <UserPlus className="size-4" />
              {t("smartCare.actions.assign", { lng: language })}
            </Button>
          </div>
        </form>

        <div className="mt-5 space-y-2">
          {directory.careTeam.map((assignment) => (
            <article
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
              key={assignment.id}
            >
              <div className="min-w-0 text-sm">
                <strong className="text-slate-950">
                  {profileName(assignment.patient)} → {profileName(assignment.practitioner)}
                </strong>
                <p className="mt-1 text-xs text-slate-500">
                  {t(`smartCare.roles.${assignment.role}`, { lng: language })}
                  {" · "}
                  {formatDate(assignment.startsAt, language)}
                  {assignment.endedAt
                    ? ` – ${formatDate(assignment.endedAt, language)}`
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-lg px-2.5 py-1 text-xs font-black ${
                    assignment.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {t(`smartCare.status.${assignment.status}`, {
                    lng: language,
                  })}
                </span>
                {assignment.status === "ACTIVE" && (
                  <Button
                    disabled={directoryBusy}
                    onClick={() => setEndingAssignment(assignment)}
                    variant="secondary"
                  >
                    {t("smartCare.actions.end", { lng: language })}
                  </Button>
                )}
              </div>
            </article>
          ))}
          {status === "ready" && !directory.careTeam.length && (
            <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">
              {t("smartCare.careTeam.empty", { lng: language })}
            </p>
          )}
        </div>
      </section>

      {endingAssignment && (
        <ConfirmDialog
          busy={busy}
          cancelLabel={t("runtime.appointments.confirmation.dismiss", {
            lng: language,
          })}
          confirmLabel={t("smartCare.actions.end", { lng: language })}
          description={t("smartCare.careTeam.endDescription", {
            lng: language,
          })}
          onClose={() => setEndingAssignment(null)}
          onConfirm={endAssignment}
          title={t("smartCare.careTeam.endTitle", { lng: language })}
        />
      )}
    </div>
  );
}

function ProfileForm({
  icon: Icon,
  title,
  description,
  memberLabel,
  members,
  membershipId,
  onMembershipChange,
  onSubmit,
  busy,
  submitLabel,
  children,
}) {
  return (
    <form onSubmit={onSubmit}>
      <fieldset
        className="rounded-2xl border border-slate-200 p-4 sm:p-5"
        disabled={busy}
      >
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <Icon className="size-5" />
          </span>
          <div>
            <h3 className="font-black text-slate-950">{title}</h3>
            <p className="mt-1 text-sm text-slate-500">{description}</p>
          </div>
        </div>
        <div className="mt-4 space-y-3">
          <Field label={memberLabel}>
            <select
              className={inputClass}
              onChange={(event) => onMembershipChange(event.target.value)}
              value={membershipId}
            >
              <option value="">—</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {memberName(member)}
                </option>
              ))}
            </select>
          </Field>
          {children}
          <Button disabled={busy || !membershipId} type="submit">
            {submitLabel}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

function StatusField({ language, onChange, t, value }) {
  return (
    <Field label={t("smartCare.profileStatus", { lng: language })}>
      <select
        className={inputClass}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {[
          "ACTIVE",
          "SUSPENDED",
        ].map((status) => (
          <option key={status} value={status}>
            {t(`smartCare.status.${status}`, { lng: language })}
          </option>
        ))}
      </select>
    </Field>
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
  return (
    [profile?.firstName, profile?.lastName].filter(Boolean).join(" ") ||
    member?.user?.username ||
    member?.user?.email ||
    "—"
  );
}

function profileName(profile) {
  return memberName(profile?.membership);
}

function formatDate(value, language) {
  return new Intl.DateTimeFormat(language === "az" ? "az-AZ" : language, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function isVersionConflict(error) {
  return (
    error?.status === 409 &&
    (error?.code === "CAPABILITY_VERSION_CONFLICT" ||
      String(error?.code ?? "").endsWith("_VERSION_CONFLICT"))
  );
}

const smartCareErrorKeys = {
  SMARTCARE_PATIENT_PROFILE_CONFLICT: "identifierConflict",
  SMARTCARE_PRACTITIONER_PROFILE_CONFLICT: "identifierConflict",
  SMARTCARE_ACTIVE_ASSIGNMENT_EXISTS: "duplicateAssignment",
  SMARTCARE_SELF_CARE_ASSIGNMENT_FORBIDDEN: "selfCare",
  SMARTCARE_MEMBERSHIP_SCOPE_INVALID: "inactiveMember",
  SMARTCARE_PROFILE_SCOPE_INVALID: "inactiveProfile",
  SMARTCARE_ASSIGNMENT_END_INVALID: "invalidEnd",
  SMARTCARE_ASSIGNMENT_NOT_FOUND: "assignmentNotFound",
};

function smartCareErrorMessage(error, t, language) {
  const key = smartCareErrorKeys[error?.code];
  return key
    ? t(`smartCare.errors.${key}`, { lng: language })
    : error?.message || t("smartCare.errors.actionFailed", { lng: language });
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
