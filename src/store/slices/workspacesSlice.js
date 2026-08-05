import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { http } from "@/services/api";

function requestContext(getState) {
  const state = getState();
  return {
    language: state.ui.language,
    token: state.auth.tokens?.accessToken,
  };
}

function reject(error, rejectWithValue) {
  return rejectWithValue({
    code: error.code,
    status: error.status,
    message: error.message,
    checks: error.payload?.checks,
  });
}

export const fetchWorkspaces = createAsyncThunk(
  "workspaces/fetchAll",
  async (includeDeleted = false, { getState, rejectWithValue, signal }) => {
    const { language, token } = requestContext(getState);
    try {
      const response = await http(
        `/${language}/workspaces?includeDeleted=${includeDeleted}`,
        { token, signal },
      );
      return { items: response.data.workspaces, includeDeleted };
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

export const createWorkspace = createAsyncThunk(
  "workspaces/create",
  async (input, { getState, rejectWithValue }) => {
    const { language, token } = requestContext(getState);
    try {
      const response = await http(`/${language}/workspaces`, {
        method: "POST",
        token,
        body: input,
      });
      return response.data.workspace;
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

export const updateWorkspace = createAsyncThunk(
  "workspaces/update",
  async ({ id, ...input }, { getState, rejectWithValue }) => {
    const { language, token } = requestContext(getState);
    try {
      const response = await http(`/${language}/workspaces/${id}`, {
        method: "PATCH",
        token,
        body: input,
      });
      return response.data.workspace;
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

export const deleteWorkspace = createAsyncThunk(
  "workspaces/delete",
  async (id, { getState, rejectWithValue }) => {
    const { language, token } = requestContext(getState);
    try {
      await http(`/${language}/workspaces/${id}`, { method: "DELETE", token });
      return { id, deletedAt: new Date().toISOString() };
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

export const restoreWorkspace = createAsyncThunk(
  "workspaces/restore",
  async (id, { getState, rejectWithValue }) => {
    const { language, token } = requestContext(getState);
    try {
      const response = await http(`/${language}/workspaces/${id}/restore`, {
        method: "POST",
        token,
      });
      return response.data.workspace;
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

function replaceWorkspace(items, workspace) {
  const index = items.findIndex((item) => item.id === workspace.id);
  if (index === -1) items.unshift(workspace);
  else items[index] = workspace;
}

const workspacesSlice = createSlice({
  name: "workspaces",
  initialState: {
    items: [],
    status: "idle",
    mutationStatus: "idle",
    includeDeleted: false,
    error: null,
  },
  reducers: {
    setIncludeDeleted(state, action) {
      state.includeDeleted = action.payload;
    },
    clearWorkspaceError(state) {
      state.error = null;
    },
    resetWorkspaces(state) {
      state.items = [];
      state.status = "idle";
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWorkspaces.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchWorkspaces.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.items = action.payload.items;
        state.includeDeleted = action.payload.includeDeleted;
      })
      .addCase(fetchWorkspaces.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })
      .addCase(createWorkspace.pending, mutationPending)
      .addCase(updateWorkspace.pending, mutationPending)
      .addCase(deleteWorkspace.pending, mutationPending)
      .addCase(restoreWorkspace.pending, mutationPending)
      .addCase(createWorkspace.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        replaceWorkspace(state.items, action.payload);
      })
      .addCase(updateWorkspace.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        replaceWorkspace(state.items, action.payload);
      })
      .addCase(deleteWorkspace.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        if (state.includeDeleted) {
          const workspace = state.items.find(
            (item) => item.id === action.payload.id,
          );
          if (workspace) workspace.deletedAt = action.payload.deletedAt;
        } else {
          state.items = state.items.filter(
            (item) => item.id !== action.payload.id,
          );
        }
      })
      .addCase(restoreWorkspace.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        replaceWorkspace(state.items, action.payload);
      })
      .addMatcher(
        (action) =>
          [
            createWorkspace.rejected.type,
            updateWorkspace.rejected.type,
            deleteWorkspace.rejected.type,
            restoreWorkspace.rejected.type,
          ].includes(action.type),
        (state, action) => {
          state.mutationStatus = "failed";
          state.error = action.payload;
        },
      );
  },
});

function mutationPending(state) {
  state.mutationStatus = "loading";
  state.error = null;
}

export const { clearWorkspaceError, resetWorkspaces, setIncludeDeleted } =
  workspacesSlice.actions;
export default workspacesSlice.reducer;
