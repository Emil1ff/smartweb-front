import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  clearAuthenticatedSession,
  initializeAuth,
  replaceTokens,
} from "@/store/slices/authSlice";
import {
  loadSession,
  SESSION_KEY,
} from "@/store/slices/utils/sessionStorage";

export function ReduxInitializer({ children }) {
  const dispatch = useAppDispatch();
  const { isInitialized, loading } = useAppSelector((state) => state.auth);

  useEffect(() => {
    if (!isInitialized && !loading) dispatch(initializeAuth());
  }, [dispatch, isInitialized, loading]);

  useEffect(() => {
    const refreshed = (event) => dispatch(replaceTokens(event.detail));
    const expired = () => dispatch(clearAuthenticatedSession());
    const storageChanged = (event) => {
      if (event.key !== SESSION_KEY) return;
      const session = loadSession();
      if (session) dispatch(replaceTokens(session));
      else dispatch(clearAuthenticatedSession());
    };
    window.addEventListener("smartweb:session-refreshed", refreshed);
    window.addEventListener("smartweb:session-expired", expired);
    window.addEventListener("storage", storageChanged);
    return () => {
      window.removeEventListener("smartweb:session-refreshed", refreshed);
      window.removeEventListener("smartweb:session-expired", expired);
      window.removeEventListener("storage", storageChanged);
    };
  }, [dispatch]);

  return children;
}
