import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { http } from "@/services/api";

function context(getState) {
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

function listThunk(name, path, dataKey) {
  return createAsyncThunk(
    name,
    async (_, { getState, rejectWithValue, signal }) => {
      const { language, token } = context(getState);
      try {
        const response = await http(`/${language}/${path}`, { token, signal });
        return response.data[dataKey];
      } catch (error) {
        return failure(error, rejectWithValue);
      }
    },
  );
}

export const fetchRoles = listThunk(
  "iam/fetchRoles",
  "roles?limit=100&includeInactive=true",
  "roles",
);
export const fetchModules = listThunk(
  "iam/fetchModules",
  "modules?includeInactive=true",
  "modules",
);
export const fetchPermissions = listThunk(
  "iam/fetchPermissions",
  "permissions?limit=100&includeInactive=true",
  "permissions",
);

export const createRole = mutationThunk("iam/createRole", "roles", "POST");
export const createModule = mutationThunk(
  "iam/createModule",
  "modules",
  "POST",
);
export const createPermission = mutationThunk(
  "iam/createPermission",
  "permissions",
  "POST",
);

function mutationThunk(name, resource, method) {
  return createAsyncThunk(name, async (body, { getState, rejectWithValue }) => {
    const { language, token } = context(getState);
    try {
      return await http(`/${language}/${resource}`, { method, token, body });
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  });
}

export const setIamStatus = createAsyncThunk(
  "iam/setStatus",
  async ({ resource, id, active }, { getState, rejectWithValue }) => {
    const { language, token } = context(getState);
    try {
      return await http(
        `/${language}/${resource}/${id}/${active ? "activate" : "deactivate"}`,
        { method: "POST", token },
      );
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

export const replaceRolePermissions = createAsyncThunk(
  "iam/replaceRolePermissions",
  async (
    { id, version, permissionIds, reason },
    { getState, rejectWithValue },
  ) => {
    const { language, token } = context(getState);
    try {
      return await http(`/${language}/roles/${id}/permissions`, {
        method: "PUT",
        token,
        body: { version, permissionIds, reason },
      });
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

export const fetchRolePermissions = createAsyncThunk(
  "iam/fetchRolePermissions",
  async (id, { getState, rejectWithValue }) => {
    const { language, token } = context(getState);
    try {
      const response = await http(`/${language}/roles/${id}/permissions`, {
        token,
      });
      return response.data.permissions;
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

export const updateRole = createAsyncThunk(
  "iam/updateRole",
  async ({ id, ...body }, { getState, rejectWithValue }) => {
    const { language, token } = context(getState);
    try {
      return await http(`/${language}/roles/${id}`, {
        method: "PATCH",
        token,
        body,
      });
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

export const deleteRole = createAsyncThunk(
  "iam/deleteRole",
  async (id, { getState, rejectWithValue }) => {
    const { language, token } = context(getState);
    try {
      return await http(`/${language}/roles/${id}`, {
        method: "DELETE",
        token,
      });
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

const mutationThunks = [
  createRole,
  createModule,
  createPermission,
  setIamStatus,
  replaceRolePermissions,
  updateRole,
  deleteRole,
];
const iamSlice = createSlice({
  name: "iam",
  initialState: {
    roles: [],
    modules: [],
    permissions: [],
    selectedRolePermissions: [],
    status: "idle",
    mutationStatus: "idle",
    error: null,
  },
  reducers: {
    clearIamError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    for (const [thunk, key] of [
      [fetchRoles, "roles"],
      [fetchModules, "modules"],
      [fetchPermissions, "permissions"],
    ]) {
      builder.addCase(thunk.pending, (state) => {
        state.status = "loading";
        state.error = null;
      });
      builder.addCase(thunk.fulfilled, (state, action) => {
        state.status = "succeeded";
        state[key] = action.payload;
      });
      builder.addCase(thunk.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      });
    }
    builder
      .addCase(fetchRolePermissions.fulfilled, (state, action) => {
        state.selectedRolePermissions = action.payload;
      })
      .addCase(fetchRolePermissions.rejected, (state, action) => {
        state.error = action.payload;
      })
      .addMatcher(
        (action) =>
          mutationThunks.some((thunk) => action.type === thunk.pending.type),
        (state) => {
          state.mutationStatus = "loading";
          state.error = null;
        },
      )
      .addMatcher(
        (action) =>
          mutationThunks.some((thunk) => action.type === thunk.fulfilled.type),
        (state) => {
          state.mutationStatus = "succeeded";
        },
      )
      .addMatcher(
        (action) =>
          mutationThunks.some((thunk) => action.type === thunk.rejected.type),
        (state, action) => {
          state.mutationStatus = "failed";
          state.error = action.payload;
        },
      );
  },
});

export const { clearIamError } = iamSlice.actions;
export default iamSlice.reducer;
