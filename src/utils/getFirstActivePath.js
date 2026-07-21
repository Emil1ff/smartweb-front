import {
  canOpenPage,
  getDefaultAuthenticatedPath,
  isPlatformAdmin,
} from "./accessControl";

export function getFirstActivePath(routes, user) {
  const layout = isPlatformAdmin(user) ? "admin" : "studio";
  const group = routes.find((route) => route.layout === layout);
  const page = group?.pages.find((item) => canOpenPage(user, item));
  return page
    ? `${group.basePath}${page.path}`
    : getDefaultAuthenticatedPath(user);
}
