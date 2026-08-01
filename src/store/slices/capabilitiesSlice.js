import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { capabilitiesApi } from "@/services/api";

const context = (getState) => ({
  language: getState().ui.language,
  token: getState().auth.tokens?.accessToken,
});

const failure = (error, rejectWithValue) =>
  rejectWithValue({
    code: error.code,
    status: error.status,
    message: error.message,
    errors: error.payload?.errors ?? [],
  });

async function snapshot(getState, applicationId, signal) {
  const { language, token } = context(getState);
  const [catalog, installations] = await Promise.all([
    capabilitiesApi.catalog(language, token, signal),
    capabilitiesApi.list(language, token, applicationId, signal),
  ]);
  return {
    applicationId,
    catalog: catalog.data.items ?? [],
    policy: catalog.data.policy ?? null,
    installations: installations.data.capabilities ?? [],
  };
}

export const bootstrapCapabilities = createAsyncThunk(
  "capabilities/bootstrap",
  async (applicationId, { getState, rejectWithValue, signal }) => {
    try {
      return await snapshot(getState, applicationId, signal);
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

export const installCapability = createAsyncThunk(
  "capabilities/install",
  async ({ applicationId, input }, { getState, rejectWithValue }) => {
    try {
      const { language, token } = context(getState);
      await capabilitiesApi.install(language, token, applicationId, input);
      return await snapshot(getState, applicationId);
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

export const changeCapabilityStatus = createAsyncThunk(
  "capabilities/changeStatus",
  async (
    { applicationId, capability, action },
    { getState, rejectWithValue },
  ) => {
    try {
      const { language, token } = context(getState);
      if (action === "activate") {
        await capabilitiesApi.activate(
          language,
          token,
          applicationId,
          capability.id,
          { version: capability.version },
        );
      } else if (action === "suspend") {
        await capabilitiesApi.suspend(
          language,
          token,
          applicationId,
          capability.id,
          { version: capability.version },
        );
      } else if (action === "uninstall") {
        const preview = await capabilitiesApi.uninstallPreview(
          language,
          token,
          applicationId,
          capability.id,
          { version: capability.version },
        );
        await capabilitiesApi.uninstall(
          language,
          token,
          applicationId,
          capability.id,
          {
            version: capability.version,
            impactToken: preview.data.impactToken,
            confirmation: "UNINSTALL",
          },
        );
      }
      return await snapshot(getState, applicationId);
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

const initialState = {
  applicationId: null,
  catalog: [],
  policy: null,
  installations: [],
  status: "idle",
  mutationStatus: "idle",
  error: null,
};

const slice = createSlice({
  name: "capabilities",
  initialState,
  reducers: { resetCapabilities: () => initialState },
  extraReducers: (builder) =>
    builder
      .addCase(bootstrapCapabilities.pending, (state, action) => {
        state.status = "loading";
        state.error = null;
        state.applicationId = action.meta.arg;
      })
      .addCase(bootstrapCapabilities.fulfilled, applySnapshot)
      .addCase(bootstrapCapabilities.rejected, (state, action) => {
        if (action.meta.aborted) return;
        state.status = "failed";
        state.error = action.payload;
      })
      .addMatcher(
        (action) =>
          [
            installCapability.pending.type,
            changeCapabilityStatus.pending.type,
          ].includes(action.type),
        (state) => {
          state.mutationStatus = "loading";
          state.error = null;
        },
      )
      .addMatcher(
        (action) =>
          [
            installCapability.fulfilled.type,
            changeCapabilityStatus.fulfilled.type,
          ].includes(action.type),
        (state, action) => {
          applySnapshot(state, action);
          state.mutationStatus = "succeeded";
        },
      )
      .addMatcher(
        (action) =>
          [
            installCapability.rejected.type,
            changeCapabilityStatus.rejected.type,
          ].includes(action.type),
        (state, action) => {
          state.mutationStatus = "failed";
          state.error = action.payload;
        },
      ),
});

function applySnapshot(state, action) {
  if (
    state.applicationId &&
    state.applicationId !== action.payload.applicationId
  )
    return;
  state.applicationId = action.payload.applicationId;
  state.catalog = action.payload.catalog;
  state.policy = action.payload.policy;
  state.installations = action.payload.installations;
  state.status = "succeeded";
  state.error = null;
}

export const { resetCapabilities } = slice.actions;
export default slice.reducer;
