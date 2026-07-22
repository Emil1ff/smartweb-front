import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { authApi } from "@/services/api";
import { exchangeQrLogin, useAppDispatch } from "@/store/exports";
import routes from "@/routes";
import { getFirstActivePath } from "@/utils/getFirstActivePath";
import { clearAuthReturnPath } from "@/utils/authReturnPath";

export function useQrLogin(language, enabled = true, returnPath = null) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const pollTimer = useRef(null);
  const generation = useRef(0);
  const [qr, setQr] = useState({
    loading: true,
    data: null,
    status: "CREATED",
    error: null,
  });
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const start = useCallback(async () => {
    if (!enabled) return;
    const currentGeneration = ++generation.current;
    clearTimeout(pollTimer.current);
    setQr({ loading: true, data: null, status: "CREATED", error: null });
    try {
      const response = await authApi.createQr(language, {
        device: { platform: navigator.platform, deviceType: "desktop" },
      });
      if (currentGeneration !== generation.current) return;
      const data = response.data;
      setQr({ loading: false, data, status: "CREATED", error: null });
      async function poll() {
        if (currentGeneration !== generation.current) return;
        try {
          const statusResponse = await authApi.qrStatus(
            language,
            data.challengeId,
            data.browserSecret,
          );
          const status = statusResponse.data.status;
          setQr((current) => ({ ...current, status }));
          if (status === "APPROVED") {
            const session = await dispatch(
              exchangeQrLogin({
                challengeId: data.challengeId,
                browserSecret: data.browserSecret,
              }),
            ).unwrap();
            const destination = returnPath ?? getFirstActivePath(routes, session.user);
            clearAuthReturnPath();
            navigate(destination, { replace: true });
            return;
          }
          if (!["DENIED", "EXPIRED"].includes(status))
            pollTimer.current = setTimeout(poll, data.pollAfterMs ?? 1500);
        } catch (error) {
          if (currentGeneration === generation.current)
            setQr((current) => ({
              ...current,
              status: "EXPIRED",
              error: error.message,
            }));
        }
      }
      pollTimer.current = setTimeout(poll, data.pollAfterMs ?? 1500);
    } catch (error) {
      if (currentGeneration === generation.current)
        setQr({
          loading: false,
          data: null,
          status: "EXPIRED",
          error: error.message,
        });
    }
  }, [dispatch, enabled, language, navigate, returnPath]);

  useEffect(() => {
    if (enabled) start();
    else {
      generation.current += 1;
      clearTimeout(pollTimer.current);
    }
    return () => {
      generation.current += 1;
      clearTimeout(pollTimer.current);
    };
  }, [enabled, start]);

  const expiresAt = qr.data?.expiresAt;
  useEffect(() => {
    if (!enabled || !expiresAt) return undefined;
    const update = () =>
      setRemainingSeconds(
        Math.max(
          0,
          Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000),
        ),
      );
    update();
    const interval = setInterval(update, 1000);
    const refresh = setTimeout(
      start,
      Math.max(new Date(expiresAt).getTime() - Date.now(), 0) + 250,
    );
    return () => {
      clearInterval(interval);
      clearTimeout(refresh);
    };
  }, [enabled, expiresAt, start]);

  return { qr, remainingSeconds, refresh: start };
}
