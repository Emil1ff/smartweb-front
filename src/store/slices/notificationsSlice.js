import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { notificationApi } from "@/services/api";

function context(getState) {
  const state = getState();
  return { language: state.ui.language, token: state.auth.tokens?.accessToken };
}

function reject(error, rejectWithValue) {
  return rejectWithValue({
    code: error.code,
    status: error.status,
    message: error.message,
  });
}

export const fetchNotifications = createAsyncThunk(
  "notifications/fetch",
  async (options = {}, { getState, rejectWithValue, signal }) => {
    try {
      const { language, token } = context(getState);
      return (
        await notificationApi.list(language, token, { ...options, signal })
      ).data;
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

export const markNotificationRead = createAsyncThunk(
  "notifications/markRead",
  async (id, { getState, rejectWithValue }) => {
    try {
      const { language, token } = context(getState);
      return (await notificationApi.markRead(language, token, id)).data
        .notification;
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

export const markAllNotificationsRead = createAsyncThunk(
  "notifications/markAllRead",
  async (_, { getState, rejectWithValue }) => {
    try {
      const { language, token } = context(getState);
      return (await notificationApi.markAllRead(language, token)).data;
    } catch (error) {
      return reject(error, rejectWithValue);
    }
  },
);

const notificationsSlice = createSlice({
  name: "notifications",
  initialState: { items: [], unreadCount: 0, status: "idle", error: null },
  reducers: {
    resetNotifications: () => ({
      items: [],
      unreadCount: 0,
      status: "idle",
      error: null,
    }),
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.items = action.payload.notifications;
        state.unreadCount = action.payload.unreadCount;
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })
      .addCase(markNotificationRead.fulfilled, (state, action) => {
        const index = state.items.findIndex(
          (item) => item.id === action.payload.id,
        );
        if (index >= 0 && !state.items[index].readAt) {
          state.items[index].readAt = action.payload.readAt;
          state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
      })
      .addCase(markAllNotificationsRead.fulfilled, (state) => {
        const now = new Date().toISOString();
        state.items.forEach((item) => {
          item.readAt ||= now;
        });
        state.unreadCount = 0;
      });
  },
});

export const { resetNotifications } = notificationsSlice.actions;
export default notificationsSlice.reducer;
