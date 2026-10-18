import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { publishingApi } from "@/services/api";

function authContext(getState) {
  const state = getState();
  return { language: state.ui.language, token: state.auth.tokens?.accessToken };
}

function failure(error, rejectWithValue) {
  return rejectWithValue({
    code: error.code,
    status: error.status,
    message: error.message,
  });
}

export const loadPreview = createAsyncThunk(
  "runtime/loadPreview",
  async (
    { previewToken, panelSlug, pageSlug, language: requestedLanguage },
    { getState, rejectWithValue },
  ) => {
    try {
      const { language: currentLanguage } = authContext(getState);
      const language = requestedLanguage ?? currentLanguage;
      const bootstrap = await publishingApi.previewBootstrap(
        language,
        previewToken,
      );
      const route = resolveRoute(bootstrap.data.panels, panelSlug, pageSlug);
      const page = route
        ? await publishingApi.previewPage(
            language,
            previewToken,
            route.panel.slug,
            route.page.slug,
          )
        : null;
      return {
        mode: "preview",
        previewToken,
        bootstrap: bootstrap.data,
        route,
        page: page?.data ?? null,
      };
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

export const loadPublishedRuntime = createAsyncThunk(
  "runtime/loadPublished",
  async (
    { applicationId, panelSlug, pageSlug, language: requestedLanguage },
    { getState, rejectWithValue },
  ) => {
    try {
      const { language: currentLanguage, token } = authContext(getState);
      const language = requestedLanguage ?? currentLanguage;
      const bootstrap = await publishingApi.runtimeBootstrap(
        language,
        token,
        applicationId,
      );
      const route = resolveRoute(bootstrap.data.panels, panelSlug, pageSlug);
      const page = route
        ? await publishingApi.runtimePage(
            language,
            token,
            applicationId,
            route.panel.slug,
            route.page.slug,
          )
        : null;
      return {
        mode: "published",
        applicationId,
        bootstrap: bootstrap.data,
        route,
        page: page?.data ?? null,
      };
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

export function createRuntimeRequestKey({
  mode,
  applicationId,
  previewToken,
  panelSlug,
  pageSlug,
  language,
}) {
  const scope =
    mode === "preview"
      ? previewToken
      : mode === "published"
        ? applicationId
        : "hosted";
  return [mode, scope, panelSlug, pageSlug, language]
    .map((value) => encodeURIComponent(String(value ?? "")))
    .join(":");
}

export const loadHostedRuntime = createAsyncThunk(
  "runtime/loadHosted",
  async (
    { panelSlug, pageSlug, language: requestedLanguage },
    { getState, rejectWithValue },
  ) => {
    try {
      const { language: currentLanguage, token } = authContext(getState);
      const language = requestedLanguage ?? currentLanguage;
      const bootstrap = await publishingApi.hostedBootstrap(language, token);
      const route = resolveRoute(bootstrap.data.panels, panelSlug, pageSlug);
      const page = route
        ? await publishingApi.hostedPage(
            language,
            token,
            route.panel.slug,
            route.page.slug,
          )
        : null;
      return {
        mode: "hosted",
        applicationId: bootstrap.data.application.id,
        bootstrap: bootstrap.data,
        route,
        page: page?.data ?? null,
      };
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

const initialState = {
  mode: null,
  previewToken: null,
  applicationId: null,
  bootstrap: null,
  route: null,
  page: null,
  status: "idle",
  error: null,
  requestKey: null,
  activeRequestId: null,
};

const runtimeSlice = createSlice({
  name: "runtime",
  initialState,
  reducers: { resetRuntime: () => initialState },
  extraReducers: (builder) => {
    builder
      .addMatcher(
        (action) =>
          action.type.startsWith("runtime/load") &&
          action.type.endsWith("/pending"),
        (state, action) => {
          const target = runtimeRequestTarget(action);
          Object.assign(state, target, {
            bootstrap: null,
            route: null,
            page: null,
            status: "loading",
            error: null,
            requestKey: createRuntimeRequestKey({
              ...target,
              ...action.meta.arg,
            }),
            activeRequestId: action.meta.requestId,
          });
        },
      )
      .addMatcher(
        (action) =>
          action.type.startsWith("runtime/load") &&
          action.type.endsWith("/fulfilled"),
        (state, action) => {
          if (!isCurrentRuntimeRequest(state, action)) return;
          Object.assign(state, action.payload, {
            status: "succeeded",
            error: null,
            activeRequestId: null,
          });
        },
      )
      .addMatcher(
        (action) =>
          action.type.startsWith("runtime/load") &&
          action.type.endsWith("/rejected"),
        (state, action) => {
          if (!isCurrentRuntimeRequest(state, action)) return;
          state.activeRequestId = null;
          if (action.meta.aborted) {
            state.status = "idle";
            state.error = null;
            return;
          }
          state.status = "failed";
          state.error =
            action.payload ?? { message: action.error?.message ?? "Request failed." };
        },
      );
  },
});

function runtimeRequestTarget(action) {
  if (action.type.startsWith(loadPreview.typePrefix))
    return {
      mode: "preview",
      previewToken: action.meta.arg.previewToken,
      applicationId: null,
    };
  if (action.type.startsWith(loadPublishedRuntime.typePrefix))
    return {
      mode: "published",
      previewToken: null,
      applicationId: action.meta.arg.applicationId,
    };
  return { mode: "hosted", previewToken: null, applicationId: null };
}

function isCurrentRuntimeRequest(state, action) {
  const target = runtimeRequestTarget(action);
  return (
    state.activeRequestId === action.meta.requestId &&
    state.requestKey ===
      createRuntimeRequestKey({ ...target, ...action.meta.arg })
  );
}

function resolveRoute(panels = [], panelSlug, pageSlug) {
  const panel =
    panels.find((item) => item.slug === panelSlug) ??
    panels.find((item) => item.isDefault) ??
    panels[0];
  if (!panel) return null;
  const page =
    panel.pages?.find((item) => item.slug === pageSlug) ??
    panel.pages?.find((item) => item.isHome) ??
    panel.pages?.[0];
  return page ? { panel, page } : null;
}

export const { resetRuntime } = runtimeSlice.actions;
export default runtimeSlice.reducer;
