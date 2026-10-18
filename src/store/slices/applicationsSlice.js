import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { applicationsApi } from "@/services/api";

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
      const [application, domains] = await Promise.all([
        applicationsApi.get(language, token, applicationId, signal),
        applicationsApi.domains(language, token, applicationId, signal),
      ]);
      return {
        application: application.data.application,
        membershipRole: application.data.membershipRole ?? null,
        domains: domains.data.domains,
      };
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

export const fetchApplicationBySlug = createAsyncThunk(
  "applications/fetchOneBySlug",
  async (slug, { getState, rejectWithValue }) => {
    try {
      const { language, token } = context(getState);
      const application = await applicationsApi.getBySlug(
        language,
        token,
        slug,
      );
      const domains = await applicationsApi.domains(
        language,
        token,
        application.data.application.id,
      );
      return {
        application: application.data.application,
        membershipRole: application.data.membershipRole ?? null,
        domains: domains.data.domains,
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

export const deleteApplication = createAsyncThunk(
  "applications/delete",
  async (applicationId, { getState, rejectWithValue }) => {
    try {
      const { language, token } = context(getState);
      await applicationsApi.remove(language, token, applicationId);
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
};

const applicationsSlice = createSlice({
  name: "applications",
  initialState,
  reducers: { resetApplications: () => initialState },
  extraReducers: (builder) => {
    builder
      .addCase(fetchApplications.pending, (state, action) => {
        loading(state);
        if (state.workspaceId !== action.meta.arg) {
          state.workspaceId = action.meta.arg;
          state.workspace = null;
          state.canonicalApplicationId = null;
          state.legacyApplicationCount = 0;
          state.items = [];
        }
      })
      .addCase(fetchApplications.fulfilled, (state, action) => {
        if (state.workspaceId !== action.payload.workspaceId) return;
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
        state.mutationStatus = "succeeded";
        state.current = action.payload;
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
            state.workspaceId !== action.meta.arg
          )
            return;
          if (
            (action.type === fetchApplication.rejected.type ||
              action.type === fetchApplicationBySlug.rejected.type) &&
            state.currentApplicationRef !== action.meta.arg
          )
            return;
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
  if (state.currentApplicationRef !== action.meta.arg) return;
  state.status = "succeeded";
  state.current = action.payload.application;
  state.currentApplicationId = action.payload.application.id;
  state.currentMembershipRole = action.payload.membershipRole;
  state.domains = action.payload.domains;
}

function mutating(state) {
  state.mutationStatus = "loading";
  state.error = null;
}

export const { resetApplications } = applicationsSlice.actions;
export default applicationsSlice.reducer;
