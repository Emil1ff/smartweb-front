import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { authApi } from "@/services/api";
import { createLiveSocket } from "@/services/liveSocket";
import { initializeAuth, replaceUser } from "@/store/slices/authSlice";
import {
  fetchModules,
  fetchPermissions,
  fetchRoles,
} from "@/store/slices/iamSlice";
import {
  liveConnected,
  liveConnecting,
  liveDisconnected,
  liveEventReceived,
  liveFailed,
  resetLiveState,
} from "@/store/slices/liveSlice";
import { fetchUsers } from "@/store/slices/usersSlice";
import { fetchWorkspaces } from "@/store/slices/workspacesSlice";
import { fetchNotifications } from "@/store/slices/notificationsSlice";

export function LiveUpdates({ area }) {
  const dispatch = useDispatch();
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const user = useSelector((state) => state.auth.user);
  const language = useSelector((state) => state.ui.language);
  const userFilters = useSelector((state) => state.users.filters);
  const includeDeleted = useSelector(
    (state) => state.workspaces.includeDeleted,
  );
  const runtime = useRef({ language, userFilters, includeDeleted });
  const userId = user?.id;

  useEffect(() => {
    runtime.current = { language, userFilters, includeDeleted };
  }, [includeDeleted, language, userFilters]);

  useEffect(() => {
    if (!token || !userId) return undefined;
    const socket = createLiveSocket(token);
    const seen = new Set();
    let refreshTimer;
    const connectTimer = setTimeout(() => socket.connect(), 80);
    let pending = {
      users: false,
      iam: false,
      workspaces: false,
      me: false,
      notifications: false,
    };
    dispatch(liveConnecting());

    const flush = async () => {
      const work = pending;
      pending = {
        users: false,
        iam: false,
        workspaces: false,
        me: false,
        notifications: false,
      };
      const current = runtime.current;
      if (work.users && area === "admin")
        dispatch(fetchUsers(current.userFilters));
      if (work.iam && area === "admin") {
        dispatch(fetchRoles());
        dispatch(fetchModules());
        dispatch(fetchPermissions());
      }
      if (work.workspaces) dispatch(fetchWorkspaces(current.includeDeleted));
      if (work.notifications) dispatch(fetchNotifications());
      if (work.me) {
        try {
          const response = await authApi.me(current.language, token);
          dispatch(replaceUser(response.data.user));
        } catch {
          // HTTP auth refresh/expiry flow remains the source of truth.
        }
      }
    };
    const schedule = () => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => void flush(), 180);
    };
    const domainEvent = (event) => {
      if (!event?.id || seen.has(event.id)) return;
      seen.add(event.id);
      if (seen.size > 250) seen.delete(seen.values().next().value);
      dispatch(liveEventReceived(event));
      const type = event.type ?? "";
      pending.users ||= type.startsWith("iam.user.");
      pending.iam ||=
        type.startsWith("iam.role.") ||
        type.startsWith("iam.module.") ||
        type.startsWith("iam.permission.");
      pending.workspaces ||= type.startsWith("platform.workspace.");
      pending.notifications ||= type.startsWith("platform.notification.");
      pending.me ||=
        event.aggregateType === "User" && event.aggregateId === userId;
      window.dispatchEvent(
        new CustomEvent("smartweb:domain-event", { detail: event }),
      );
      schedule();
    };

    socket.on("connect", () => dispatch(liveConnected()));
    socket.on("disconnect", (reason) => {
      dispatch(liveDisconnected());
      if (reason === "io server disconnect") dispatch(initializeAuth());
    });
    socket.on("connect_error", (error) => dispatch(liveFailed(error.message)));
    socket.on("live:error", ({ code }) => {
      dispatch(liveFailed(code));
      dispatch(initializeAuth());
    });
    socket.on("domain:event", domainEvent);

    return () => {
      clearTimeout(connectTimer);
      clearTimeout(refreshTimer);
      socket.removeAllListeners();
      socket.disconnect();
      dispatch(resetLiveState());
    };
  }, [area, dispatch, token, userId]);

  return null;
}
