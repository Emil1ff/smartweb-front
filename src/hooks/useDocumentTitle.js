import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const titles = {
  "/admin/home": "Admin icmalı",
  "/admin/audit": "Audit jurnalı",
  "/admin/access-control": "Rol və icazələr",
  "/admin/users": "İstifadəçilər",
  "/admin/workspaces": "Bütün iş sahələri",
  "/studio/home": "Owner Studio",
  "/studio/workspaces": "İş sahələrim",
  "/studio/security": "Hesab və təhlükəsizlik",
  "/studio/qr-login": "QR giriş təsdiqi",
};

export function useDocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = `${titles[pathname] ?? "SmartWeb"} · SmartWeb`;
  }, [pathname]);
}
