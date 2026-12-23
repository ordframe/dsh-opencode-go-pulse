# Changelog

## Unreleased

- **Opt-in usage alerts:** added an off-by-default **Usage alerts** switch to the panel. It shows an accessible in-app alert (polite status for warnings, assertive for critical/limit) and, when browser-notification permission is granted at enable time, a browser notification for the warning threshold, the critical threshold, and non-`ok` (limit) status. Alert text and notification payloads contain only the window label, percentage, and reset time. Failed requests and stale last-good readings never alert, and alerts are evaluated only on visible polls; there is no push service or Service Worker. A window keeps one warning latch and one critical/limit latch per quota cycle; both reset when `resetsAt` changes, the warning latch re-arms when the reading falls below the warning threshold, and the critical latch re-arms when it falls below the critical threshold. A non-`ok` status shares the critical latch while it persists; the first `ok` reading below the critical threshold re-arms it, so a later non-`ok` report in the same cycle alerts again. The preference (`opencode-go-pulse.alerts.preference.v1`) and latches (`opencode-go-pulse.alerts.state.v1`) are shared across tabs through `localStorage`; a `storage` event updates the switch and reloads the engine state in other tabs, switching alerts off clears their visible notices, and each tab re-reads the stored preference and shared latches under the Web Locks API where available before evaluating so a second tab does not repeat an alert. Cross-tab de-duplication is best-effort: without Web Locks, or when a lock request fails, each visible tab evaluates locally and two visible tabs can emit the same alert and browser notification. Opening the panel keeps a pending in-app notice visible inside it rather than dismissing it; the alert switch's status lines are linked through `aria-describedby`, and the in-app toast falls back to a fixed top-right position when CSS anchor positioning is unsupported.
- **Usage endpoint and error split:** switched the default endpoint to the documented `https://opencode.ai/inference/go/v1/usage`; the legacy `/zen/go/v1/usage` path remains available as an explicit `endpoint` override. HTTP 401 now maps to `unauthorized`, HTTP 403 to the new `subscription-required` code with its own localized message, and the request `User-Agent` is derived from `package.json` (`name/version`) instead of a hard-coded version.
- **Acceptance exception (NOW-1):** a successful live read of the new default endpoint with a valid OpenCode Go subscription was not verified in this pass; the available credential returned 401 from both the new and legacy endpoints. The documented contract, fixtures, and tests cover the endpoint default, response shape, and 403 `subscription-required` path. This is a documented acceptance exception, not complete live verification.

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
