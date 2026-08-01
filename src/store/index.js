import { configureStore } from "@reduxjs/toolkit";
import i18n from "@/i18n/i18n";
import authReducer from "./slices/authSlice";
import iamReducer from "./slices/iamSlice";
import uiReducer from "./slices/uiSlice";
import usersReducer from "./slices/usersSlice";
import workspacesReducer from "./slices/workspacesSlice";
import liveReducer from "./slices/liveSlice";
import runtimeReducer from "./slices/runtimeSlice";
import notificationsReducer from "./slices/notificationsSlice";
import applicationsReducer from "./slices/applicationsSlice";
import builderReducer from "./slices/builderSlice";
import applicationResourcesReducer from "./slices/applicationResourcesSlice";
import landingReducer from "./slices/landingSlice";
import capabilitiesReducer from "./slices/capabilitiesSlice";
import platformDashboardReducer from "./slices/platformDashboardSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    ui: uiReducer,
    workspaces: workspacesReducer,
    users: usersReducer,
    iam: iamReducer,
    live: liveReducer,
    runtime: runtimeReducer,
    notifications: notificationsReducer,
    applications: applicationsReducer,
    builder: builderReducer,
    applicationResources: applicationResourcesReducer,
    landing: landingReducer,
    capabilities: capabilitiesReducer,
    platformDashboard: platformDashboardReducer,
  },
});

store.subscribe(() => {
  const { language, theme } = store.getState().ui;
  localStorage.setItem("smartweb.language", language);
  localStorage.setItem("smartweb.theme", theme);
  document.documentElement.classList.toggle("dark", theme === "dark");
  if (i18n.language !== language) i18n.changeLanguage(language);
});

document.documentElement.classList.toggle(
  "dark",
  store.getState().ui.theme === "dark",
);
