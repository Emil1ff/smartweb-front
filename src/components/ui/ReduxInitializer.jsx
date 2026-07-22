import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  clearAuthenticatedSession,
  initializeAuth,
  replaceTokens,
} from "@/store/slices/authSlice";

export function ReduxInitializer({ children }) {
  const dispatch = useAppDispatch();
  const { isInitialized, loading } = useAppSelector((state) => state.auth);

  useEffect(() => {
    if (!isInitialized && !loading) dispatch(initializeAuth());
  }, [dispatch, isInitialized, loading]);

  useEffect(() => {
    const refreshed = (event) => dispatch(replaceTokens(event.detail));
    const expired = () => dispatch(clearAuthenticatedSession());
    window.addEventListener("smartweb:session-refreshed", refreshed);
    window.addEventListener("smartweb:session-expired", expired);
    return () => {
      window.removeEventListener("smartweb:session-refreshed", refreshed);
      window.removeEventListener("smartweb:session-expired", expired);
    };
  }, [dispatch]);

  return children;
}
