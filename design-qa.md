# SmartWeb public landing — design QA

## Visual truth

- Source: `C:\Users\vivex\Desktop\SmartWeb\nexusai-1.0.0\index.html`
- Reference capture: `design-qa-source-desktop.png`
- Final implementation: `design-qa-implementation-desktop-final.png`
- Focused section capture: `design-qa-implementation-features.png`
- Mobile captures: `design-qa-implementation-mobile.png`, `design-qa-mobile-menu.png`
- Desktop comparison used the same Chrome session and viewport capability. Browser chrome/density produced a 1905 px content width; both source and implementation were compared under the same conditions.
- Mobile implementation was verified at a 375 px CSS viewport. The reference template itself retained a desktop-width composition at that breakpoint, so SmartWeb intentionally adds a usable responsive state instead of reproducing the reference overflow.

## Comparison and corrections

- P2 — decorative aurora layers caused horizontal overflow. The page root now clips horizontal overflow and final metrics are `clientWidth === scrollWidth` on desktop and mobile.
- P2 — the first hero pass was too tall and pushed the product mockup below the reference fold. Navigation height, hero spacing, headline width/scale and mockup offset were adjusted to match the NexusAI composition.
- P2 — workflow cards initially used a left-aligned generic grid. They now use centered, numbered circular markers and proportions matching the reference “How it works” section.
- P1 — previously persisted marketing JSON contained lossy Windows-shell encoding (`?` and `�` in place of Azerbaijani glyphs). The backend now detects the replacement character and restores the UTF-8 source baseline once. Browser verification confirms no replacement characters remain.
- P2 — supporting copy and demo labels used 7–12 px sizes and icons lacked visual weight. Body typography now uses Azerbaijani-capable Manrope with Space Grotesk display headings; card copy is 15 px, lead copy is 19 px, icon containers are 50 px and SVG strokes have higher contrast.
- Background, borders, violet/cyan accents, glow treatment, card depth and rounded geometry follow the reference token system.
- Visible source artwork was HTML/CSS UI composition rather than raster imagery; the implementation preserves that approach and adapts it to the SmartWeb product.
- Copy and calls to action are intentionally SmartWeb-specific. Login and registration controls use real application routes.

## Functional QA

- Public route `/` loads without authentication.
- Header anchors, responsive mobile navigation and FAQ accordion work.
- Pricing period switch updates displayed prices.
- Language selection requests the corresponding backend locale.
- Root editor is protected by the existing Root route guard.
- Root API read/update, optimistic revision handling and published-state persistence were verified.
- Azerbaijani glyphs `ə, ı, ş, ç, ö, ü, ₼` were verified in the rendered DOM; no Unicode replacement characters remain.
- Desktop type metrics: 82 px hero, 19 px lead, 58 px section heading, 21 px card title and 15 px card body.
- Mobile has no horizontal overflow and retains a 46 px hero with readable supporting copy.
- Frontend production build passes.
- No remaining P0, P1 or P2 visual defects were found in the reviewed states.

final result: passed
