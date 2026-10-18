import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { applicationAccessApi, authApi } from "@/services/api";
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
  return { tokens: loadSession() ?? tokens, user: response.data.user };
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
      const recoverable = !isDefinitiveSessionFailure(error);
      if (!recoverable) clearSession();
      return rejectWithValue({
        message: error.message ?? "Sessiyanı yoxlamaq mümkün olmadı.",
        recoverable,
        ...(recoverable ? { tokens: loadSession() ?? tokens } : {}),
      });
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
    const session = loadSession();
    try {
      if (session?.accessToken) {
        await authApi.logout(
          state.ui.language,
          session.accessToken,
          session.refreshToken,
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
    sessionRecoveryRequired: false,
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
      state.sessionRecoveryRequired = false;
    },
    replaceTokens(state, action) {
      state.tokens = action.payload;
      state.sessionRecoveryRequired = false;
    },
    clearAuthenticatedSession(state) {
      state.user = null;
      state.tokens = null;
      state.twoFactorChallenge = null;
      state.sessionRecoveryRequired = false;
      clearSession();
      clearTwoFactorChallenge();
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(initializeAuth.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(initializeAuth.fulfilled, sessionFulfilled)
      .addCase(initializeAuth.rejected, sessionInitializationRejected)
      .addCase(loginUser.pending, requestPending)
      .addCase(loginUser.fulfilled, sessionOrChallengeFulfilled)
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
      .addCase(exchangeGoogleLogin.fulfilled, sessionOrChallengeFulfilled)
      .addCase(exchangeGoogleLogin.rejected, sessionRejected)
      .addCase(exchangeQrLogin.pending, requestPending)
      .addCase(exchangeQrLogin.fulfilled, sessionFulfilled)
      .addCase(exchangeQrLogin.rejected, sessionRejected)
      .addCase(logoutUser.pending, sessionCleared)
      .addCase(logoutUser.fulfilled, sessionCleared)
      .addCase(logoutUser.rejected, sessionCleared);
  },
});

function requestPending(state) {
  state.loading = true;
  state.error = null;
}
function sessionOrChallengeFulfilled(state, action) {
  if (action.payload?.requiresTwoFactor) {
    state.loading = false;
    state.twoFactorChallenge = action.payload.challenge;
    state.error = null;
    return;
  }
  sessionFulfilled(state, action);
}
function sessionFulfilled(state, action) {
  state.loading = false;
  state.isInitialized = true;
  state.user = action.payload?.user ?? null;
  state.tokens = action.payload?.tokens ?? null;
  state.twoFactorChallenge = null;
  state.error = null;
  state.sessionRecoveryRequired = false;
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
  state.sessionRecoveryRequired = false;
  state.error = action.payload ?? "Giriş tamamlanmadı.";
}

function sessionCleared(state) {
  state.user = null;
  state.tokens = null;
  state.twoFactorChallenge = null;
  state.loading = false;
  state.error = null;
  state.isInitialized = true;
  state.sessionRecoveryRequired = false;
}

function sessionInitializationRejected(state, action) {
  const payload = action.payload;
  const recoverable = Boolean(payload?.recoverable);
  state.loading = false;
  state.isInitialized = true;
  state.error =
    payload?.message ??
    (typeof payload === "string" ? payload : "Sessiyanı yoxlamaq mümkün olmadı.");
  state.sessionRecoveryRequired = recoverable;

  if (recoverable) {
    state.tokens = payload?.tokens ?? state.tokens;
    return;
  }

  state.user = null;
  state.tokens = null;
}

function isDefinitiveSessionFailure(error) {
  return error?.code === "AUTH_SESSION_EXPIRED" || error?.status === 401;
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
export const selectSessionRecoveryRequired = (state) =>
  state.auth.sessionRecoveryRequired;
export const selectAuthError = (state) => state.auth.error;
export const selectTwoFactorChallenge = (state) =>
  state.auth.twoFactorChallenge;
export default authSlice.reducer;
