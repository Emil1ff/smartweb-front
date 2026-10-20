import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { builderApi, publishingApi, schemaApi } from "@/services/api";

function context(getState) {
  const state = getState();
  return { language: state.ui.language, token: state.auth.tokens?.accessToken };
}

function rejected(error, rejectWithValue) {
  return rejectWithValue({
    code: error.code,
    status: error.status,
    message: error.message,
    errors: Array.isArray(error.errors)
      ? error.errors
      : Array.isArray(error.payload?.errors)
        ? error.payload.errors
        : [],
  });
}

export const bootstrapBuilder = createAsyncThunk(
  "builder/bootstrap",
  async (applicationId, { getState, rejectWithValue }) => {
    try {
      const { language, token } = context(getState);
      const [panels, pages, models, relations, registry, templates, draft, versions] =
        await Promise.all([
          builderApi.panels(language, token, applicationId),
          builderApi.pages(language, token, applicationId),
          schemaApi.models(language, token, applicationId),
          schemaApi.relations(language, token, applicationId),
          builderApi.componentRegistry(language, token, applicationId),
          builderApi.pageTemplates(language, token, applicationId),
          publishingApi.draft(language, token, applicationId),
          publishingApi.versions(language, token, applicationId),
        ]);
      return {
        applicationId,
        panels: panels.data.panels,
        pages: pages.data.pages,
        models: models.data.models,
        relations: relations.data.relations,
        registry: registry.data.components ?? registry.data.registry ?? [],
        templates: templates.data.templates,
        draft: draft.data.draft,
        versions: versions.data.versions,
      };
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

function createMutation(type, call, select) {
  return createAsyncThunk(type, async (payload, { getState, rejectWithValue }) => {
    try {
      const { language, token } = context(getState);
      const response = await call(language, token, payload);
      return select(response.data, payload);
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  });
}

export const createPanel = createMutation(
  "builder/createPanel",
  (language, token, { applicationId, input }) => builderApi.createPanel(language, token, applicationId, input),
  (data) => data.panel,
);
export const createPage = createMutation(
  "builder/createPage",
  (language, token, { applicationId, input }) => builderApi.createPage(language, token, applicationId, input),
  (data) => data.page,
);
export const createPageFromTemplate = createMutation(
  "builder/createPageFromTemplate",
  (language, token, { applicationId, input }) => builderApi.createPageFromTemplate(language, token, applicationId, input),
  (data) => data.page,
);
export const updatePage = createMutation(
  "builder/updatePage",
  (language, token, { applicationId, pageId, input }) =>
    builderApi.updatePage(language, token, applicationId, pageId, input),
  (data) => data.page,
);
export const deletePage = createMutation(
  "builder/deletePage",
  (language, token, { applicationId, pageId }) => builderApi.removePage(language, token, applicationId, pageId),
  (_data, payload) => payload.pageId,
);
export const reorderPages = createMutation(
  "builder/reorderPages",
  (language, token, { applicationId, panelId, pages }) => builderApi.reorderPages(language, token, applicationId, panelId, { pages }),
  (data) => data.pages,
);
export const createModel = createMutation(
  "builder/createModel",
  (language, token, { applicationId, input }) => schemaApi.createModel(language, token, applicationId, input),
  (data) => data.model,
);
export const createField = createMutation(
  "builder/createField",
  (language, token, { applicationId, modelId, input }) => schemaApi.createField(language, token, applicationId, modelId, input),
  (data, payload) => ({ modelId: payload.modelId, model: data.model, field: data.field }),
);
export const createRelation = createMutation(
  "builder/createRelation",
  (language, token, { applicationId, input }) => schemaApi.createRelation(language, token, applicationId, input),
  (data) => data.relation,
);
export const previewSchemaDeletion = createAsyncThunk(
  "builder/previewSchemaDeletion",
  async ({ applicationId, kind, modelId, relationId }, { getState, rejectWithValue }) => {
    try {
      const { language, token } = context(getState);
      const response = kind === "model"
        ? await schemaApi.modelDeletionImpact(language, token, applicationId, modelId)
        : await schemaApi.relationDeletionImpact(language, token, applicationId, relationId);
      return { kind, modelId, relationId, ...response.data };
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);
export const deleteSchemaResource = createAsyncThunk(
  "builder/deleteSchemaResource",
  async ({ applicationId, kind, modelId, relationId, confirmation }, { getState, rejectWithValue }) => {
    try {
      const { language, token } = context(getState);
      if (kind === "model") await schemaApi.removeModel(language, token, applicationId, modelId, confirmation);
      else await schemaApi.removeRelation(language, token, applicationId, relationId, confirmation);
      return { kind, modelId, relationId };
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);
export const publishApplication = createAsyncThunk(
  "builder/publish",
  async ({ applicationId }, { getState, rejectWithValue }) => {
    const { language, token } = context(getState);
    try {
      let expectedRevision = getState().builder.draft?.revision;
      if (!Number.isInteger(expectedRevision)) {
        const latest = await publishingApi.draft(
          language,
          token,
          applicationId,
        );
        expectedRevision = latest.data.draft?.revision;
      }
      const published = await publishingApi.publish(language, token, applicationId, { expectedRevision });
      const refreshed = await publishingApi.draft(language, token, applicationId);
      return { version: published.data.version, draft: refreshed.data.draft };
    } catch (error) {
      let latestDraft = null;
      if (error.code === "DRAFT_REVISION_CONFLICT") {
        try {
          latestDraft = (await publishingApi.draft(language, token, applicationId)).data.draft;
        } catch {
          // The original publish error is more useful than a refresh failure.
        }
      }
      return rejectWithValue({
        code: error.code,
        status: error.status,
        message: error.message,
        latestDraft,
      });
    }
  },
);
export const fetchPageComponents = createMutation(
  "builder/fetchComponents",
  (language, token, { applicationId, pageId }) => builderApi.components(language, token, applicationId, pageId),
  (data, payload) => ({ pageId: payload.pageId, components: data.components }),
);
export const createPageComponent = createMutation(
  "builder/createComponent",
  (language, token, { applicationId, pageId, input }) => builderApi.createComponent(language, token, applicationId, pageId, input),
  (data, payload) => ({ pageId: payload.pageId, component: data.component }),
);
export const updatePageComponent = createMutation(
  "builder/updateComponent",
  (language, token, { applicationId, pageId, componentId, input }) =>
    builderApi.updateComponent(
      language,
      token,
      applicationId,
      pageId,
      componentId,
      input,
    ),
  (data, payload) => ({ pageId: payload.pageId, component: data.component }),
);
export const deletePageComponent = createMutation(
  "builder/deleteComponent",
  (language, token, { applicationId, pageId, componentId, version }) =>
    builderApi.removeComponent(
      language,
      token,
      applicationId,
      pageId,
      componentId,
      version,
    ),
  (_data, payload) => ({
    pageId: payload.pageId,
    componentId: payload.componentId,
  }),
);
export const updatePageComponentLayout = createMutation(
  "builder/updateComponentLayout",
  (language, token, { applicationId, pageId, components }) =>
    builderApi.updateLayout(language, token, applicationId, pageId, {
      components,
    }),
  (data, payload) => ({
    pageId: payload.pageId,
    components: data.components,
  }),
);

const draftMutationFulfilledTypes = new Set([
  createPanel.fulfilled.type,
  createPage.fulfilled.type,
  createPageFromTemplate.fulfilled.type,
  updatePage.fulfilled.type,
  deletePage.fulfilled.type,
  reorderPages.fulfilled.type,
  createModel.fulfilled.type,
  createField.fulfilled.type,
  createRelation.fulfilled.type,
  deleteSchemaResource.fulfilled.type,
  createPageComponent.fulfilled.type,
  updatePageComponent.fulfilled.type,
  deletePageComponent.fulfilled.type,
  updatePageComponentLayout.fulfilled.type,
]);

const initialState = {
  applicationId: null,
  loadedApplicationId: null,
  panels: [],
  pages: [],
  models: [],
  relations: [],
  registry: [],
  templates: [],
  draft: null,
  versions: [],
  componentsByPage: {},
  status: "idle",
  mutationStatus: "idle",
  error: null,
  activeBootstrapRequestId: null,
};

const builderSlice = createSlice({
  name: "builder",
  initialState,
  reducers: {
    resetBuilder: () => initialState,
    landingDraftChanged(state) {
      if (Number.isInteger(state.draft?.revision)) state.draft.revision += 1;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapBuilder.pending, (state, action) => {
        state.status = "loading";
        state.error = null;
        state.activeBootstrapRequestId = action.meta.requestId;
        if (state.applicationId !== action.meta.arg) {
          state.applicationId = action.meta.arg;
          state.loadedApplicationId = null;
          state.panels = [];
          state.pages = [];
          state.models = [];
          state.relations = [];
          state.registry = [];
          state.templates = [];
          state.draft = null;
          state.versions = [];
          state.componentsByPage = {};
        }
      })
      .addCase(bootstrapBuilder.fulfilled, (state, action) => {
        if (
          state.applicationId !== action.payload.applicationId ||
          state.activeBootstrapRequestId !== action.meta.requestId
        )
          return;
        Object.assign(state, action.payload, {
          loadedApplicationId: action.payload.applicationId,
          status: "succeeded",
          error: null,
          activeBootstrapRequestId: null,
        });
      })
      .addCase(createPanel.fulfilled, (state, action) => { state.panels.push(action.payload); })
      .addCase(createPage.fulfilled, (state, action) => { state.pages.push(action.payload); })
      .addCase(createPageFromTemplate.fulfilled, (state, action) => {
        state.pages.push(action.payload);
        state.componentsByPage[action.payload.id] = action.payload.components ?? [];
      })
      .addCase(updatePage.fulfilled, (state, action) => {
        if (action.payload.isHome) {
          for (const page of state.pages)
            if (
              page.panelId === action.payload.panelId &&
              page.id !== action.payload.id
            )
              page.isHome = false;
        }
        const index = state.pages.findIndex(
          (page) => page.id === action.payload.id,
        );
        if (index >= 0) state.pages[index] = action.payload;
      })
      .addCase(deletePage.fulfilled, (state, action) => {
        state.pages = state.pages.filter((page) => page.id !== action.payload);
        delete state.componentsByPage[action.payload];
      })
      .addCase(reorderPages.fulfilled, (state, action) => { state.pages = action.payload; })
      .addCase(createModel.fulfilled, (state, action) => { state.models.push(action.payload); })
      .addCase(createField.fulfilled, (state, action) => {
        const index = state.models.findIndex((model) => model.id === action.payload.modelId);
        if (index >= 0) {
          if (action.payload.model) state.models[index] = action.payload.model;
          else state.models[index].fields = [...(state.models[index].fields ?? []), action.payload.field];
        }
      })
      .addCase(createRelation.fulfilled, (state, action) => { state.relations.push(action.payload); })
      .addCase(deleteSchemaResource.fulfilled, (state, action) => {
        if (action.payload.kind === "relation") state.relations = state.relations.filter((item) => item.id !== action.payload.relationId);
        else {
          state.models = state.models.filter((item) => item.id !== action.payload.modelId);
          state.relations = state.relations.filter((item) => item.sourceModelId !== action.payload.modelId && item.targetModelId !== action.payload.modelId);
        }
      })
      .addCase(publishApplication.fulfilled, (state, action) => {
        state.versions.unshift(action.payload.version);
        state.draft = action.payload.draft;
      })
      .addCase(publishApplication.rejected, (state, action) => {
        if (action.payload?.latestDraft) state.draft = action.payload.latestDraft;
      })
      .addCase(fetchPageComponents.fulfilled, (state, action) => {
        state.componentsByPage[action.payload.pageId] = action.payload.components;
      })
      .addCase(createPageComponent.fulfilled, (state, action) => {
        (state.componentsByPage[action.payload.pageId] ??= []).push(action.payload.component);
      })
      .addCase(updatePageComponent.fulfilled, (state, action) => {
        const components = state.componentsByPage[action.payload.pageId] ?? [];
        const index = components.findIndex(
          (component) => component.id === action.payload.component.id,
        );
        if (index >= 0) components[index] = action.payload.component;
      })
      .addCase(deletePageComponent.fulfilled, (state, action) => {
        state.componentsByPage[action.payload.pageId] = (
          state.componentsByPage[action.payload.pageId] ?? []
        ).filter(
          (component) => component.id !== action.payload.componentId,
        );
      })
      .addCase(updatePageComponentLayout.fulfilled, (state, action) => {
        state.componentsByPage[action.payload.pageId] =
          action.payload.components;
      })
      .addMatcher(
        (action) => draftMutationFulfilledTypes.has(action.type),
        (state) => {
          if (Number.isInteger(state.draft?.revision))
            state.draft.revision += 1;
        },
      )
      .addMatcher(
        (action) => action.type.startsWith("builder/") && action.type.endsWith("/pending") && action.type !== bootstrapBuilder.pending.type,
        (state) => { state.mutationStatus = "loading"; state.error = null; },
      )
      .addMatcher(
        (action) => action.type.startsWith("builder/") && action.type.endsWith("/fulfilled") && action.type !== bootstrapBuilder.fulfilled.type,
        (state) => { state.mutationStatus = "succeeded"; },
      )
      .addMatcher(
        (action) => action.type.startsWith("builder/") && action.type.endsWith("/rejected"),
        (state, action) => {
          if (action.meta?.aborted) return;
          if (
            action.type === bootstrapBuilder.rejected.type &&
            (state.applicationId !== action.meta.arg ||
              state.activeBootstrapRequestId !== action.meta.requestId)
          )
            return;
          if (action.type === bootstrapBuilder.rejected.type)
            state.activeBootstrapRequestId = null;
          state.status = state.status === "loading" ? "failed" : state.status;
          state.mutationStatus = "failed";
          state.error = action.payload;
        },
      );
  },
});

export const { landingDraftChanged, resetBuilder } = builderSlice.actions;
export default builderSlice.reducer;
