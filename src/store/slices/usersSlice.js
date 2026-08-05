import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { http } from "@/services/api";

function context(getState) {
  const state = getState();
  return { language: state.ui.language, token: state.auth.tokens?.accessToken };
}

function rejected(error, rejectWithValue) {
  return rejectWithValue({
    code: error.code,
    status: error.status,
    message: error.message,
  });
}

export const fetchUsers = createAsyncThunk(
  "users/fetch",
  async (filters = {}, { getState, rejectWithValue, signal }) => {
    const { language, token } = context(getState);
    const query = new URLSearchParams({
      limit: String(filters.limit ?? 20),
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    if (filters.cursor) query.set("cursor", filters.cursor);
    if (filters.search) query.set("search", filters.search);
    if (filters.status) query.set("status", filters.status);
    if (filters.includeDeleted) query.set("includeDeleted", "true");
    try {
      const response = await http(`/${language}/users?${query}`, {
        token,
        signal,
      });
      return { ...response.data, filters };
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

export const createUser = createAsyncThunk(
  "users/create",
  async (input, { getState, rejectWithValue }) => {
    const { language, token } = context(getState);
    try {
      const response = await http(`/${language}/users`, {
        method: "POST",
        token,
        body: input,
      });
      return response.data.user;
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

export const runUserAction = createAsyncThunk(
  "users/action",
  async ({ id, action, body }, { getState, rejectWithValue }) => {
    const { language, token } = context(getState);
    try {
      return await http(`/${language}/users/${id}/${action}`, {
        method: "POST",
        token,
        body,
      });
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

export const deleteUser = createAsyncThunk(
  "users/delete",
  async (id, { getState, rejectWithValue }) => {
    const { language, token } = context(getState);
    try {
      return await http(`/${language}/users/${id}`, {
        method: "DELETE",
        token,
      });
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

export const replaceUserRoles = createAsyncThunk(
  "users/roles",
  async ({ id, roleIds }, { getState, rejectWithValue }) => {
    const { language, token } = context(getState);
    try {
      return await http(`/${language}/users/${id}/roles`, {
        method: "PUT",
        token,
        body: { roleIds },
      });
    } catch (error) {
      return rejected(error, rejectWithValue);
    }
  },
);

const mutations = [createUser, runUserAction, deleteUser, replaceUserRoles];
const usersSlice = createSlice({
  name: "users",
  initialState: {
    items: [],
    pagination: null,
    filters: {},
    status: "idle",
    mutationStatus: "idle",
    error: null,
  },
  reducers: {
    resetUsers: () => ({
      items: [],
      pagination: null,
      filters: {},
      status: "idle",
      mutationStatus: "idle",
      error: null,
    }),
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUsers.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.items = action.payload.users;
        state.pagination = action.payload.pagination;
        state.filters = action.payload.filters;
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })
      .addMatcher(
        (action) =>
          mutations.some((thunk) => action.type === thunk.pending.type),
        (state) => {
          state.mutationStatus = "loading";
          state.error = null;
        },
      )
      .addMatcher(
        (action) =>
          mutations.some((thunk) => action.type === thunk.fulfilled.type),
        (state) => {
          state.mutationStatus = "succeeded";
        },
      )
      .addMatcher(
        (action) =>
          mutations.some((thunk) => action.type === thunk.rejected.type),
        (state, action) => {
          state.mutationStatus = "failed";
          state.error = action.payload;
        },
      );
  },
});

export const { resetUsers } = usersSlice.actions;
export default usersSlice.reducer;
