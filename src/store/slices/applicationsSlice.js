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
      return { workspaceId, applications: response.data.applications };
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
  items: [],
  current: null,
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
      .addCase(fetchApplications.pending, loading)
      .addCase(fetchApplications.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.workspaceId = action.payload.workspaceId;
        state.items = action.payload.applications;
      })
      .addCase(fetchApplication.pending, loading)
      .addCase(fetchApplication.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.current = action.payload.application;
        state.domains = action.payload.domains;
      })
      .addCase(createApplication.pending, mutating)
      .addCase(createApplication.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        state.items.unshift(action.payload);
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
        state.items = state.items.filter((item) => item.id !== action.payload);
      })
      .addMatcher(
        (action) => action.type.startsWith("applications/") && action.type.endsWith("/rejected"),
        (state, action) => {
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

function mutating(state) {
  state.mutationStatus = "loading";
  state.error = null;
}

export const { resetApplications } = applicationsSlice.actions;
export default applicationsSlice.reducer;
