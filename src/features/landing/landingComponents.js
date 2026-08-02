import {
  AlignLeft,
  BadgeHelp,
  GalleryHorizontalEnd,
  Image,
  LayoutTemplate,
  Mail,
  Megaphone,
  MessageSquareQuote,
  MousePointerClick,
  Navigation,
  Rows3,
} from "lucide-react";
import { env } from "@/configs";

export const LANDING_COMPONENTS = [
  {
    type: "NAVBAR",
    label: "Naviqasiya",
    description: "Brend, səhifə linkləri və əsas keçid.",
    icon: Navigation,
  },
  {
    type: "HERO",
    label: "Hero",
    description: "Əsas başlıq, izah, vizual və çağırış düymələri.",
    icon: LayoutTemplate,
  },
  {
    type: "TEXT",
    label: "Mətn",
    description: "Başlıq və oxunaqlı mətn bloku.",
    icon: AlignLeft,
  },
  {
    type: "IMAGE",
    label: "Şəkil",
    description: "Alt mətni olan responsive vizual.",
    icon: Image,
  },
  {
    type: "CTA",
    label: "Çağırış",
    description: "Ziyarətçini saytın başqa səhifəsinə yönləndirir.",
    icon: MousePointerClick,
  },
  {
    type: "FEATURES",
    label: "Üstünlüklər",
    description: "Məhsul imkanlarını kartlarla təqdim edir.",
    icon: GalleryHorizontalEnd,
  },
  {
    type: "FAQ",
    label: "FAQ",
    description: "Tez-tez verilən suallar və cavablar.",
    icon: BadgeHelp,
  },
  {
    type: "TESTIMONIALS",
    label: "Rəylər",
    description: "Müştəri rəyləri və sosial sübut.",
    icon: MessageSquareQuote,
  },
  {
    type: "CONTACT_FORM",
    label: "Əlaqə formu",
    description: "Əlaqə sahələrinin təhlükəsiz təqdimat görünüşü.",
    icon: Mail,
  },
  {
    type: "FOOTER",
    label: "Footer",
    description: "Brend, copyright və sayt səhifələrinə keçidlər.",
    icon: Rows3,
  },
];

export function componentDefinition(type) {
  return (
    LANDING_COMPONENTS.find((component) => component.type === type) ?? {
      type,
      label: type,
      description: "Landing komponenti",
      icon: Megaphone,
    }
  );
}

export function landingAction(targetPageId, label) {
  if (!targetPageId) return undefined;
  return {
    type: "NAVIGATE",
    ...(label ? { label } : {}),
    targetPageId,
  };
}

export function landingSectionAction(targetSectionKey, label) {
  if (!targetSectionKey) return undefined;
  return {
    type: "SCROLL_SECTION",
    ...(label ? { label } : {}),
    targetSectionKey,
  };
}

export function landingAuthAction(mode, label) {
  return {
    type: mode === "REGISTER" ? "AUTH_REGISTER" : "AUTH_LOGIN",
    ...(label ? { label } : {}),
  };
}

export function landingExternalAction(url, label, newTab = false) {
  if (!url) return undefined;
  return {
    type: "OPEN_URL",
    ...(label ? { label } : {}),
    url,
    newTab,
  };
}

export function defaultLandingConfig(
  type,
  applicationName = "SmartWeb",
  pages = [],
) {
  const home = pages.find((page) => page.isHome) ?? pages[0];
  const secondary = pages.find((page) => page.id !== home?.id);
  const configs = {
    NAVBAR: {
      brandName: applicationName,
      items: [
        landingAction(home?.id, home?.name ?? "Ana səhifə"),
        landingAction(secondary?.id, secondary?.name),
      ].filter(Boolean),
      ...(landingAction(home?.id, "Başlayın")
        ? { action: landingAction(home.id, "Başlayın") }
        : {}),
    },
    HERO: {
      eyebrow: "KODSUZ YARADIN",
      title: "İdeyanızı işlək məhsula çevirin.",
      description:
        "Səhifələri, məlumat modelini və iş axınlarını bir mərkəzdən qurun.",
      alignment: "LEFT",
      ...(landingAction(home?.id, "Başlayın")
        ? { primaryAction: landingAction(home.id, "Başlayın") }
        : {}),
      ...(landingAction(secondary?.id, "Ətraflı")
        ? { secondaryAction: landingAction(secondary.id, "Ətraflı") }
        : {}),
    },
    TEXT: {
      eyebrow: "",
      title: "Məhsulunuzu aydın izah edin",
      body: "Bu bölmədə ziyarətçiyə təqdim etdiyiniz dəyəri qısa və anlaşılan mətnlə izah edin.",
      alignment: "LEFT",
    },
    IMAGE: {
      assetId: "",
      alt: "Landing səhifəsi vizualı",
      caption: "",
      fit: "COVER",
    },
    CTA: {
      eyebrow: "",
      title: "Növbəti addımı atmağa hazırsınız?",
      description: "Saytın növbəti səhifəsinə keçərək daha ətraflı tanış olun.",
      alignment: "CENTER",
      ...(landingAction(secondary?.id ?? home?.id, "Davam edin")
        ? {
            primaryAction: landingAction(
              secondary?.id ?? home?.id,
              "Davam edin",
            ),
          }
        : {}),
    },
    FEATURES: {
      eyebrow: "İMKANLAR",
      title: "Ehtiyacınız olan hər şey bir yerdə",
      description: "",
      columns: 3,
      items: [
        {
          icon: "layout",
          title: "Vizual builder",
          description: "Kod yazmadan responsive səhifələr hazırlayın.",
        },
        {
          icon: "database",
          title: "Məlumat modeli",
          description: "Cədvəlləri və əlaqələri təhlükəsiz qurun.",
        },
        {
          icon: "shield",
          title: "Giriş nəzarəti",
          description: "Rol və icazələrlə auditoriyaları ayırın.",
        },
      ],
    },
    FAQ: {
      eyebrow: "FAQ",
      title: "Tez-tez verilən suallar",
      description: "",
      items: [
        {
          question: "Kod yazmaq lazımdır?",
          answer:
            "Xeyr. Səhifə və məlumat modelini vizual olaraq qura bilərsiniz.",
        },
      ],
    },
    TESTIMONIALS: {
      eyebrow: "RƏYLƏR",
      title: "İstifadəçilər nə deyir?",
      description: "",
      columns: 3,
      items: [
        {
          quote: "Sistemimizi daha sürətli hazırlamağımıza kömək etdi.",
          name: "Nümunə istifadəçi",
          role: "Məhsul rəhbəri",
        },
      ],
    },
    CONTACT_FORM: {
      eyebrow: "ƏLAQƏ",
      title: "Bizimlə əlaqə saxlayın",
      description:
        "Mesaj göndərmə inteqrasiyası aktivləşdirildikdə bu forma işləyəcək.",
      fields: [
        {
          key: "name",
          label: "Ad",
          type: "TEXT",
          required: true,
          placeholder: "Adınızı daxil edin",
        },
        {
          key: "email",
          label: "E-poçt",
          type: "EMAIL",
          required: true,
          placeholder: "name@example.com",
        },
        {
          key: "message",
          label: "Mesaj",
          type: "TEXTAREA",
          required: true,
          placeholder: "Mesajınızı yazın",
        },
      ],
      submitLabel: "Göndər",
      successMessage: "Mesajınız qəbul edildi.",
      privacyText: "",
    },
    FOOTER: {
      brandName: applicationName,
      description: "SmartWeb ilə hazırlanıb.",
      copyright: `© ${new Date().getFullYear()} ${applicationName}`,
      links: [
        landingAction(home?.id, home?.name ?? "Ana səhifə"),
        landingAction(secondary?.id, secondary?.name),
      ].filter(Boolean),
    },
  };
  return configs[type] ?? {};
}

export function newLandingComponentInput(
  type,
  components,
  applicationName,
  pages,
  sectionName,
) {
  const height = minimumHeight(type);
  const componentList = Array.isArray(components) ? components : [];
  const nextY = (device) =>
    Math.min(
      999 - height,
      componentList.reduce((maximum, component) => {
        const placement = component?.grid?.[device];
        if (!placement) return maximum;
        return Math.max(
          maximum,
          Number(placement.y ?? 0) + Number(placement.height ?? 1),
        );
      }, 0),
    );
  const sectionKey = uniqueSectionKey(
    sectionName || componentDefinition(type).label,
    componentList,
  );
  return {
    key: `${sectionKey}_${Date.now().toString(36)}`,
    type,
    componentVersion: 1,
    grid: {
      desktop: placement(nextY("desktop"), height),
      tablet: placement(nextY("tablet"), height),
      mobile: placement(nextY("mobile"), height),
    },
    config: compactLandingConfig({
      ...defaultLandingConfig(type, applicationName, pages),
      sectionName: sectionName || componentDefinition(type).label,
      sectionKey,
    }),
    binding: {},
  };
}

export function compactLandingConfig(config) {
  return cleanValue(config) ?? {};
}

function cleanValue(value) {
  if (typeof value === "string")
    return value.trim() ? value.trim() : undefined;
  if (Array.isArray(value)) {
    const items = value
      .map((item) => cleanValue(item))
      .filter((item) => item !== undefined);
    return items.length ? items : undefined;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value)
      .map(([key, item]) => [key, cleanValue(item)])
      .filter(([, item]) => item !== undefined);
    return entries.length ? Object.fromEntries(entries) : undefined;
  }
  return value;
}

export function componentLayoutPayload(components) {
  const offsets = { desktop: 0, tablet: 0, mobile: 0 };
  return components.map((component, order) => {
    const grid = withGridOrder(component.grid, offsets);
    for (const device of Object.keys(offsets))
      offsets[device] += grid[device].height;
    return {
      id: component.id,
      grid,
      order,
      version: component.version,
    };
  });
}

function withGridOrder(grid = {}, offsets) {
  return {
    desktop: normalizedPlacement(grid.desktop, offsets.desktop),
    tablet: normalizedPlacement(grid.tablet, offsets.tablet),
    mobile: normalizedPlacement(grid.mobile, offsets.mobile),
  };
}

function placement(y, height) {
  return {
    x: 0,
    y,
    width: 12,
    height,
    hidden: false,
  };
}

function minimumHeight(type) {
  return (
    {
      NAVBAR: 1,
      HERO: 4,
      TEXT: 1,
      IMAGE: 2,
      CTA: 2,
      FEATURES: 3,
      FAQ: 3,
      TESTIMONIALS: 3,
      CONTACT_FORM: 4,
      FOOTER: 2,
    }[type] ?? 1
  );
}

function normalizedPlacement(value = {}, order) {
  return {
    x: 0,
    y: order,
    width: 12,
    height: Math.max(1, Number(value.height) || 1),
    hidden: Boolean(value.hidden),
  };
}

export function landingPageHref(action, pages, pageHref, authHref) {
  if (action?.type === "SCROLL_SECTION")
    return action.targetSectionKey
      ? `#${encodeURIComponent(action.targetSectionKey)}`
      : "#";
  if (action?.type === "AUTH_LOGIN")
    return authHref?.("login") ?? "#";
  if (action?.type === "AUTH_REGISTER")
    return authHref?.("register") ?? "#";
  if (action?.type === "OPEN_URL") return safeLandingImage(action.url) || "#";
  if (action?.type !== "NAVIGATE") return "#";
  const page = (Array.isArray(pages) ? pages : []).find(
    (item) => item.id === action.targetPageId,
  );
  const targetPageSlug =
    page?.slug ??
    (typeof action.targetPageSlug === "string"
      ? action.targetPageSlug.trim()
      : "");
  return targetPageSlug ? pageHref(targetPageSlug) : "#";
}

export function landingAssetUrl(applicationId, assetId, language = "az") {
  if (!applicationId || !assetId) return "";
  return `${env.apiUrl}/${language}/applications/${encodeURIComponent(
    applicationId,
  )}/assets/${encodeURIComponent(assetId)}/public-content`;
}

export function landingSectionId(component) {
  const configured = String(component?.config?.sectionKey ?? "").trim();
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(configured)) return configured;
  return slugifySection(component?.key ?? component?.type ?? "section");
}

function uniqueSectionKey(value, components) {
  const base = slugifySection(value) || "section";
  const used = new Set(
    components.map((component) => landingSectionId(component)),
  );
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

function slugifySection(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 72);
}

export function safeLandingImage(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const source = value.trim();
  if (source.startsWith("/")) return source;
  try {
    const url = new URL(source);
    return ["http:", "https:"].includes(url.protocol) ? source : "";
  } catch {
    return "";
  }
}
