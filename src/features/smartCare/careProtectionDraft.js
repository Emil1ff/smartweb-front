function protectionValue(installation) {
  return installation?.config?.requireCareRelationship === true;
}

export function createCareProtectionDraft(installation) {
  const value = protectionValue(installation);
  return {
    installationId: installation?.id ?? null,
    value,
    baseValue: value,
    baseVersion: installation?.version ?? null,
    baseConfig: { ...(installation?.config ?? {}) },
    remoteValue: value,
    remoteVersion: installation?.version ?? null,
    remoteChanged: false,
  };
}

export function careProtectionDraftIsDirty(draft) {
  return Boolean(draft) && draft.value !== draft.baseValue;
}

export function reconcileCareProtectionDraft(draft, installation) {
  if (!draft || draft.installationId !== (installation?.id ?? null)) {
    return createCareProtectionDraft(installation);
  }

  const remoteValue = protectionValue(installation);
  const remoteVersion = installation?.version ?? null;
  if (!careProtectionDraftIsDirty(draft)) {
    return createCareProtectionDraft(installation);
  }

  const remoteChanged =
    draft.remoteChanged ||
    remoteVersion !== draft.baseVersion ||
    remoteValue !== draft.baseValue;
  return {
    ...draft,
    remoteValue,
    remoteVersion,
    remoteChanged,
  };
}

export function editCareProtectionDraft(draft, value) {
  return { ...draft, value: value === true };
}

export function careProtectionDraftCanSave(draft, installation) {
  if (!careProtectionDraftIsDirty(draft) || draft.remoteChanged) return false;
  return (
    draft.installationId === (installation?.id ?? null) &&
    draft.baseVersion === (installation?.version ?? null) &&
    draft.baseValue === protectionValue(installation)
  );
}

export function careProtectionUpdateInput(draft, installation) {
  if (!careProtectionDraftCanSave(draft, installation)) return null;
  return {
    version: draft.baseVersion,
    config: {
      ...draft.baseConfig,
      requireCareRelationship: draft.value,
    },
  };
}
