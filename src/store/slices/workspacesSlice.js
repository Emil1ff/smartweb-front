import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { workspaceApi } from "@/services/api";

function requestContext(getState) {
  const state = getState();
  return {
    language: state.ui.language,
    token: state.auth.tokens?.accessToken,
    actorId: state.auth.user?.id ?? null,
  };
}

function reject(error, rejectWithValue, details = {}) {
  return rejectWithValue({
    ...details,
    code: error.code ?? "REQUEST_FAILED",
    status: error.status,
    message: error.message ?? "Server sorğusu tamamlanmadı.",
    checks: error.payload?.checks,
    errors: Array.isArray(error.payload?.errors) ? error.payload.errors : [],
  });
}

function requiredArray(response, key) {
  const value = response?.data?.[key];
  if (Array.isArray(value)) return value;
  throw invalidResponse(key);
}

function requiredObject(response, key) {
  const value = response?.data?.[key];
  if (value && typeof value === "object" && !Array.isArray(value)) return value;
  throw invalidResponse(key);
}

function invalidResponse(key) {
  const error = new TypeError(`Workspace API cavabında data.${key} yoxdur.`);
  error.code = "WORKSPACE_RESPONSE_INVALID";
  error.status = 502;
  return error;
}

export const fetchWorkspaces = createAsyncThunk(
  "workspaces/fetchAll",
  async (includeDeleted = false, { getState, rejectWithValue, signal }) => {
    const { language, token } = requestContext(getState);
    try {
      const response = await workspaceApi.list(language, token, {
        includeDeleted,
        signal,
      });
      return {
        items: requiredArray(response, "workspaces"),
        includeDeleted,
      };
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

export const createWorkspace = createAsyncThunk(
  "workspaces/create",
  async (input, { getState, rejectWithValue }) => {
    const { language, token } = requestContext(getState);
    try {
      const response = await workspaceApi.create(language, token, input);
      return requiredObject(response, "workspace");
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

export const updateWorkspace = createAsyncThunk(
  "workspaces/update",
  async ({ id, ...input }, { getState, rejectWithValue }) => {
    const { language, token } = requestContext(getState);
    try {
      const response = await workspaceApi.update(language, token, id, input);
      return requiredObject(response, "workspace");
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

export const deleteWorkspace = createAsyncThunk(
  "workspaces/delete",
  async (id, { getState, rejectWithValue }) => {
    const { language, token } = requestContext(getState);
    try {
      await workspaceApi.remove(language, token, id);
      return { id, deletedAt: new Date().toISOString() };
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

export const restoreWorkspace = createAsyncThunk(
  "workspaces/restore",
  async (id, { getState, rejectWithValue }) => {
    const { language, token } = requestContext(getState);
    try {
      const response = await workspaceApi.restore(language, token, id);
      return requiredObject(response, "workspace");
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

export const fetchWorkspaceTeam = createAsyncThunk(
  "workspaces/fetchTeam",
  async (input, { getState, rejectWithValue, signal }) => {
    const workspaceId = workspaceIdFrom(input);
    const { language, token } = requestContext(getState);
    try {
      const [membersResponse, invitationsResponse] = await Promise.all([
        workspaceApi.members(language, token, workspaceId, signal),
        workspaceApi.invitations(language, token, workspaceId, signal),
      ]);
      return {
        workspaceId,
        members: requiredArray(membersResponse, "members"),
        invitations: requiredArray(invitationsResponse, "invitations"),
      };
    } catch (error) {
      return reject(error, rejectWithValue, { workspaceId });
    }
  },
);

export const inviteWorkspaceMember = createAsyncThunk(
  "workspaces/inviteMember",
  async (input, { getState, rejectWithValue }) => {
    const { workspaceId, ...fields } = input;
    const invitation = input.input ?? fields;
    const { language, token } = requestContext(getState);
    try {
      const response = await workspaceApi.invite(
        language,
        token,
        workspaceId,
        invitation,
      );
      return {
        workspaceId,
        invitation: requiredObject(response, "invitation"),
      };
    } catch (error) {
      return reject(error, rejectWithValue, { workspaceId });
    }
  },
);

export const revokeWorkspaceInvitation = createAsyncThunk(
  "workspaces/revokeInvitation",
  async (
    { workspaceId, invitationId },
    { getState, rejectWithValue },
  ) => {
    const { language, token } = requestContext(getState);
    try {
      const response = await workspaceApi.revokeInvitation(
        language,
        token,
        workspaceId,
        invitationId,
      );
      const confirmedId = response?.data?.invitationId;
      if (confirmedId !== invitationId) throw invalidResponse("invitationId");
      return { workspaceId, invitationId };
    } catch (error) {
      return reject(error, rejectWithValue, { workspaceId });
    }
  },
);

export const updateWorkspaceMemberRole = createAsyncThunk(
  "workspaces/updateMemberRole",
  async (
    { workspaceId, membershipId, role, version },
    { getState, rejectWithValue },
  ) => {
    const { language, token } = requestContext(getState);
    try {
      const response = await workspaceApi.updateMember(
        language,
        token,
        workspaceId,
        membershipId,
        { role, version },
      );
      return {
        workspaceId,
        membership: requiredObject(response, "membership"),
      };
    } catch (error) {
      return reject(error, rejectWithValue, { workspaceId });
    }
  },
);

export const removeWorkspaceMember = createAsyncThunk(
  "workspaces/removeMember",
  async (
    { workspaceId, membershipId, version },
    { getState, rejectWithValue },
  ) => {
    const { actorId, language, token } = requestContext(getState);
    try {
      const response = await workspaceApi.removeMember(
        language,
        token,
        workspaceId,
        membershipId,
        { version },
      );
      const confirmedId = response?.data?.membershipId;
      if (confirmedId !== membershipId) throw invalidResponse("membershipId");
      return { actorId, workspaceId, membershipId };
    } catch (error) {
      return reject(error, rejectWithValue, { workspaceId });
    }
  },
);

export const transferWorkspaceOwnership = createAsyncThunk(
  "workspaces/transferOwnership",
  async (
    { workspaceId, targetMembershipId, targetVersion },
    { getState, rejectWithValue },
  ) => {
    const { actorId, language, token } = requestContext(getState);
    try {
      const response = await workspaceApi.transferOwnership(
        language,
        token,
        workspaceId,
        { targetMembershipId, targetVersion },
      );
      return {
        actorId,
        workspaceId,
        membership: requiredObject(response, "membership"),
      };
    } catch (error) {
      return reject(error, rejectWithValue, { workspaceId });
    }
  },
);

export const acceptWorkspaceInvitation = createAsyncThunk(
  "workspaces/acceptInvitation",
  async ({ token: invitationToken }, { getState, rejectWithValue }) => {
    const { language, token } = requestContext(getState);
    try {
      const response = await workspaceApi.acceptInvitation(language, token, {
        token: invitationToken,
      });
      return { membership: requiredObject(response, "membership") };
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

function replaceWorkspace(items, workspace) {
  const index = items.findIndex((item) => item.id === workspace.id);
  if (index === -1) items.unshift(workspace);
  else items[index] = workspace;
}

function createTeamState() {
  return {
    members: [],
    invitations: [],
    status: "idle",
    mutationStatus: "idle",
    pendingOperation: null,
    error: null,
    requestId: null,
  };
}

function teamState(state, workspaceId) {
  state.teamByWorkspace[workspaceId] ??= createTeamState();
  return state.teamByWorkspace[workspaceId];
}

function createInitialState() {
  return {
    items: [],
    status: "idle",
    requestId: null,
    mutationStatus: "idle",
    includeDeleted: false,
    error: null,
    teamByWorkspace: {},
  };
}

const initialState = createInitialState();

const workspacesSlice = createSlice({
  name: "workspaces",
  initialState,
  reducers: {
    setIncludeDeleted(state, action) {
      state.includeDeleted = action.payload;
    },
    clearWorkspaceError(state) {
      state.error = null;
    },
    clearWorkspaceTeamError(state, action) {
      const team = state.teamByWorkspace[action.payload];
      if (team) team.error = null;
    },
    resetWorkspaceTeam(state, action) {
      delete state.teamByWorkspace[action.payload];
    },
    resetWorkspaces: createInitialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWorkspaces.pending, (state, action) => {
        state.status = "loading";
        state.error = null;
        state.requestId = action.meta.requestId;
      })
      .addCase(fetchWorkspaces.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.status = "succeeded";
        state.items = action.payload.items;
        state.includeDeleted = action.payload.includeDeleted;
        state.requestId = null;
      })
      .addCase(fetchWorkspaces.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.requestId = null;
        if (action.meta.aborted) return;
        state.status = "failed";
        state.error = action.payload;
      })
      .addCase(createWorkspace.pending, mutationPending)
      .addCase(updateWorkspace.pending, mutationPending)
      .addCase(deleteWorkspace.pending, mutationPending)
      .addCase(restoreWorkspace.pending, mutationPending)
      .addCase(createWorkspace.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        replaceWorkspace(state.items, action.payload);
      })
      .addCase(updateWorkspace.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        replaceWorkspace(state.items, action.payload);
      })
      .addCase(deleteWorkspace.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        delete state.teamByWorkspace[action.payload.id];
        if (state.includeDeleted) {
          const workspace = state.items.find(
            (item) => item.id === action.payload.id,
          );
          if (workspace) workspace.deletedAt = action.payload.deletedAt;
        } else {
          state.items = state.items.filter(
            (item) => item.id !== action.payload.id,
          );
        }
      })
      .addCase(restoreWorkspace.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        replaceWorkspace(state.items, action.payload);
      })
      .addCase(fetchWorkspaceTeam.pending, (state, action) => {
        const team = teamState(state, workspaceIdFrom(action.meta.arg));
        if (team.mutationStatus === "loading") return;
        team.status = "loading";
        team.error = null;
        team.requestId = action.meta.requestId;
      })
      .addCase(fetchWorkspaceTeam.fulfilled, (state, action) => {
        const team = teamState(state, action.payload.workspaceId);
        if (team.requestId !== action.meta.requestId) return;
        team.members = action.payload.members;
        team.invitations = action.payload.invitations;
        team.status = "succeeded";
        team.error = null;
        team.requestId = null;
      })
      .addCase(fetchWorkspaceTeam.rejected, (state, action) => {
        const workspaceId = workspaceIdFrom(action.meta.arg);
        const team = teamState(state, workspaceId);
        if (team.requestId !== action.meta.requestId) return;
        team.requestId = null;
        if (action.meta.aborted) {
          team.status = team.members.length || team.invitations.length
            ? "succeeded"
            : "idle";
          return;
        }
        if (isTeamAuthorityFailure(action.payload)) {
          team.members = [];
          team.invitations = [];
        }
        team.status = "failed";
        team.error = action.payload;
      })
      .addCase(inviteWorkspaceMember.fulfilled, (state, action) => {
        const team = teamState(state, action.payload.workspaceId);
        const invitation = { ...action.payload.invitation };
        delete invitation.token;
        const email = invitation.email?.toLocaleLowerCase("en-US");
        for (const current of team.invitations) {
          if (
            current.id !== invitation.id &&
            current.email?.toLocaleLowerCase("en-US") === email &&
            (current.effectiveStatus ?? current.status) === "PENDING"
          ) {
            current.status = "REVOKED";
            current.effectiveStatus = "REVOKED";
          }
        }
        team.invitations = [
          invitation,
          ...team.invitations.filter((item) => item.id !== invitation.id),
        ];
      })
      .addCase(revokeWorkspaceInvitation.fulfilled, (state, action) => {
        const team = teamState(state, action.payload.workspaceId);
        const invitation = team.invitations.find(
          (item) => item.id === action.payload.invitationId,
        );
        if (invitation) {
          invitation.status = "REVOKED";
          invitation.effectiveStatus = "REVOKED";
        }
      })
      .addCase(updateWorkspaceMemberRole.fulfilled, (state, action) => {
        mergeMember(
          teamState(state, action.payload.workspaceId),
          action.payload.membership,
        );
      })
      .addCase(removeWorkspaceMember.fulfilled, (state, action) => {
        const team = teamState(state, action.payload.workspaceId);
        const removedMember = team.members.find(
          (member) => member.id === action.payload.membershipId,
        );
        team.members = team.members.filter(
          (member) => member.id !== action.payload.membershipId,
        );
        const workspace = state.items.find(
          (item) => item.id === action.payload.workspaceId,
        );
        const removedSelf =
          removedMember?.user?.id === action.payload.actorId ||
          workspace?.currentMembership?.id === action.payload.membershipId;
        if (removedSelf) {
          if (workspace?.membershipRole === "ROOT") {
            workspace.currentMembership = null;
            if (Number.isInteger(workspace.memberCount))
              workspace.memberCount = Math.max(0, workspace.memberCount - 1);
            return;
          }
          state.items = state.items.filter(
            (item) => item.id !== action.payload.workspaceId,
          );
          delete state.teamByWorkspace[action.payload.workspaceId];
          return;
        }
        if (workspace && Number.isInteger(workspace.memberCount))
          workspace.memberCount = Math.max(0, workspace.memberCount - 1);
      })
      .addCase(transferWorkspaceOwnership.fulfilled, (state, action) => {
        const { actorId, membership, workspaceId } = action.payload;
        const team = teamState(state, workspaceId);
        for (const member of team.members) {
          if (member.user?.id === actorId && member.id !== membership.id) {
            member.role = "ADMIN";
            if (Number.isInteger(member.version)) member.version += 1;
          }
        }
        mergeMember(team, membership);
        const workspace = state.items.find((item) => item.id === workspaceId);
        if (workspace) {
          if (workspace.membershipRole !== "ROOT")
            workspace.membershipRole = "ADMIN";
          if (workspace.currentMembership?.role === "OWNER") {
            workspace.currentMembership.role = "ADMIN";
            if (Number.isInteger(workspace.currentMembership.version))
              workspace.currentMembership.version += 1;
          }
        }
      })
      .addCase(acceptWorkspaceInvitation.fulfilled, (state, action) => {
        const membership = action.payload.membership;
        const workspace = state.items.find(
          (item) => item.id === membership.workspaceId,
        );
        if (workspace) {
          if (workspace.membershipRole !== "ROOT")
            workspace.membershipRole = membership.role;
          workspace.currentMembership = {
            id: membership.id,
            role: membership.role,
            version: membership.version,
          };
          if (Number.isInteger(workspace.memberCount)) workspace.memberCount += 1;
        }
      })
      .addMatcher(
        (action) => workspaceMutationRejectedTypes.has(action.type),
        (state, action) => {
          state.mutationStatus = "failed";
          state.error = action.payload;
        },
      )
      .addMatcher(
        (action) => teamMutationPendingTypes.has(action.type),
        (state, action) => {
          const team = teamState(state, action.meta.arg.workspaceId);
          team.requestId = null;
          if (team.status === "loading")
            team.status = team.members.length || team.invitations.length
              ? "succeeded"
              : "idle";
          team.mutationStatus = "loading";
          team.pendingOperation = describeOperation(action);
          team.error = null;
        },
      )
      .addMatcher(
        (action) => teamMutationFulfilledTypes.has(action.type),
        (state, action) => {
          const team = teamState(state, action.payload.workspaceId);
          team.mutationStatus = "succeeded";
          team.pendingOperation = null;
          team.error = null;
        },
      )
      .addMatcher(
        (action) => teamMutationRejectedTypes.has(action.type),
        (state, action) => {
          const workspaceId = action.payload?.workspaceId ?? action.meta.arg.workspaceId;
          const team = teamState(state, workspaceId);
          team.mutationStatus = "failed";
          team.pendingOperation = null;
          team.error = action.payload;
        },
      );
  },
});

const workspaceMutationRejectedTypes = new Set([
  createWorkspace.rejected.type,
  updateWorkspace.rejected.type,
  deleteWorkspace.rejected.type,
  restoreWorkspace.rejected.type,
]);

const teamMutations = [
  inviteWorkspaceMember,
  revokeWorkspaceInvitation,
  updateWorkspaceMemberRole,
  removeWorkspaceMember,
  transferWorkspaceOwnership,
];
const teamMutationPendingTypes = new Set(
  teamMutations.map((action) => action.pending.type),
);
const teamMutationFulfilledTypes = new Set(
  teamMutations.map((action) => action.fulfilled.type),
);
const teamMutationRejectedTypes = new Set(
  teamMutations.map((action) => action.rejected.type),
);

function mutationPending(state) {
  state.mutationStatus = "loading";
  state.error = null;
}

function workspaceIdFrom(input) {
  return typeof input === "string" ? input : input?.workspaceId;
}

function isTeamAuthorityFailure(error) {
  return (
    [401, 403, 404].includes(error?.status) ||
    ["AUTH_SESSION_EXPIRED", "WORKSPACE_ROLE_REQUIRED", "WORKSPACE_NOT_FOUND"].includes(
      error?.code,
    )
  );
}

function mergeMember(team, membership) {
  const index = team.members.findIndex((member) => member.id === membership.id);
  if (index < 0) team.members.push(membership);
  else team.members[index] = { ...team.members[index], ...membership };
}

function describeOperation(action) {
  const { invitationId, membershipId, targetMembershipId } = action.meta.arg;
  if (action.type === inviteWorkspaceMember.pending.type)
    return { type: "invite", id: null };
  if (action.type === revokeWorkspaceInvitation.pending.type)
    return { type: "revoke", id: invitationId };
  if (action.type === updateWorkspaceMemberRole.pending.type)
    return { type: "update", id: membershipId };
  if (action.type === removeWorkspaceMember.pending.type)
    return { type: "remove", id: membershipId };
  return { type: "transfer", id: targetMembershipId };
}

const emptyWorkspaceTeam = Object.freeze({
  members: Object.freeze([]),
  invitations: Object.freeze([]),
  status: "idle",
  mutationStatus: "idle",
  pendingOperation: null,
  error: null,
  requestId: null,
});

export function selectWorkspaceTeam(state, workspaceId) {
  return state.workspaces.teamByWorkspace[workspaceId] ?? emptyWorkspaceTeam;
}

export const {
  clearWorkspaceError,
  clearWorkspaceTeamError,
  resetWorkspaceTeam,
  resetWorkspaces,
  setIncludeDeleted,
} = workspacesSlice.actions;
export default workspacesSlice.reducer;
