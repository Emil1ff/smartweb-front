import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  clearError,
  loginUser,
  logoutUser,
  selectAuthError,
  selectAuthLoading,
  selectIsAuthenticated,
  selectIsInitialized,
  selectUser,
} from "@/store/slices/authSlice";

export function useAuth() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const loading = useAppSelector(selectAuthLoading);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const isInitialized = useAppSelector(selectIsInitialized);
  const error = useAppSelector(selectAuthError);

  async function login(identifier, password) {
    const result = await dispatch(loginUser({ identifier, password }));
    return loginUser.fulfilled.match(result)
      ? {
          success: true,
          user: result.payload.user,
          requiresTwoFactor: result.payload.requiresTwoFactor,
        }
      : { success: false, message: result.payload ?? "Giriş tamamlanmadı." };
  }

  return {
    user,
    loading,
    error,
    isAuthenticated,
    isInitialized,
    login,
    logout: () => dispatch(logoutUser()),
    clearError: () => dispatch(clearError()),
  };
}
