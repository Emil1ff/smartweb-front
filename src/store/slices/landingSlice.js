import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { landingApi } from "@/services/api";
import { landingDraftChanged } from "@/store/slices/builderSlice";

function context(getState) {
  const state = getState();
  return {
    language: state.ui.language,
    token: state.auth.tokens?.accessToken,
  };
}

function rejection(error, rejectWithValue) {
  return rejectWithValue({
    code: error.code,
    status: error.status,
    message: error.message,
    errors: Array.isArray(error.payload?.errors) ? error.payload.errors : [],
  });
}

function entity(response, key) {
  const data = response?.data;
  if (data && Object.prototype.hasOwnProperty.call(data, key)) {
    return data[key];
  }
  return data ?? null;
}

async function studioSnapshot(language, token, applicationId, signal) {
  const templatesResponse = await landingApi.templates(
    language,
    token,
    applicationId,
    signal,
  );
  const templates = templatesResponse?.data?.templates ?? [];
  let landingResponse;
  try {
    landingResponse = await landingApi.get(
      language,
      token,
      applicationId,
      signal,
    );
  } catch (error) {
    if (error.status === 404) {
      return {
        applicationId,
        templates,
        site: null,
        pages: [],
        componentsByPage: {},
      };
    }
    throw error;
  }

  const landing = entity(landingResponse, "landing");
  if (!landing) {
    return {
      applicationId,
      templates,
      site: null,
      pages: [],
      componentsByPage: {},
    };
  }

  const pagesResponse = await landingApi.pages(
    language,
    token,
    applicationId,
    signal,
  );
  const pages = pagesResponse?.data?.pages ?? [];
  const componentResponses = await Promise.all(
    pages.map((page) =>
      landingApi.components(
        language,
        token,
        applicationId,
        page.id,
        signal,
      ),
    ),
  );
  return {
    applicationId,
    templates,
    site: landing,
    pages,
    componentsByPage: Object.fromEntries(
      pages.map((page, index) => [
        page.id,
        componentResponses[index]?.data?.components ?? [],
      ]),
    ),
  };
}

export const bootstrapLanding = createAsyncThunk(
  "landing/bootstrap",
  async (applicationId, { getState, rejectWithValue, signal }) => {
    try {
      const { language, token } = context(getState);
      return await studioSnapshot(
        language,
        token,
        applicationId,
        signal,
      );
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export const createLandingSite = createAsyncThunk(
  "landing/createSite",
  async (
    { applicationId, input },
    { dispatch, getState, rejectWithValue },
  ) => {
    try {
      const { language, token } = context(getState);
      await landingApi.create(language, token, applicationId, input);
      dispatch(landingDraftChanged());
      return await studioSnapshot(language, token, applicationId);
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export const updateLandingSite = createAsyncThunk(
  "landing/updateSite",
  async (
    { applicationId, input },
    { dispatch, getState, rejectWithValue },
  ) => {
    try {
      const { language, token } = context(getState);
      const response = await landingApi.update(
        language,
        token,
        applicationId,
        input,
      );
      dispatch(landingDraftChanged());
      return entity(response, "landing");
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export const applyLandingTemplate = createAsyncThunk(
  "landing/applyTemplate",
  async (
    { applicationId, templateKey, mode, version },
    { dispatch, getState, rejectWithValue },
  ) => {
    try {
      const { language, token } = context(getState);
      await landingApi.applyTemplate(language, token, applicationId, templateKey, {
        mode,
        version,
      });
      dispatch(landingDraftChanged());
      return await studioSnapshot(language, token, applicationId);
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export const createLandingPage = createAsyncThunk(
  "landing/createPage",
  async (
    { applicationId, input },
    { dispatch, getState, rejectWithValue },
  ) => {
    try {
      const { language, token } = context(getState);
      const response = await landingApi.createPage(
        language,
        token,
        applicationId,
        input,
      );
      const page = entity(response, "page");
      dispatch(landingDraftChanged());
      return {
        snapshot: await studioSnapshot(language, token, applicationId),
        preferredSelectedPageId: page?.id ?? null,
      };
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export const updateLandingPage = createAsyncThunk(
  "landing/updatePage",
  async (
    { applicationId, pageId, input },
    { dispatch, getState, rejectWithValue },
  ) => {
    try {
      const selectedPageId = getState().landing.selectedPageId;
      const { language, token } = context(getState);
      await landingApi.updatePage(
        language,
        token,
        applicationId,
        pageId,
        input,
      );
      dispatch(landingDraftChanged());
      return {
        snapshot: await studioSnapshot(language, token, applicationId),
        preferredSelectedPageId: selectedPageId,
      };
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export const deleteLandingPage = createAsyncThunk(
  "landing/deletePage",
  async (
    { applicationId, pageId, version },
    { dispatch, getState, rejectWithValue },
  ) => {
    try {
      const { language, token } = context(getState);
      await landingApi.removePage(
        language,
        token,
        applicationId,
        pageId,
        version,
      );
      dispatch(landingDraftChanged());
      return pageId;
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export const createLandingComponent = createAsyncThunk(
  "landing/createComponent",
  async (
    { applicationId, pageId, input },
    { dispatch, getState, rejectWithValue },
  ) => {
    try {
      const { language, token } = context(getState);
      const response = await landingApi.createComponent(
        language,
        token,
        applicationId,
        pageId,
        input,
      );
      dispatch(landingDraftChanged());
      return { pageId, component: entity(response, "component") };
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export const updateLandingComponent = createAsyncThunk(
  "landing/updateComponent",
  async (
    { applicationId, pageId, componentId, input },
    { dispatch, getState, rejectWithValue },
  ) => {
    try {
      const { language, token } = context(getState);
      const response = await landingApi.updateComponent(
        language,
        token,
        applicationId,
        pageId,
        componentId,
        input,
      );
      dispatch(landingDraftChanged());
      return { pageId, component: entity(response, "component") };
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export const deleteLandingComponent = createAsyncThunk(
  "landing/deleteComponent",
  async (
    { applicationId, pageId, componentId, version },
    { dispatch, getState, rejectWithValue },
  ) => {
    try {
      const { language, token } = context(getState);
      await landingApi.removeComponent(
        language,
        token,
        applicationId,
        pageId,
        componentId,
        version,
      );
      dispatch(landingDraftChanged());
      return { pageId, componentId };
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export const reorderLandingComponents = createAsyncThunk(
  "landing/reorderComponents",
  async (
    { applicationId, pageId, components },
    { dispatch, getState, rejectWithValue },
  ) => {
    try {
      const { language, token } = context(getState);
      const response = await landingApi.reorderComponents(
        language,
        token,
        applicationId,
        pageId,
        { components },
      );
      dispatch(landingDraftChanged());
      return {
        pageId,
        components: response?.data?.components ?? [],
      };
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export const loadLandingPreview = createAsyncThunk(
  "landing/loadPreview",
  async (
    { previewToken, pageSlug, language: requestedLanguage },
    { getState, rejectWithValue },
  ) => {
    try {
      const { language: currentLanguage } = context(getState);
      const language = requestedLanguage ?? currentLanguage;
      const bootstrap = await landingApi.previewBootstrap(
        language,
        previewToken,
      );
      return await runtimePayload({
        mode: "preview",
        bootstrap: bootstrap.data,
        pageSlug,
        loadPage: (slug) =>
          landingApi.previewPage(language, previewToken, slug),
        previewToken,
        language,
      });
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export const loadPublishedLanding = createAsyncThunk(
  "landing/loadPublished",
  async (
    { applicationId, pageSlug, language: requestedLanguage },
    { getState, rejectWithValue },
  ) => {
    try {
      const { language: currentLanguage, token } = context(getState);
      const language = requestedLanguage ?? currentLanguage;
      const bootstrap = await landingApi.publishedBootstrap(
        language,
        token,
        applicationId,
      );
      return await runtimePayload({
        mode: "published",
        bootstrap: bootstrap.data,
        pageSlug,
        loadPage: (slug) =>
          landingApi.publishedPage(
            language,
            token,
            applicationId,
            slug,
          ),
        applicationId,
        language,
      });
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export const loadHostedLanding = createAsyncThunk(
  "landing/loadHosted",
  async (
    { pageSlug, language: requestedLanguage },
    { getState, rejectWithValue },
  ) => {
    try {
      const { language: currentLanguage, token } = context(getState);
      const language = requestedLanguage ?? currentLanguage;
      const bootstrap = await landingApi.hostedBootstrap(language, token);
      return await runtimePayload({
        mode: "hosted",
        bootstrap: bootstrap.data,
        pageSlug,
        loadPage: (slug) => landingApi.hostedPage(language, token, slug),
        language,
      });
    } catch (error) {
      return rejection(error, rejectWithValue);
    }
  },
);

export function createLandingRuntimeRequestKey({
  mode,
  applicationId,
  previewToken,
  pageSlug,
  language,
}) {
  const scope =
    mode === "preview"
      ? previewToken
      : mode === "published"
        ? applicationId
        : "hosted";
  return [mode, scope, pageSlug, language]
    .map((value) => encodeURIComponent(String(value ?? "")))
    .join(":");
}

async function runtimePayload({
  mode,
  bootstrap,
  pageSlug,
  loadPage,
  previewToken = null,
  applicationId = null,
  language = null,
}) {
  const pages = bootstrap?.pages ?? bootstrap?.landing?.pages ?? [];
  const page = pageSlug
    ? (pages.find((item) => item.slug === pageSlug) ?? { slug: pageSlug })
    : (pages.find((item) => item.isHome) ?? pages[0] ?? null);
  const pageResponse = page ? await loadPage(page.slug) : null;
  const pageData = pageResponse?.data ?? null;
  return {
    mode,
    previewToken,
    applicationId: applicationId ?? bootstrap?.application?.id ?? null,
    language,
    bootstrap,
    route: pageData?.page ?? page,
    page: pageData?.page ?? null,
    navigation: pageData?.navigation ?? pages,
    application: pageData?.application ?? bootstrap?.application ?? null,
    landing: pageData?.landing ?? bootstrap?.landing ?? null,
    preview: pageData?.preview ?? bootstrap?.preview ?? null,
    domain: pageData?.domain ?? bootstrap?.domain ?? null,
  };
}

const initialState = {
  applicationId: null,
  loadedApplicationId: null,
  site: null,
  templates: [],
  pages: [],
  componentsByPage: {},
  selectedPageId: null,
  status: "idle",
  mutationStatus: "idle",
  error: null,
  runtime: {
    mode: null,
    previewToken: null,
    applicationId: null,
    language: null,
    bootstrap: null,
    route: null,
    page: null,
    navigation: [],
    application: null,
    landing: null,
    preview: null,
    domain: null,
    status: "idle",
    error: null,
    requestKey: null,
    activeRequestId: null,
  },
};

const studioMutations = new Set([
  createLandingSite.pending.type,
  updateLandingSite.pending.type,
  applyLandingTemplate.pending.type,
  createLandingPage.pending.type,
  updateLandingPage.pending.type,
  deleteLandingPage.pending.type,
  createLandingComponent.pending.type,
  updateLandingComponent.pending.type,
  deleteLandingComponent.pending.type,
  reorderLandingComponents.pending.type,
]);

const landingSlice = createSlice({
  name: "landing",
  initialState,
  reducers: {
    resetLanding: () => initialState,
    resetLandingRuntime(state) {
      state.runtime = { ...initialState.runtime };
    },
    selectLandingPage(state, action) {
      state.selectedPageId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapLanding.pending, (state, action) => {
        state.status = "loading";
        state.error = null;
        state.applicationId = action.meta.arg;
        if (state.loadedApplicationId !== action.meta.arg) {
          state.site = null;
          state.templates = [];
          state.pages = [];
          state.componentsByPage = {};
          state.selectedPageId = null;
        }
      })
      .addCase(bootstrapLanding.fulfilled, (state, action) => {
        if (state.applicationId !== action.payload.applicationId) return;
        Object.assign(state, action.payload, {
          loadedApplicationId: action.payload.applicationId,
          status: "succeeded",
          error: null,
        });
        if (
          !state.pages.some((page) => page.id === state.selectedPageId)
        ) {
          state.selectedPageId =
            state.pages.find((page) => page.isHome)?.id ??
            state.pages[0]?.id ??
            null;
        }
      })
      .addCase(createLandingSite.fulfilled, applySnapshot)
      .addCase(updateLandingSite.fulfilled, (state, action) => {
        state.site = action.payload;
      })
      .addCase(applyLandingTemplate.fulfilled, applySnapshot)
      .addCase(createLandingPage.fulfilled, applyPageSnapshot)
      .addCase(updateLandingPage.fulfilled, applyPageSnapshot)
      .addCase(deleteLandingPage.fulfilled, (state, action) => {
        state.pages = state.pages.filter(
          (page) => page.id !== action.payload,
        );
        delete state.componentsByPage[action.payload];
        if (state.selectedPageId === action.payload)
          state.selectedPageId =
            state.pages.find((page) => page.isHome)?.id ??
            state.pages[0]?.id ??
            null;
      })
      .addCase(createLandingComponent.fulfilled, (state, action) => {
        (state.componentsByPage[action.payload.pageId] ??= []).push(
          action.payload.component,
        );
      })
      .addCase(updateLandingComponent.fulfilled, (state, action) => {
        const items =
          state.componentsByPage[action.payload.pageId] ?? [];
        const index = items.findIndex(
          (item) => item.id === action.payload.component.id,
        );
        if (index >= 0) items[index] = action.payload.component;
      })
      .addCase(deleteLandingComponent.fulfilled, (state, action) => {
        state.componentsByPage[action.payload.pageId] = (
          state.componentsByPage[action.payload.pageId] ?? []
        ).filter((item) => item.id !== action.payload.componentId);
      })
      .addCase(reorderLandingComponents.fulfilled, (state, action) => {
        state.componentsByPage[action.payload.pageId] =
          action.payload.components;
      })
      .addMatcher(
        (action) =>
          action.type.startsWith("landing/load") &&
          action.type.endsWith("/pending"),
        (state, action) => {
          const target = landingRuntimeRequestTarget(action);
          Object.assign(state.runtime, target, {
            language: action.meta.arg.language ?? null,
            bootstrap: null,
            route: null,
            page: null,
            navigation: [],
            application: null,
            landing: null,
            preview: null,
            domain: null,
            status: "loading",
            error: null,
            requestKey: createLandingRuntimeRequestKey({
              ...target,
              ...action.meta.arg,
            }),
            activeRequestId: action.meta.requestId,
          });
        },
      )
      .addMatcher(
        (action) =>
          action.type.startsWith("landing/load") &&
          action.type.endsWith("/fulfilled"),
        (state, action) => {
          if (!isCurrentLandingRuntimeRequest(state.runtime, action)) return;
          Object.assign(state.runtime, action.payload, {
            status: "succeeded",
            error: null,
            activeRequestId: null,
          });
        },
      )
      .addMatcher(
        (action) =>
          action.type.startsWith("landing/load") &&
          action.type.endsWith("/rejected"),
        (state, action) => {
          if (!isCurrentLandingRuntimeRequest(state.runtime, action)) return;
          state.runtime.activeRequestId = null;
          if (action.meta.aborted) {
            state.runtime.status = "idle";
            state.runtime.error = null;
            return;
          }
          state.runtime.status = "failed";
          state.runtime.error =
            action.payload ?? { message: action.error?.message ?? "Request failed." };
        },
      )
      .addMatcher(
        (action) => studioMutations.has(action.type),
        (state) => {
          state.mutationStatus = "loading";
          state.error = null;
        },
      )
      .addMatcher(
        (action) =>
          action.type.startsWith("landing/") &&
          action.type.endsWith("/fulfilled") &&
          !action.type.startsWith("landing/load") &&
          action.type !== bootstrapLanding.fulfilled.type,
        (state) => {
          state.mutationStatus = "succeeded";
        },
      )
      .addMatcher(
        (action) =>
          action.type.startsWith("landing/") &&
          action.type.endsWith("/rejected") &&
          !action.type.startsWith("landing/load"),
        (state, action) => {
          if (action.meta?.aborted) return;
          if (action.type === bootstrapLanding.rejected.type)
            state.status = "failed";
          state.mutationStatus = "failed";
          state.error = action.payload;
        },
      );
  },
});

function landingRuntimeRequestTarget(action) {
  if (action.type.startsWith(loadLandingPreview.typePrefix))
    return {
      mode: "preview",
      previewToken: action.meta.arg.previewToken,
      applicationId: null,
    };
  if (action.type.startsWith(loadPublishedLanding.typePrefix))
    return {
      mode: "published",
      previewToken: null,
      applicationId: action.meta.arg.applicationId,
    };
  return { mode: "hosted", previewToken: null, applicationId: null };
}

function isCurrentLandingRuntimeRequest(runtime, action) {
  const target = landingRuntimeRequestTarget(action);
  return (
    runtime.activeRequestId === action.meta.requestId &&
    runtime.requestKey ===
      createLandingRuntimeRequestKey({ ...target, ...action.meta.arg })
  );
}

function applySnapshot(state, action) {
  Object.assign(state, action.payload, {
    loadedApplicationId: action.payload.applicationId,
    selectedPageId:
      action.payload.pages.find((page) => page.isHome)?.id ??
      action.payload.pages[0]?.id ??
      null,
  });
}

function applyPageSnapshot(state, action) {
  const { snapshot, preferredSelectedPageId } = action.payload;
  const selectedPageId = snapshot.pages.some(
    (page) => page.id === preferredSelectedPageId,
  )
    ? preferredSelectedPageId
    : (snapshot.pages.find((page) => page.isHome)?.id ??
      snapshot.pages[0]?.id ??
      null);
  Object.assign(state, snapshot, {
    loadedApplicationId: snapshot.applicationId,
    selectedPageId,
  });
}

export const { resetLanding, resetLandingRuntime, selectLandingPage } =
  landingSlice.actions;
export default landingSlice.reducer;
