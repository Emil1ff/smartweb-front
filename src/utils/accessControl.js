export function isRootUser(user) {
  return Boolean(
    user?.roles?.some((role) => role.isRoot || role.code === "ROOT"),
  );
}

export function isPlatformAdmin(user) {
  // The platform Role table only ever holds the three seeded system roles
  // (ROOT, ADMIN, CUSTOMER) plus whatever custom roles Root creates in
  // Access Control. Every one of those, except CUSTOMER, is a Root-panel
  // role — so "platform admin" means "holds any non-Customer role", not
  // just the two hardcoded system codes. Hardcoding ROOT/ADMIN here meant a
  // freshly created custom role (e.g. "Dəstək") was recognized by neither
  // isRootUser nor this check, so a user moved onto it kept landing back in
  // the Customer/Studio panel instead of the Root panel.
  return Boolean(user?.roles?.some((role) => role.code !== "CUSTOMER"));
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
