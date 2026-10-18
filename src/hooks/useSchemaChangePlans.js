import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { schemaChangeApi } from "@/services/api";
import { unwrapSchemaChangePlans } from "@/features/schemaChanges/schemaChangeWorkflow";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { liveMatchesApplication, liveTypeStartsWith } from "@/utils/liveEvents";

export function useSchemaChangePlans(applicationId, modelId) {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const mountedRef = useRef(true);
  const requestRef = useRef(0);
  const [plans, setPlans] = useState([]);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");

  useEffect(() => () => {
    mountedRef.current = false;
  }, []);

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!applicationId) return [];
    const requestId = ++requestRef.current;
    if (!silent) setStatus("loading");
    try {
      const response = await schemaChangeApi.list(
        language,
        token,
        applicationId,
        modelId,
      );
      const nextPlans = unwrapSchemaChangePlans(response);
      if (mountedRef.current && requestRef.current === requestId) {
        setPlans(nextPlans);
        setError("");
        setStatus("ready");
      }
      return nextPlans;
    } catch (requestError) {
      if (mountedRef.current && requestRef.current === requestId) {
        setError(requestError.message);
        setStatus("error");
      }
      return null;
    }
  }, [applicationId, language, modelId, token]);

  useEffect(() => {
    mountedRef.current = true;
    if (!applicationId) return undefined;
    const timer = window.setTimeout(() => refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [applicationId, refresh]);

  useLiveDomainEvent(
    (event) =>
      liveMatchesApplication(event, applicationId) &&
      liveTypeStartsWith(
        event,
        "schema-change.",
        "schema.change.",
        "builder.schema-change.",
        "builder.schema_change.",
        "builder.schema_change_plan.",
        "builder.field.",
      ),
    () => refresh({ silent: true }),
    250,
  );

  return { error, plans, refresh, status };
}
