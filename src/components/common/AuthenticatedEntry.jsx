import { useSelector } from "react-redux";
import { Navigate } from "react-router-dom";
import { getDefaultAuthenticatedPath } from "@/utils/accessControl";

export function AuthenticatedEntry() {
  const user = useSelector((state) => state.auth.user);
  return <Navigate replace to={getDefaultAuthenticatedPath(user)} />;
}
