import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { previewPublishAllowed } from "@/features/applicationLifecycle/applicationLifecyclePolicy";
import { applicationsApi } from "@/services/api";

const EMPTY_AUTHORITY = Object.freeze({
  applicationId: null,
  application: null,
  language: null,
  accessToken: null,
  status: "idle",
});

export function usePreviewApplicationAuthority({ applicationId, enabled }) {
  const language = useSelector((state) => state.ui.language);
  const accessToken = useSelector((state) => state.auth.tokens?.accessToken);
  const [authority, setAuthority] = useState(EMPTY_AUTHORITY);
  const requestEnabled =
    enabled === true &&
    typeof applicationId === "string" &&
    applicationId.length > 0 &&
    typeof accessToken === "string" &&
    accessToken.length > 0;
  const scopeMatches =
    requestEnabled &&
    authority.applicationId === applicationId &&
    authority.language === language &&
    authority.accessToken === accessToken;
  const status = requestEnabled
    ? scopeMatches
      ? authority.status
      : "loading"
    : "idle";
  const application =
    scopeMatches && status === "succeeded" ? authority.application : null;

  useEffect(() => {
    if (!requestEnabled) return undefined;
    const controller = new AbortController();
    const requestScope = { applicationId, language, accessToken };
    applicationsApi
      .get(language, accessToken, applicationId, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        setAuthority({
          ...requestScope,
          application: response.data.application,
          status: "succeeded",
        });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setAuthority({
          ...requestScope,
          application: null,
          status: "failed",
        });
      });
    return () => controller.abort();
  }, [accessToken, applicationId, language, requestEnabled]);

  return {
    application,
    status,
    canPublish: previewPublishAllowed({
      enabled,
      authenticated: Boolean(accessToken),
      applicationId,
      authorityApplicationId: scopeMatches ? authority.applicationId : null,
      authorityStatus: status,
      authorityApplication: application,
    }),
  };
}
