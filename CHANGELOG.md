# Changelog

## 0.2.1 — 2026-12-19

- **Mobile dock fit:** the pill no longer shrinks below its content on narrow screens. Below 767 px the product name yields space; below 520 px the three window labels are hidden and the three used percentages remain inline as a compact reading, with the full labelled values still in the accessible name and the detail panel. Prevents the Pulse content from overlapping the host statistics and context meter on phones.

## 0.2.0 — 2026-12-18

Calmer, native-pass redesign in the DSH visual language.

- Replaced the tracked, tinted capsule with a transparent borderless dock pill matching the host statistics: neutral three-bar mark, compact inline readings, subtle hover/focus wash, and no background tint at rest.
- Moved status colour to small 6 px indicators: one beside the pulse mark and one per quota window. Text, mark, progress fills, sparklines and panel chrome remain neutral.
- Replaced the three tall vertical tubes with one calm single-column report of horizontal quota rows: status dot, label, right-aligned percentage, thin neutral progress track, and reset countdown.
- Simplified the panel header (small neutral mark, concise title and one-line used-share subtitle) and neutralised trend sparklines.
- Updated README previews to real screenshots of the v0.2.0 panel and pill, refreshed English/German documentation, and bumped the package to 0.2.0.
- Moved the canonical public repository to the `ordframe` organization.

## 0.1.0 — 2026-12-17

First working release.

- Added a compact OpenCode Go pulse pill to the DSH composer dock with the rolling 5-hour, weekly, and monthly used percentages, explicitly marked as used/genutzt.
- Added an anchored detail panel with large used-share readouts, vertical quota tubes, reset countdowns, refresh, loading/error states, and an accessible token-blended status palette for light and dark themes.
- Added a local, per-window observation log with sparklines for the current quota cycle. Only timestamps and percentages are stored; a non-reversible account fingerprint separates keys.
- Added host-side credential resolution through the DSH credentials seam, a short response cache, request de-duplication, and an owner-only same-origin JSON route.
- Added English and German interface dictionaries, original artwork, unit/integration tests, and documentation. Manual refresh owns its request slot so background polling cannot leave it spinning; dismissal and keyboard focus are scoped to the non-modal popover.
