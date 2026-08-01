import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { platformApi } from "@/services/api";

export const fetchPlatformDashboard = createAsyncThunk(
  "platformDashboard/fetch",
  async (_, { getState, rejectWithValue, signal }) => {
    try {
      const state = getState();
      const response = await platformApi.dashboard(
        state.ui.language,
        state.auth.tokens?.accessToken,
        signal,
      );
      return response.data;
    } catch (error) {
      return rejectWithValue({
        code: error.code,
        status: error.status,
        message: error.message,
      });
    }
  },
);

const initialState = { data: null, status: "idle", error: null };

const slice = createSlice({
  name: "platformDashboard",
  initialState,
  reducers: {},
  extraReducers: (builder) =>
    builder
      .addCase(fetchPlatformDashboard.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchPlatformDashboard.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.data = action.payload;
      })
      .addCase(fetchPlatformDashboard.rejected, (state, action) => {
        if (action.meta.aborted) return;
        state.status = "failed";
        state.error = action.payload;
      }),
});

export default slice.reducer;
