import { createSlice } from "@reduxjs/toolkit";

const liveSlice = createSlice({
  name: "live",
  initialState: {
    status: "idle",
    lastEvent: null,
    lastConnectedAt: null,
    error: null,
  },
  reducers: {
    liveConnecting(state) {
      state.status = "connecting";
      state.error = null;
    },
    liveConnected(state) {
      state.status = "connected";
      state.lastConnectedAt = new Date().toISOString();
      state.error = null;
    },
    liveDisconnected(state) {
      state.status = "disconnected";
    },
    liveFailed(state, action) {
      state.status = "failed";
      state.error = action.payload ?? "Canlı bağlantı qurulmadı.";
    },
    liveEventReceived(state, action) {
      state.lastEvent = action.payload;
    },
    resetLiveState() {
      return liveSlice.getInitialState();
    },
  },
});

export const {
  liveConnected,
  liveConnecting,
  liveDisconnected,
  liveEventReceived,
  liveFailed,
  resetLiveState,
} = liveSlice.actions;
export default liveSlice.reducer;
