const DEFAULT_PLACEMENT = Object.freeze({
  x: 0,
  y: 0,
  width: 12,
  height: 1,
  hidden: false,
});

export const GRID_COLUMN_START_MAP = Object.freeze({
  0: 1,
  1: 2,
  2: 3,
  3: 4,
  4: 5,
  5: 6,
  6: 7,
  7: 8,
  8: 9,
  9: 10,
  10: 11,
  11: 12,
});

export const GRID_COLUMN_SPAN_MAP = Object.freeze({
  1: "span 1",
  2: "span 2",
  3: "span 3",
  4: "span 4",
  5: "span 5",
  6: "span 6",
  7: "span 7",
  8: "span 8",
  9: "span 9",
  10: "span 10",
  11: "span 11",
  12: "span 12",
});

function integerWithin(value, minimum, maximum, fallback) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, parsed));
}

function normalizePlacement(value, fallback = DEFAULT_PLACEMENT) {
  const source = value && typeof value === "object" ? value : fallback;
  const x = integerWithin(source.x, 0, 11, fallback.x);
  const maximumWidth = 12 - x;
  const fallbackWidth = Math.min(
    maximumWidth,
    Math.max(1, Number(fallback.width) || 12),
  );

  return {
    x,
    y: integerWithin(source.y, 0, 999, fallback.y),
    width: integerWithin(source.width, 1, maximumWidth, fallbackWidth),
    height: integerWithin(source.height, 1, 100, fallback.height),
    hidden: source.hidden === true,
  };
}

export function normalizeComponentGrid(grid) {
  const desktop = normalizePlacement(grid?.desktop);
  const tablet = normalizePlacement(grid?.tablet, desktop);
  const mobileFallback = { ...desktop, x: 0, width: 12 };
  const mobile = normalizePlacement(grid?.mobile, mobileFallback);

  return { desktop, tablet, mobile };
}

function placementVariables(breakpoint, placement) {
  return {
    [`--component-grid-${breakpoint}-column-start`]:
      GRID_COLUMN_START_MAP[placement.x],
    [`--component-grid-${breakpoint}-column-end`]:
      GRID_COLUMN_SPAN_MAP[placement.width],
    [`--component-grid-${breakpoint}-row-start`]: placement.y + 1,
    [`--component-grid-${breakpoint}-row-end`]: `span ${placement.height}`,
  };
}

export function getComponentGridProps(grid) {
  const normalized = normalizeComponentGrid(grid);

  return {
    className: "component-grid-placement",
    style: {
      ...placementVariables("mobile", normalized.mobile),
      ...placementVariables("tablet", normalized.tablet),
      ...placementVariables("desktop", normalized.desktop),
    },
    "data-grid-mobile-hidden": String(normalized.mobile.hidden),
    "data-grid-tablet-hidden": String(normalized.tablet.hidden),
    "data-grid-desktop-hidden": String(normalized.desktop.hidden),
  };
}
