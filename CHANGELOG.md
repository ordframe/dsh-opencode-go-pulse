# Changelog

## 0.1.0 — 2026-12-17

First working release.

- Added a compact OpenCode Go pulse pill to the DSH composer dock with the rolling 5-hour, weekly, and monthly used percentages, explicitly marked as used/genutzt.
- Added an anchored detail panel with large used-share readouts, vertical quota tubes, reset countdowns, refresh, loading/error states, and an accessible token-blended status palette for light and dark themes.
- Added a local, per-window observation log with sparklines for the current quota cycle. Only timestamps and percentages are stored; a non-reversible account fingerprint separates keys.
- Added host-side credential resolution through the DSH credentials seam, a short response cache, request de-duplication, and an owner-only same-origin JSON route.
- Added English and German interface dictionaries, original artwork, unit/integration tests, and documentation. Manual refresh owns its request slot so background polling cannot leave it spinning; dismissal and keyboard focus are scoped to the non-modal popover.
