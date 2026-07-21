import { Navigate, Route, Routes } from "react-router-dom";
import routes from "@/routes";
import { NotFound } from "@/pages/404";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function Auth() {
  useDocumentTitle();
  const pages = routes.find((route) => route.layout === "auth")?.pages ?? [];
  return (
    <div className="min-h-screen w-full">
      <Routes>
        <Route index element={<Navigate replace to="sign-in" />} />
        {pages.map((page) => (
          <Route
            element={page.element}
            key={page.path}
            path={page.path.replace(/^\//, "")}
          />
        ))}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}

export default Auth;
