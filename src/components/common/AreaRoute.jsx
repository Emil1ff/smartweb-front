import { Navigate, Outlet } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  canAccessArea,
  getDefaultAuthenticatedPath,
} from "@/utils/accessControl";

export function AreaRoute({ area, children }) {
  const user = useSelector((state) => state.auth.user);
  const allowed = canAccessArea(user, area);

  if (!allowed)
    return <Navigate replace to={getDefaultAuthenticatedPath(user)} />;
  return children ?? <Outlet />;
}
