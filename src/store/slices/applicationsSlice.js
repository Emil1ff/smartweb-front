import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { applicationsApi } from "@/services/api";
import {
  APPLICATION_ACTIONS,
  hasApplicationAction,
  isCurrentScopedRequest,
} from "@/features/applicationLifecycle/applicationLifecyclePolicy";
import { applyUpdatedApplication } from "./applicationsStatePolicy";

function context(getState) {
  const state = getState();
  return { language: state.ui.language, token: state.auth.tokens?.accessToken };
}

function rejected(error, rejectWithValue) {
  return rejectWithValue({ code: error.code, status: error.status, message: error.message });
}

export const fetchApplications = createAsyncThunk(
  "applications/fetchAll",
  async (workspaceId, { getState, rejectWithValue, signal }) => {
    try {
      const { language, token } = context(getState);
      const response = await applicationsApi.list(language, token, workspaceId, signal);
      return {
        workspaceId,
        workspace: response.data.workspace ?? null,
        canonicalApplicationId: response.data.canonicalApplicationId ?? null,
        legacyApplicationCount: response.data.legacyApplicationCount ?? 0,
        applications: response.data.applications,
      };
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

export const createApplication = createAsyncThunk(
  "applications/create",
  async ({ workspaceId, input }, { getState, rejectWithValue }) => {
    try {
      const { language, token } = context(getState);
      const response = await applicationsApi.create(language, token, workspaceId, input);
      return response.data.application;
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

export const fetchApplication = createAsyncThunk(
  "applications/fetchOne",
  async (applicationId, { getState, rejectWithValue, signal }) => {
    try {
      const { language, token } = context(getState);
      const application = await applicationsApi.get(
        language,
        token,
        applicationId,
        signal,
      );
      return {
        application: application.data.application,
        membershipRole: application.data.membershipRole ?? null,
      };
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

export const fetchApplicationBySlug = createAsyncThunk(
  "applications/fetchOneBySlug",
  async (slug, { getState, rejectWithValue, signal }) => {
    try {
      const { language, token } = context(getState);
      const application = await applicationsApi.getBySlug(
        language,
        token,
        slug,
        signal,
      );
      return {
        application: application.data.application,
        membershipRole: application.data.membershipRole ?? null,
      };
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

export const refreshCurrentApplication = createAsyncThunk(
  "applications/refreshCurrent",
  async (applicationId, { getState, rejectWithValue, signal }) => {
    try {
      const { language, token } = context(getState);
      const response = await applicationsApi.get(
        language,
        token,
        applicationId,
        signal,
      );
      return {
        application: response.data.application,
        membershipRole: response.data.membershipRole ?? null,
      };
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

export const fetchApplicationDomains = createAsyncThunk(
  "applications/fetchDomains",
  async (applicationId, { getState, rejectWithValue, signal }) => {
    try {
      const state = getState();
      const application =
        state.applications.current?.id === applicationId
          ? state.applications.current
          : null;
      if (
        !hasApplicationAction(
          application,
          APPLICATION_ACTIONS.MANAGE_DOMAINS,
        )
      )
        return { applicationId, domains: [], skipped: true };
      const { language, token } = context(getState);
      const response = await applicationsApi.domains(
        language,
        token,
        applicationId,
        signal,
      );
      return {
        applicationId,
        domains: response.data.domains ?? [],
        skipped: false,
      };
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

export const updateApplication = createAsyncThunk(
  "applications/update",
  async ({ applicationId, input }, { getState, rejectWithValue }) => {
    try {
      const { language, token } = context(getState);
      const response = await applicationsApi.update(language, token, applicationId, input);
      return response.data.application;
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

export const changeApplicationLifecycle = createAsyncThunk(
  "applications/changeLifecycle",
  async ({ applicationId, status, version }, { getState, rejectWithValue }) => {
    try {
      const { language, token } = context(getState);
      const response = await applicationsApi.changeLifecycle(
        language,
        token,
        applicationId,
        { status, version },
      );
      return response.data.application;
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

export const deleteApplication = createAsyncThunk(
  "applications/delete",
  async ({ applicationId, version }, { getState, rejectWithValue }) => {
    try {
      const { language, token } = context(getState);
      await applicationsApi.remove(language, token, applicationId, { version });
      return applicationId;
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

const initialState = {
  workspaceId: null,
  workspace: null,
  canonicalApplicationId: null,
  legacyApplicationCount: 0,
  items: [],
  currentApplicationRef: null,
  currentApplicationId: null,
  current: null,
  currentMembershipRole: null,
  domains: [],
  status: "idle",
  mutationStatus: "idle",
  error: null,
  listRequestId: null,
  currentRequestId: null,
  domainsRequestId: null,
  currentRefreshRequestId: null,
};

const applicationsSlice = createSlice({
  name: "applications",
  initialState,
  reducers: { resetApplications: () => initialState },
  extraReducers: (builder) => {
    builder
      .addCase(fetchApplications.pending, (state, action) => {
        loading(state);
        state.listRequestId = action.meta.requestId;
        state.items = state.items.map((application) => ({
          ...application,
          allowedActions: [],
        }));
        if (state.workspaceId !== action.meta.arg) {
          state.workspaceId = action.meta.arg;
          state.workspace = null;
          state.canonicalApplicationId = null;
          state.legacyApplicationCount = 0;
          state.items = [];
        }
      })
      .addCase(fetchApplications.fulfilled, (state, action) => {
        if (
          !isCurrentScopedRequest(
            state.listRequestId,
            action.meta.requestId,
            state.workspaceId,
            action.payload.workspaceId,
          )
        )
          return;
        state.listRequestId = null;
        state.status = "succeeded";
        state.workspaceId = action.payload.workspaceId;
        state.workspace = action.payload.workspace;
        state.canonicalApplicationId = action.payload.canonicalApplicationId;
        state.legacyApplicationCount = action.payload.legacyApplicationCount;
        state.items = action.payload.applications;
      })
      .addCase(fetchApplication.pending, applicationPending)
      .addCase(fetchApplication.fulfilled, applicationFulfilled)
      .addCase(fetchApplicationBySlug.pending, applicationPending)
      .addCase(fetchApplicationBySlug.fulfilled, applicationFulfilled)
      .addCase(refreshCurrentApplication.pending, (state, action) => {
        if (state.currentApplicationId !== action.meta.arg) return;
        state.currentRefreshRequestId = action.meta.requestId;
        if (state.current)
          state.current = { ...state.current, allowedActions: [] };
        state.domains = [];
      })
      .addCase(refreshCurrentApplication.fulfilled, (state, action) => {
        if (
          state.currentApplicationId !== action.payload.application.id ||
          state.currentRefreshRequestId !== action.meta.requestId
        )
          return;
        state.currentRefreshRequestId = null;
        state.current = action.payload.application;
        state.currentMembershipRole = action.payload.membershipRole;
        if (
          !hasApplicationAction(
            action.payload.application,
            APPLICATION_ACTIONS.MANAGE_DOMAINS,
          )
        )
          state.domains = [];
      })
      .addCase(fetchApplicationDomains.pending, (state, action) => {
        if (state.currentApplicationId !== action.meta.arg) return;
        state.domainsRequestId = action.meta.requestId;
        state.domains = [];
      })
      .addCase(fetchApplicationDomains.fulfilled, (state, action) => {
        if (
          state.currentApplicationId !== action.payload.applicationId ||
          state.domainsRequestId !== action.meta.requestId
        )
          return;
        state.domainsRequestId = null;
        state.domains = action.payload.domains;
      })
      .addCase(createApplication.pending, mutating)
      .addCase(createApplication.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        if (state.workspaceId !== action.meta.arg.workspaceId) return;
        state.items.unshift(action.payload);
        if (action.payload.isCanonical) {
          state.canonicalApplicationId = action.payload.id;
        } else if (action.payload.isCanonical === false) {
          state.legacyApplicationCount += 1;
        }
      })
      .addCase(updateApplication.pending, mutating)
      .addCase(updateApplication.fulfilled, (state, action) => {
        applyUpdatedApplication(state, action.payload);
      })
      .addCase(changeApplicationLifecycle.pending, mutating)
      .addCase(changeApplicationLifecycle.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        if (state.current?.id === action.payload.id) state.current = action.payload;
        const index = state.items.findIndex((item) => item.id === action.payload.id);
        if (index >= 0) state.items[index] = action.payload;
      })
      .addCase(deleteApplication.pending, mutating)
      .addCase(deleteApplication.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        const removed = state.items.find((item) => item.id === action.payload);
        state.items = state.items.filter((item) => item.id !== action.payload);
        if (state.canonicalApplicationId === action.payload) {
          state.canonicalApplicationId = null;
        }
        if (removed?.isCanonical === false) {
          state.legacyApplicationCount = Math.max(
            0,
            state.legacyApplicationCount - 1,
          );
        }
      })
      .addMatcher(
        (action) => action.type.startsWith("applications/") && action.type.endsWith("/rejected"),
        (state, action) => {
          if (action.meta?.aborted) return;
          if (
            action.type === fetchApplications.rejected.type &&
            (state.workspaceId !== action.meta.arg ||
              state.listRequestId !== action.meta.requestId)
          )
            return;
          if (
            (action.type === fetchApplication.rejected.type ||
              action.type === fetchApplicationBySlug.rejected.type) &&
            (state.currentApplicationRef !== action.meta.arg ||
              state.currentRequestId !== action.meta.requestId)
          )
            return;
          if (
            action.type === fetchApplicationDomains.rejected.type &&
            (state.currentApplicationId !== action.meta.arg ||
              state.domainsRequestId !== action.meta.requestId)
          )
            return;
          if (
            action.type === refreshCurrentApplication.rejected.type &&
            (state.currentApplicationId !== action.meta.arg ||
              state.currentRefreshRequestId !== action.meta.requestId)
          )
            return;
          if (action.type === fetchApplications.rejected.type)
            state.listRequestId = null;
          if (
            action.type === fetchApplication.rejected.type ||
            action.type === fetchApplicationBySlug.rejected.type
          )
            state.currentRequestId = null;
          if (action.type === fetchApplicationDomains.rejected.type)
            state.domainsRequestId = null;
          if (action.type === refreshCurrentApplication.rejected.type)
            state.currentRefreshRequestId = null;
          state.status = state.status === "loading" ? "failed" : state.status;
          state.mutationStatus = state.mutationStatus === "loading" ? "failed" : state.mutationStatus;
          state.error = action.payload;
        },
      );
  },
});

function loading(state) {
  state.status = "loading";
  state.error = null;
}

function applicationPending(state, action) {
  loading(state);
  state.currentApplicationRef = action.meta.arg;
  state.currentRequestId = action.meta.requestId;
  // Never keep authorisation from an older/failed application-detail read.
  // The controls stay fail-closed until this exact request succeeds.
  state.currentMembershipRole = null;
  if (
    state.current?.id !== action.meta.arg &&
    state.current?.slug !== action.meta.arg
  ) {
    state.current = null;
    state.currentApplicationId = null;
    state.domains = [];
  }
}

function applicationFulfilled(state, action) {
  if (
    !isCurrentScopedRequest(
      state.currentRequestId,
      action.meta.requestId,
      state.currentApplicationRef,
      action.meta.arg,
    )
  )
    return;
  state.status = "succeeded";
  state.currentRequestId = null;
  const applicationChanged =
    state.currentApplicationId !== action.payload.application.id;
  state.current = action.payload.application;
  state.currentApplicationId = action.payload.application.id;
  state.currentMembershipRole = action.payload.membershipRole;
  if (
    applicationChanged ||
    !hasApplicationAction(
      action.payload.application,
      APPLICATION_ACTIONS.MANAGE_DOMAINS,
    )
  ) {
    state.domains = [];
    state.domainsRequestId = null;
  }
}

function mutating(state) {
  state.mutationStatus = "loading";
  state.error = null;
}

export const { resetApplications } = applicationsSlice.actions;
export default applicationsSlice.reducer;
