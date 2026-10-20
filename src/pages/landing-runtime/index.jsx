import { ArrowLeft, Eye, Rocket, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import { LandingRenderer } from "@/features/landing/LandingRenderer";
import { safeLandingImage } from "@/features/landing/landingComponents";
import { landingApi } from "@/services/api";
import ApplicationAuthGate from "@/pages/runtime/components/ApplicationAuthGate";
import {
  createLandingRuntimeRequestKey,
  loadHostedLanding,
  loadLandingPreview,
  loadPublishedLanding,
  resetLandingRuntime,
} from "@/store/slices/landingSlice";
import {
  bootstrapBuilder,
  publishApplication,
} from "@/store/slices/builderSlice";
import {
  classifyApplicationLifecycleError,
  lifecycleEventMatchesApplication,
  retainLifecycleApplicationScope,
} from "@/features/applicationLifecycle/applicationLifecyclePolicy";
import { LiveUpdates } from "@/components/live/LiveUpdates";
import { usePreviewApplicationAuthority } from "@/hooks/usePreviewApplicationAuthority";

const EMPTY_LANDING_RUNTIME = Object.freeze({ status: "idle" });

export function LandingPreviewRuntimePage() {
  const { lang, previewToken, pageSlug } = useParams();
  return (
    <>
      <LiveUpdates area="runtime" />
      <LandingRuntime
        mode="preview"
        pageSlug={pageSlug}
        previewToken={previewToken}
        routeLanguage={lang}
      />
    </>
  );
}

export function LandingPublishedRuntimePage({
  applicationId: explicitApplicationId,
  publicSiteSlug: explicitPublicSiteSlug,
} = {}) {
  const params = useParams();
  const applicationId = explicitApplicationId ?? params.applicationId;
  const publicSiteSlug = explicitPublicSiteSlug ?? params.siteSlug;
  return (
    <>
      <LiveUpdates area="runtime" />
      <LandingRuntime
        applicationId={applicationId}
        mode="published"
        pageSlug={params.pageSlug}
        publicSiteSlug={publicSiteSlug}
      />
    </>
  );
}

export function LandingPublishedAccessGate({
  applicationId: explicitApplicationId,
  publicSiteSlug,
} = {}) {
  const { t } = useTranslation();
  const { applicationId: routeApplicationId } = useParams();
  const applicationId = explicitApplicationId ?? routeApplicationId;
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const requestKey = `${language}:${applicationId}:${token ? "token" : "anonymous"}`;
  const [resolution, setResolution] = useState({
    key: null,
    status: "checking",
    message: "",
  });
  const access =
    resolution.key === requestKey ? resolution.status : "checking";
  const accessMessage =
    resolution.key === requestKey ? resolution.message : "";

  useEffect(() => {
    let active = true;
    landingApi
      .publishedBootstrap(language, token, applicationId)
      .then(() => {
        if (active)
          setResolution({ key: requestKey, status: "open", message: "" });
      })
      .catch((error) => {
        if (!active) return;
        const code = error.code ?? "";
        const lifecycle = classifyApplicationLifecycleError(error);
        if (lifecycle.terminal) {
          setResolution({
            key: requestKey,
            status: "unavailable",
            message: t(lifecycle.publicMessageKey),
          });
          return;
        }
        if (lifecycle.membershipRequired) {
          setResolution({
            key: requestKey,
            status: "membership",
            message: "",
          });
          return;
        }
        if (
          [
            "LANDING_NOT_PUBLISHED",
            "LANDING_NOT_ENABLED",
            "LANDING_RUNTIME_NOT_FOUND",
          ].includes(code) ||
          error.status === 404
        ) {
          setResolution({
            key: requestKey,
            status: "unavailable",
            message:
              code === "LANDING_NOT_ENABLED"
                ? t("runtime.landing.disabled")
                : t("runtime.landing.notAvailable"),
          });
          return;
        }
        setResolution({
          key: requestKey,
          status: "unavailable",
          message: t("runtime.landing.openFailed"),
        });
      });
    return () => {
      active = false;
    };
  }, [applicationId, language, requestKey, t, token]);

  if (access === "checking")
    return (
      <RuntimeState title={t("runtime.landing.accessChecking")} type="loading" />
    );
  if (access === "unavailable")
    return (
      <RuntimeState
        description={accessMessage}
        title={t("runtime.landing.notReadyTitle")}
        type="empty"
      />
    );
  if (access === "membership")
    return (
      <ApplicationAuthGate applicationId={applicationId}>
        <LandingPublishedRuntimePage
          applicationId={applicationId}
          publicSiteSlug={publicSiteSlug}
        />
      </ApplicationAuthGate>
    );
  return (
    <LandingPublishedRuntimePage
      applicationId={applicationId}
      publicSiteSlug={publicSiteSlug}
    />
  );
}

export function PublicSiteEntry() {
  const { t } = useTranslation();
  const { siteSlug, pageSlug } = useParams();
  const language = useSelector((state) => state.ui.language);
  const [state, setState] = useState({
    slug: null,
    status: "loading",
    site: null,
    error: "",
  });

  useEffect(() => {
    let active = true;
    landingApi
      .resolveSite(language, siteSlug)
      .then((response) => {
        if (active)
          setState({
            slug: siteSlug,
            status: "ready",
            site: response.data,
            error: "",
          });
      })
      .catch((error) => {
        if (active)
          setState({
            status: "failed",
            slug: siteSlug,
            site: null,
            error: error.message || t("runtime.landing.notFoundTitle"),
          });
      });
    return () => {
      active = false;
    };
  }, [language, siteSlug, t]);

  const status = state.slug === siteSlug ? state.status : "loading";
  if (status === "loading")
    return <RuntimeState title={t("runtime.landing.opening")} type="loading" />;
  if (status === "failed")
    return (
      <RuntimeState
        description={state.error}
        title={t("runtime.landing.notFoundTitle")}
        type="error"
      />
    );
  return (
    <LandingPublishedAccessGate
      applicationId={state.site.applicationId}
      pageSlug={pageSlug}
      publicSiteSlug={state.site.slug}
    />
  );
}

export function PublicSiteAdminEntry() {
  const { t } = useTranslation();
  const { siteSlug } = useParams();
  const location = useLocation();
  const language = useSelector((state) => state.ui.language);
  const [state, setState] = useState({
    slug: null,
    status: "loading",
    site: null,
    error: "",
  });

  useEffect(() => {
    let active = true;
    landingApi
      .resolveSite(language, siteSlug)
      .then((response) => {
        if (active)
          setState({
            slug: siteSlug,
            status: "ready",
            site: response.data,
            error: "",
          });
      })
      .catch((error) => {
        if (active)
          setState({
            status: "failed",
            slug: siteSlug,
            site: null,
            error: error.message || t("runtime.landing.notFoundTitle"),
          });
      });
    return () => {
      active = false;
    };
  }, [language, siteSlug, t]);

  const status = state.slug === siteSlug ? state.status : "loading";
  if (status === "loading")
    return (
      <RuntimeState title={t("runtime.landing.adminRedirecting")} type="loading" />
    );
  if (status === "failed")
    return (
      <RuntimeState
        description={state.error}
        title={t("runtime.landing.notFoundTitle")}
        type="error"
      />
    );

  const authMode =
    new URLSearchParams(location.search).get("auth") === "register"
      ? "register"
      : "login";
  return (
    <Navigate
      replace
      to={`/app/${encodeURIComponent(state.site.applicationId)}?auth=${authMode}`}
    />
  );
}

export function LegacyPublicSiteEntry() {
  const { t } = useTranslation();
  const { applicationId, pageSlug } = useParams();
  const location = useLocation();
  const language = useSelector((state) => state.ui.language);
  const [state, setState] = useState({
    status: "loading",
    site: null,
    error: "",
  });

  useEffect(() => {
    let active = true;
    landingApi
      .resolveApplicationSite(language, applicationId)
      .then((response) => {
        if (active)
          setState({ status: "ready", site: response.data, error: "" });
      })
      .catch((error) => {
        if (active)
          setState({
            status: "failed",
            site: null,
            error: error.message || t("runtime.landing.notFoundTitle"),
          });
      });
    return () => {
      active = false;
    };
  }, [applicationId, language, t]);

  if (state.status === "loading")
    return <RuntimeState title={t("runtime.landing.opening")} type="loading" />;
  if (state.status === "failed")
    return (
      <RuntimeState
        description={state.error}
        title={t("runtime.landing.notFoundTitle")}
        type="error"
      />
    );

  const destination = `/sites/${encodeURIComponent(state.site.slug)}${
    pageSlug ? `/${encodeURIComponent(pageSlug)}` : ""
  }${location.search}`;
  return <Navigate replace to={destination} />;
}

export function LandingHostedRuntimePage() {
  const { pageSlug } = useParams();
  return (
    <>
      <LiveUpdates area="runtime" />
      <LandingRuntime mode="hosted" pageSlug={pageSlug} />
    </>
  );
}

function LandingRuntime({
  applicationId: explicitApplicationId,
  mode,
  pageSlug,
  previewToken,
  publicSiteSlug,
  routeLanguage,
}) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const language = useSelector((state) => state.ui.language);
  const accessToken = useSelector((state) => state.auth.tokens?.accessToken);
  const runtimeState = useSelector((state) => state.landing.runtime);
  const requestedLanguage = routeLanguage ?? language;
  const expectedRequestKey = createLandingRuntimeRequestKey({
    mode,
    applicationId: explicitApplicationId,
    previewToken,
    pageSlug,
    language: requestedLanguage,
  });
  const runtime =
    runtimeState.requestKey === expectedRequestKey
      ? runtimeState
      : EMPTY_LANDING_RUNTIME;
  const [publishState, setPublishState] = useState({
    status: "idle",
    message: "",
  });
  const [cookieVisible, setCookieVisible] = useState(true);
  const [lifecycleNonce, setLifecycleNonce] = useState(0);
  const trackedViewRef = useRef("");
  const lifecycleScopeKey =
    mode === "preview"
      ? `preview:${previewToken ?? ""}`
      : mode === "published"
        ? `published:${explicitApplicationId ?? ""}`
        : "hosted";
  const lifecycleScopeRef = useRef(
    retainLifecycleApplicationScope(
      null,
      lifecycleScopeKey,
      mode === "published" ? explicitApplicationId : null,
    ),
  );

  useEffect(() => {
    let request;
    if (mode === "preview")
      request = dispatch(
        loadLandingPreview({
          previewToken,
          pageSlug,
          language: requestedLanguage,
        }),
      );
    else if (mode === "published")
      request = dispatch(
        loadPublishedLanding({
          applicationId: explicitApplicationId,
          pageSlug,
          language: requestedLanguage,
        }),
      );
    else
      request = dispatch(
        loadHostedLanding({ pageSlug, language: requestedLanguage }),
      );
    return () => request?.abort();
  }, [
    dispatch,
    explicitApplicationId,
    mode,
    lifecycleNonce,
    pageSlug,
    previewToken,
    requestedLanguage,
  ]);

  useLandingDocumentMeta(runtime);

  const pages = runtime.navigation?.length
    ? runtime.navigation
    : runtime.bootstrap?.pages ?? [];
  const applicationId =
    explicitApplicationId ??
    runtime.applicationId ??
    runtime.application?.id ??
    null;
  const previewAuthority = usePreviewApplicationAuthority({
    applicationId,
    enabled: mode === "preview",
  });
  const pageHref = createPageHref(mode, runtime, pages, publicSiteSlug);
  const authHref = createAuthHref(mode, applicationId, publicSiteSlug);

  useEffect(() => {
    lifecycleScopeRef.current = retainLifecycleApplicationScope(
      lifecycleScopeRef.current,
      lifecycleScopeKey,
      applicationId,
    );
  }, [applicationId, lifecycleScopeKey]);

  useEffect(() => {
    const invalidate = (browserEvent) => {
      const scopedApplicationId = lifecycleScopeRef.current.applicationId;
      if (!lifecycleEventMatchesApplication(browserEvent, scopedApplicationId))
        return;
      dispatch(resetLandingRuntime());
      setLifecycleNonce((value) => value + 1);
    };
    window.addEventListener("smartweb:domain-event", invalidate);
    return () => window.removeEventListener("smartweb:domain-event", invalidate);
  }, [dispatch, lifecycleScopeKey]);

  useEffect(() => {
    if (
      mode === "preview" ||
      runtime.status !== "succeeded" ||
      !applicationId ||
      !runtime.page?.slug
    )
      return;
    const key = `${applicationId}:${runtime.publishedVersion ?? "live"}:${runtime.page.slug}`;
    if (trackedViewRef.current === key) return;
    trackedViewRef.current = key;
    landingApi
      .track(
        runtime.language ?? language,
        accessToken,
        applicationId,
        runtime.page.slug,
        { eventType: "PAGE_VIEW" },
      )
      .catch(() => undefined);
  }, [
    accessToken,
    applicationId,
    language,
    mode,
    runtime.language,
    runtime.page?.slug,
    runtime.publishedVersion,
    runtime.status,
  ]);

  function trackAction(event) {
    if (mode === "preview" || !applicationId || !runtime.page?.slug) return;
    landingApi
      .track(
        runtime.language ?? language,
        accessToken,
        applicationId,
        runtime.page.slug,
        event,
      )
      .catch(() => undefined);
  }

  async function submitLandingForm(input) {
    if (!applicationId || !runtime.page?.slug)
      throw new Error(t("runtime.landing.formNotReady"));
    return landingApi.submit(
      runtime.language ?? language,
      accessToken,
      applicationId,
      runtime.page.slug,
      input,
    );
  }

  async function publish() {
    const authoritativeApplicationId = previewAuthority.application?.id;
    if (
      mode !== "preview" ||
      !previewAuthority.canPublish ||
      !authoritativeApplicationId
    )
      return;
    setPublishState({ status: "loading", message: "" });
    await dispatch(bootstrapBuilder(authoritativeApplicationId));
    const result = await dispatch(
      publishApplication({ applicationId: authoritativeApplicationId }),
    );
    if (result.type.endsWith("/rejected")) {
      setPublishState({
        status: "failed",
        message: result.payload?.message ?? t("runtime.landing.publishFailed"),
      });
      return;
    }
    setPublishState({
      status: "succeeded",
      message: t("runtime.landing.publishSuccess", {
        version: result.payload.version.version,
      }),
    });
    const livePath = `/sites/${encodeURIComponent(runtime.application?.slug ?? applicationId)}${
      runtime.page?.isHome ? "" : `/${runtime.page?.slug ?? ""}`
    }`;
    navigate(livePath, { replace: true });
  }

  if (!["succeeded", "failed"].includes(runtime.status))
    return <RuntimeState title={t("runtime.landing.preparing")} type="loading" />;
  if (runtime.status === "failed") {
    const lifecycle = classifyApplicationLifecycleError(runtime.error);
    return (
      <RuntimeState
        description={
          lifecycle.terminal
            ? t(lifecycle.publicMessageKey)
            : t("runtime.landing.openFailed")
        }
        title={
          lifecycle.terminal
            ? t("applicationLifecycle.public.title")
            : runtime.error?.status === 404
            ? t("runtime.landing.pageNotFound")
            : t("runtime.landing.pageOpenFailed")
        }
        type={lifecycle.terminal ? "empty" : "error"}
      />
    );
  }

  const page = runtime.page;
  if (!page)
    return (
      <RuntimeState
        description={t("runtime.landing.noPublishedPage")}
        title={t("runtime.landing.pageNotReadyTitle")}
        type="empty"
      />
    );

  return (
    <div className="min-h-screen bg-white">
      {mode === "preview" && (
        <PreviewBanner
          message={publishState.message}
          onBack={() =>
            accessToken
              ? navigate(`/studio/applications/${applicationId}/landing`)
              : window.close()
          }
          onPublish={publish}
          canPublish={previewAuthority.canPublish}
          publishing={publishState.status === "loading"}
          revision={runtime.preview?.draftRevision}
          status={publishState.status}
        />
      )}
      <LandingRenderer
        application={runtime.application}
        components={page.components ?? []}
        landing={runtime.landing}
        page={page}
        pageHref={pageHref}
        pages={pages}
        onSubmit={submitLandingForm}
        onAction={trackAction}
        authHref={authHref}
        language={runtime.language ?? language}
      />
      {runtime.landing?.settings?.cookieBanner && cookieVisible && (
        <CookieNotice onClose={() => setCookieVisible(false)} />
      )}
    </div>
  );
}

function createAuthHref(mode, applicationId, publicSiteSlug) {
  return (authMode) => {
    if (!applicationId) return "#";
    const base =
      mode === "hosted"
        ? "/portal"
        : publicSiteSlug
          ? `/sites/${encodeURIComponent(publicSiteSlug)}/admin`
          : `/app/${encodeURIComponent(applicationId)}`;
    return `${base}?auth=${authMode === "register" ? "register" : "login"}`;
  };
}

function PreviewBanner({
  canPublish,
  message,
  onBack,
  onPublish,
  publishing,
  revision,
  status,
}) {
  const { t } = useTranslation();
  return (
    <aside className="sticky top-0 z-50 border-b border-indigo-400/30 bg-slate-950 px-4 py-3 text-white shadow-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-indigo-500">
            <Eye className="size-4" />
          </span>
          <div>
            <p className="text-sm font-black">{t("runtime.landing.previewMode")}</p>
            <p className="text-xs text-slate-400">
              {t("runtime.landing.previewSubtitle", { revision: revision ?? "—" })}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {message && (
            <span
              className={`text-xs font-bold ${
                status === "failed" ? "text-rose-300" : "text-emerald-300"
              }`}
            >
              {message}
            </span>
          )}
          <Button onClick={onBack} variant="secondary">
            <ArrowLeft className="size-4" />
            {t("runtime.landing.backToStudio")}
          </Button>
          {canPublish && (
            <Button disabled={publishing} onClick={onPublish}>
              <Rocket className="size-4" />
              {publishing
                ? t("runtime.landing.publishing")
                : t("runtime.landing.publishLive")}
            </Button>
          )}
        </div>
      </div>
    </aside>
  );
}

function CookieNotice({ onClose }) {
  const { t } = useTranslation();
  return (
    <aside className="fixed inset-x-4 bottom-4 z-40 mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-black">{t("runtime.landing.cookieTitle")}</p>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {t("runtime.landing.cookieBody")}
          </p>
        </div>
        <button
          aria-label={t("runtime.landing.cookieClose")}
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-100"
          onClick={onClose}
          type="button"
        >
          <X className="size-4" />
        </button>
      </div>
    </aside>
  );
}

function RuntimeState(props) {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
      <PageState {...props} />
    </main>
  );
}

function createPageHref(mode, runtime, pages, publicSiteSlug) {
  const home = pages.find((page) => page.isHome);
  let base;
  if (mode === "preview")
    base = `/${runtime.language ?? "az"}/preview/${
      runtime.previewToken
    }/site`;
  else if (mode === "published")
    base = publicSiteSlug
      ? `/sites/${encodeURIComponent(publicSiteSlug)}`
      : `/app/${runtime.applicationId ?? runtime.application?.id}/site`;
  else base = "";
  return (slug) => {
    if (!slug || slug === home?.slug) return base || "/";
    return `${base}/${encodeURIComponent(slug)}`;
  };
}

function useLandingDocumentMeta(runtime) {
  useEffect(() => {
    if (runtime.status !== "succeeded") return undefined;
    const previousTitle = document.title;
    const seo = runtime.landing?.seo ?? {};
    const presentation = runtime.page?.presentation ?? {};
    const title =
      presentation.title ??
      seo.title ??
      runtime.landing?.title ??
      runtime.application?.name;
    if (title) document.title = title;
    const description =
      presentation.description ??
      seo.description ??
      runtime.landing?.description;
    const noIndex =
      runtime.mode === "preview" ||
      Boolean(presentation.noIndex || seo.noIndex);
    const canonical = safeCanonical(seo.canonicalPath);
    const ogTitle = seo.ogTitle ?? title;
    const ogDescription = seo.ogDescription ?? description;
    const ogImage = safeLandingImage(
      seo.ogImageUrl ?? seo.ogImage ?? seo.ogImageAssetId,
    );
    const cleanups = [
      manageHead("meta", { name: "description" }, "content", description),
      manageHead(
        "meta",
        { name: "robots" },
        "content",
        noIndex ? "noindex,nofollow" : "index,follow",
      ),
      manageHead("link", { rel: "canonical" }, "href", canonical),
      manageHead("meta", { property: "og:title" }, "content", ogTitle),
      manageHead(
        "meta",
        { property: "og:description" },
        "content",
        ogDescription,
      ),
      manageHead("meta", { property: "og:image" }, "content", ogImage),
    ];
    return () => {
      document.title = previousTitle;
      cleanups.reverse().forEach((cleanup) => cleanup());
    };
  }, [
    runtime.application?.name,
    runtime.landing,
    runtime.mode,
    runtime.page,
    runtime.status,
  ]);
}

function manageHead(tag, identity, valueAttribute, value) {
  if (!value) return () => undefined;
  let element = [...document.head.querySelectorAll(tag)].find((candidate) =>
    Object.entries(identity).every(
      ([key, entry]) => candidate.getAttribute(key) === entry,
    ),
  );
  const created = !element;
  if (!element) {
    element = document.createElement(tag);
    Object.entries(identity).forEach(([key, entry]) =>
      element.setAttribute(key, entry),
    );
    document.head.appendChild(element);
  }
  const previous = element.getAttribute(valueAttribute);
  element.setAttribute(valueAttribute, String(value));
  return () => {
    if (created) element.remove();
    else if (previous === null) element.removeAttribute(valueAttribute);
    else element.setAttribute(valueAttribute, previous);
  };
}

function safeCanonical(path) {
  if (typeof path !== "string" || !path.startsWith("/")) return "";
  try {
    return new URL(path, window.location.origin).href;
  } catch {
    return "";
  }
}
