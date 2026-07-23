import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { applicationAccessApi, authApi } from "@/services/api";
import { refreshSession } from "@/services/http";
import {
  clearSession,
  clearTwoFactorChallenge,
  loadSession,
  loadTwoFactorChallenge,
  saveSession,
  saveTwoFactorChallenge,
} from "./utils/sessionStorage";

async function resolveUser(language, tokens) {
  const response = await authApi.me(language, tokens.accessToken);
  return { tokens, user: response.data.user };
}

export const initializeAuth = createAsyncThunk(
  "auth/initialize",
  async (_, { getState, rejectWithValue }) => {
    const language = getState().ui.language;
    const tokens = loadSession();
    if (!tokens?.accessToken) return null;
    try {
      return await resolveUser(language, tokens);
    } catch (error) {
      if (error.status !== 401 || !tokens.refreshToken) {
        clearSession();
        return rejectWithValue(error.message);
      }
      try {
        const refreshedTokens = await refreshSession(language);
        if (!refreshedTokens)
          throw new Error("Sessiya yenilənə bilmədi.", { cause: error });
        return await resolveUser(language, refreshedTokens);
      } catch (refreshError) {
        clearSession();
        return rejectWithValue(refreshError.message);
      }
    }
  },
);

export const loginUser = createAsyncThunk(
  "auth/login",
  async ({ identifier, password }, { getState, rejectWithValue }) => {
    try {
      const language = getState().ui.language;
      const response = await authApi.login(language, {
        identifier,
        password,
        device: { platform: navigator.platform, deviceType: "desktop" },
      });
      if (response.data.requiresTwoFactor) {
        const challenge = {
          challengeToken: response.data.challengeToken,
          expiresIn: response.data.expiresIn,
        };
        saveTwoFactorChallenge(challenge);
        return { requiresTwoFactor: true, challenge };
      }
      saveSession(response.data.tokens);
      clearTwoFactorChallenge();
      return await resolveUser(language, response.data.tokens);
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
);

export const registerUser = createAsyncThunk(
  "auth/register",
  async (body, { getState, rejectWithValue }) => {
    try {
      const language = getState().ui.language;
      const response = await authApi.register(language, body);
      saveSession(response.data.tokens);
      return await resolveUser(language, response.data.tokens);
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
);

export const registerApplicationUser = createAsyncThunk(
  "auth/registerApplication",
  async ({ applicationId, body }, { getState, rejectWithValue }) => {
    try {
      const language = getState().ui.language;
      const response = await applicationAccessApi.register(language, applicationId, body);
      saveSession(response.data.tokens);
      const session = await resolveUser(language, response.data.tokens);
      return { ...session, membership: response.data.membership, verificationRequired: response.data.verificationRequired };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
);

export const verifyTwoFactorLogin = createAsyncThunk(
  "auth/verifyTwoFactor",
  async (code, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      const challenge =
        state.auth.twoFactorChallenge ?? loadTwoFactorChallenge();
      if (!challenge?.challengeToken)
        throw new Error("2FA giriş sorğusu tapılmadı.");
      const response = await authApi.verifyTwoFactorLogin(state.ui.language, {
        challengeToken: challenge.challengeToken,
        code,
      });
      saveSession(response.data.tokens);
      clearTwoFactorChallenge();
      return await resolveUser(state.ui.language, response.data.tokens);
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
);

export const exchangeGoogleLogin = createAsyncThunk(
  "auth/exchangeGoogle",
  async (ticket, { getState, rejectWithValue }) => {
    try {
      const language = getState().ui.language;
      const response = await authApi.exchangeGoogle(language, ticket);
      saveSession(response.data.tokens);
      return await resolveUser(language, response.data.tokens);
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
);

export const exchangeQrLogin = createAsyncThunk(
  "auth/exchangeQr",
  async ({ challengeId, browserSecret }, { getState, rejectWithValue }) => {
    try {
      const language = getState().ui.language;
      const response = await authApi.exchangeQr(language, {
        challengeId,
        browserSecret,
      });
      saveSession(response.data.tokens);
      clearTwoFactorChallenge();
      return await resolveUser(language, response.data.tokens);
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
);

export const logoutUser = createAsyncThunk(
  "auth/logout",
  async (_, { getState }) => {
    const state = getState();
    try {
      if (state.auth.tokens?.accessToken) {
        await authApi.logout(
          state.ui.language,
          state.auth.tokens.accessToken,
          state.auth.tokens.refreshToken,
        );
      }
    } finally {
      clearSession();
      clearTwoFactorChallenge();
    }
  },
);

const authSlice = createSlice({
  name: "auth",
  initialState: {
    user: null,
    tokens: loadSession(),
    twoFactorChallenge: loadTwoFactorChallenge(),
    loading: false,
    isInitialized: false,
    error: null,
  },
  reducers: {
    clearError(state) {
      state.error = null;
    },
    clearTwoFactor(state) {
      state.twoFactorChallenge = null;
      clearTwoFactorChallenge();
    },
    replaceUser(state, action) {
      state.user = action.payload;
    },
    replaceTokens(state, action) {
      state.tokens = action.payload;
    },
    clearAuthenticatedSession(state) {
      state.user = null;
      state.tokens = null;
      clearSession();
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(initializeAuth.pending, (state) => {
        state.loading = true;
      })
      .addCase(initializeAuth.fulfilled, sessionFulfilled)
      .addCase(initializeAuth.rejected, sessionRejected)
      .addCase(loginUser.pending, requestPending)
      .addCase(loginUser.fulfilled, (state, action) => {
        if (action.payload?.requiresTwoFactor) {
          state.loading = false;
          state.twoFactorChallenge = action.payload.challenge;
          state.error = null;
          return;
        }
        sessionFulfilled(state, action);
      })
      .addCase(loginUser.rejected, sessionRejected)
      .addCase(registerUser.pending, requestPending)
      .addCase(registerUser.fulfilled, sessionFulfilled)
      .addCase(registerUser.rejected, sessionRejected)
      .addCase(registerApplicationUser.pending, requestPending)
      .addCase(registerApplicationUser.fulfilled, sessionFulfilled)
      .addCase(registerApplicationUser.rejected, sessionRejected)
      .addCase(verifyTwoFactorLogin.pending, requestPending)
      .addCase(verifyTwoFactorLogin.fulfilled, sessionFulfilled)
      .addCase(verifyTwoFactorLogin.rejected, requestRejected)
      .addCase(exchangeGoogleLogin.pending, requestPending)
      .addCase(exchangeGoogleLogin.fulfilled, sessionFulfilled)
      .addCase(exchangeGoogleLogin.rejected, sessionRejected)
      .addCase(exchangeQrLogin.pending, requestPending)
      .addCase(exchangeQrLogin.fulfilled, sessionFulfilled)
      .addCase(exchangeQrLogin.rejected, sessionRejected)
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.tokens = null;
        state.loading = false;
        state.error = null;
        state.isInitialized = true;
      });
  },
});

function requestPending(state) {
  state.loading = true;
  state.error = null;
}
function sessionFulfilled(state, action) {
  state.loading = false;
  state.isInitialized = true;
  state.user = action.payload?.user ?? null;
  state.tokens = action.payload?.tokens ?? null;
  state.twoFactorChallenge = null;
  state.error = null;
}
function requestRejected(state, action) {
  state.loading = false;
  state.error = action.payload ?? "Sorğu tamamlanmadı.";
}
function sessionRejected(state, action) {
  state.loading = false;
  state.isInitialized = true;
  state.user = null;
  state.tokens = null;
  state.error = action.payload ?? "Giriş tamamlanmadı.";
}

export const {
  clearAuthenticatedSession,
  clearError,
  clearTwoFactor,
  replaceTokens,
  replaceUser,
} = authSlice.actions;
export const selectUser = (state) => state.auth.user;
export const selectIsAuthenticated = (state) => Boolean(state.auth.user);
export const selectAuthLoading = (state) => state.auth.loading;
export const selectIsInitialized = (state) => state.auth.isInitialized;
export const selectAuthError = (state) => state.auth.error;
export const selectTwoFactorChallenge = (state) =>
  state.auth.twoFactorChallenge;
export default authSlice.reducer;
