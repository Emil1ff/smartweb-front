export function isRootUser(user) {
  return Boolean(
    user?.roles?.some((role) => role.isRoot || role.code === "ROOT"),
  );
}

export function isPlatformAdmin(user) {
  return Boolean(
    user?.roles?.some(
      (role) => role.isRoot || ["ROOT", "ADMIN"].includes(role.code),
    ),
  );
}

export function isCustomerUser(user) {
  return Boolean(user?.roles?.some((role) => role.code === "CUSTOMER"));
}

export function canAccessArea(user, area) {
  if (area === "admin") return isPlatformAdmin(user);
  if (area === "studio")
    return isRootUser(user) || isCustomerUser(user) || !isPlatformAdmin(user);
  return false;
}

export function hasMultiplePanels(user) {
  return canAccessArea(user, "admin") && canAccessArea(user, "studio");
}

export function hasPermission(user, required = []) {
  if (!required.length || isRootUser(user)) return true;
  const granted = new Set(user?.permissions ?? []);
  return required.every((permission) => granted.has(permission));
}

export function canOpenPage(user, page) {
  if (page.rootOnly && !isRootUser(user)) return false;
  return hasPermission(user, page.permissions);
}

export function getDefaultAuthenticatedPath(user) {
  return isPlatformAdmin(user) ? "/admin/home" : "/studio/home";
}
