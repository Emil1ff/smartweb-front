import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { applicationAccessApi, filesApi, recordsApi } from "@/services/api";

const ctx = (state) => ({ language: state.ui.language, token: state.auth.tokens?.accessToken });
const failure = (error, rejectWithValue) => rejectWithValue({ code: error.code, status: error.status, message: error.message });

export const fetchApplicationAccess = createAsyncThunk("applicationResources/access", async ({ applicationId, includeRbac = false }, { getState, rejectWithValue }) => {
  try { const { language, token } = ctx(getState()); const baseRequests = [applicationAccessApi.me(language, token, applicationId), applicationAccessApi.members(language, token, applicationId), applicationAccessApi.invitations(language, token, applicationId)]; const rbacRequests = includeRbac ? [applicationAccessApi.roles(language, token, applicationId), applicationAccessApi.permissions(language, token, applicationId)] : []; const [access, members, invitations, roles, permissions] = await Promise.all([...baseRequests, ...rbacRequests]); return { access: access.data, members: members.data.memberships ?? members.data.members ?? [], invitations: invitations.data.invitations ?? [], roles: roles?.data.roles ?? [], permissions: permissions?.data.permissions ?? [] }; } catch (error) { return failure(error, rejectWithValue); }
});
export const inviteApplicationMember = createAsyncThunk("applicationResources/invite", async ({ applicationId, input }, { getState, rejectWithValue }) => { try { const { language, token } = ctx(getState()); return (await applicationAccessApi.invite(language, token, applicationId, input)).data.invitation; } catch (error) { return failure(error, rejectWithValue); } });
export const createApplicationRole = createAsyncThunk("applicationResources/createRole", async ({ applicationId, input }, { getState, rejectWithValue }) => { try { const { language, token } = ctx(getState()); return (await applicationAccessApi.createRole(language, token, applicationId, input)).data.role; } catch (error) { return failure(error, rejectWithValue); } });
export const fetchAssets = createAsyncThunk("applicationResources/assets", async (applicationId, { getState, rejectWithValue }) => { try { const { language, token } = ctx(getState()); return (await filesApi.list(language, token, applicationId)).data.assets; } catch (error) { return failure(error, rejectWithValue); } });
export const uploadAsset = createAsyncThunk("applicationResources/upload", async ({ applicationId, file }, { getState, rejectWithValue }) => { try { const { language, token } = ctx(getState()); return (await filesApi.upload(language, token, applicationId, file)).data.asset; } catch (error) { return failure(error, rejectWithValue); } });
export const fetchRecords = createAsyncThunk("applicationResources/records", async ({ applicationId, modelKey }, { getState, rejectWithValue }) => { try { const { language, token } = ctx(getState()); const data = (await recordsApi.query(language, token, applicationId, modelKey, { page: 1, limit: 50, direction: "DESC" })).data; return { modelKey, records: data.records, pagination: data.pagination }; } catch (error) { return failure(error, rejectWithValue); } });
export const createRecord = createAsyncThunk("applicationResources/createRecord", async ({ applicationId, modelKey, data }, { getState, rejectWithValue }) => { try { const { language, token } = ctx(getState()); return { modelKey, record: (await recordsApi.create(language, token, applicationId, modelKey, { data })).data.record }; } catch (error) { return failure(error, rejectWithValue); } });

const initialState = { access: null, members: [], invitations: [], roles: [], permissions: [], assets: [], recordsByModel: {}, paginationByModel: {}, status: "idle", mutationStatus: "idle", error: null };
const slice = createSlice({ name: "applicationResources", initialState, reducers: { resetApplicationResources: () => initialState }, extraReducers: (builder) => builder
  .addCase(fetchApplicationAccess.fulfilled, (state, action) => {
    state.access = action.payload.access ?? null;
    state.members = action.payload.members ?? [];
    state.invitations = action.payload.invitations ?? [];
    state.roles = action.payload.roles ?? [];
    state.permissions = action.payload.permissions ?? [];
  })
  .addCase(inviteApplicationMember.fulfilled, (state, action) => { state.invitations.unshift(action.payload); })
  .addCase(createApplicationRole.fulfilled, (state, action) => { state.roles.push(action.payload); })
  .addCase(fetchAssets.fulfilled, (state, action) => { state.assets = action.payload; })
  .addCase(uploadAsset.fulfilled, (state, action) => { state.assets.unshift(action.payload); })
  .addCase(fetchRecords.fulfilled, (state, action) => { state.recordsByModel[action.payload.modelKey] = action.payload.records; state.paginationByModel[action.payload.modelKey] = action.payload.pagination; })
  .addCase(createRecord.fulfilled, (state, action) => { (state.recordsByModel[action.payload.modelKey] ??= []).unshift(action.payload.record); })
  .addMatcher((action) => action.type.startsWith("applicationResources/") && action.type.endsWith("/pending"), (state) => { state.status = "loading"; state.mutationStatus = "loading"; state.error = null; })
  .addMatcher((action) => action.type.startsWith("applicationResources/") && action.type.endsWith("/fulfilled"), (state) => { state.status = "succeeded"; state.mutationStatus = "succeeded"; })
  .addMatcher((action) => action.type.startsWith("applicationResources/") && action.type.endsWith("/rejected"), (state, action) => { state.status = "failed"; state.mutationStatus = "failed"; state.error = action.payload; }) });
export const { resetApplicationResources } = slice.actions;
export default slice.reducer;
