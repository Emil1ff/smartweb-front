import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { publishingApi } from "@/services/api";

function authContext(getState) {
  const state = getState();
  return { language: state.ui.language, token: state.auth.tokens?.accessToken };
}

function failure(error, rejectWithValue) {
  return rejectWithValue({ code: error.code, status: error.status, message: error.message });
}

export const loadPreview = createAsyncThunk(
  "runtime/loadPreview",
  async ({ previewToken, panelSlug, pageSlug }, { getState, rejectWithValue }) => {
    try {
      const { language } = authContext(getState);
      const bootstrap = await publishingApi.previewBootstrap(language, previewToken);
      const route = resolveRoute(bootstrap.data.panels, panelSlug, pageSlug);
      const page = route
        ? await publishingApi.previewPage(language, previewToken, route.panel.slug, route.page.slug)
        : null;
      return { mode: "preview", previewToken, bootstrap: bootstrap.data, route, page: page?.data ?? null };
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

export const loadPublishedRuntime = createAsyncThunk(
  "runtime/loadPublished",
  async ({ applicationId, panelSlug, pageSlug }, { getState, rejectWithValue }) => {
    try {
      const { language, token } = authContext(getState);
      const bootstrap = await publishingApi.runtimeBootstrap(language, token, applicationId);
      const route = resolveRoute(bootstrap.data.panels, panelSlug, pageSlug);
      const page = route
        ? await publishingApi.runtimePage(language, token, applicationId, route.panel.slug, route.page.slug)
        : null;
      return { mode: "published", applicationId, bootstrap: bootstrap.data, route, page: page?.data ?? null };
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

export const loadHostedRuntime = createAsyncThunk(
  "runtime/loadHosted",
  async ({ panelSlug, pageSlug }, { getState, rejectWithValue }) => {
    try {
      const { language, token } = authContext(getState);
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
};

const runtimeSlice = createSlice({
  name: "runtime",
  initialState,
  reducers: { resetRuntime: () => initialState },
  extraReducers: (builder) => {
    builder
      .addMatcher(
        (action) => action.type.startsWith("runtime/load") && action.type.endsWith("/pending"),
        (state) => { state.status = "loading"; state.error = null; },
      )
      .addMatcher(
        (action) => action.type.startsWith("runtime/load") && action.type.endsWith("/fulfilled"),
        (state, action) => { Object.assign(state, action.payload, { status: "succeeded", error: null }); },
      )
      .addMatcher(
        (action) => action.type.startsWith("runtime/load") && action.type.endsWith("/rejected"),
        (state, action) => { state.status = "failed"; state.error = action.payload; },
      );
  },
});

function resolveRoute(panels = [], panelSlug, pageSlug) {
  const panel = panels.find((item) => item.slug === panelSlug)
    ?? panels.find((item) => item.isDefault)
    ?? panels[0];
  if (!panel) return null;
  const page = panel.pages?.find((item) => item.slug === pageSlug)
    ?? panel.pages?.find((item) => item.isHome)
    ?? panel.pages?.[0];
  return page ? { panel, page } : null;
}

export const { resetRuntime } = runtimeSlice.actions;
export default runtimeSlice.reducer;
