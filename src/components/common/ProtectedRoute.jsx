import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { PageState } from "@/components/ui/PageState";
import { initializeAuth } from "@/store/slices/authSlice";

export function ProtectedRoute({ children }) {
  const dispatch = useDispatch();
  const location = useLocation();
  const {
    user,
    tokens,
    loading,
    isInitialized,
    error,
    sessionRecoveryRequired,
  } = useSelector((state) => state.auth);

  useEffect(() => {
    if (!isInitialized && !loading) dispatch(initializeAuth());
  }, [dispatch, isInitialized, loading]);

  if (!isInitialized || loading) {
    return (
      <main className="grid min-h-screen place-items-center p-6">
        <PageState type="loading" title="Sessiya yoxlanılır" />
      </main>
    );
  }
  if (!user && tokens?.accessToken && sessionRecoveryRequired) {
    return (
      <main className="grid min-h-screen place-items-center p-6">
        <PageState
          actionLabel="Yenidən yoxla"
          description={
            error ??
            "Sessiyanız saxlanılıb. Serverlə əlaqə bərpa olunduqda yenidən yoxlayın."
          }
          onAction={() => dispatch(initializeAuth())}
          title="Serverlə əlaqə qurulmadı"
          type="error"
        />
      </main>
    );
  }
  if (!user)
    return <Navigate replace state={{ from: location }} to="/auth/sign-in" />;
  return children ?? <Outlet />;
}
