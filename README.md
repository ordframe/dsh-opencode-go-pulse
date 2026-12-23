# OpenCode Go Pulse

[English](README.md) | [Deutsch](README.de.md)

<img src="docs/chip.png" width="318" alt="OpenCode Go Pulse as a quiet, borderless dock pill: neutral mark, amber status dot, and 5h 82%, Woche 47%, Monat 23%" />

<img src="docs/panel.png" width="376" alt="OpenCode Go Pulse detail panel with three horizontal quota rows, amber and green status dots, reset countdowns, and neutral local trend sparklines" />

**A calm, own-build usage tracker for [OpenCode Go](https://opencode.ai/docs/go/) inside the [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) Web GUI.**

OpenCode Go Pulse adds a quiet, native-looking reading to the composer dock. It shows how much of each quota window is used right now. Click it for a focused panel with the three readings, reset countdowns, and a local trend recorded from your own observations.

It is an independent, dependency-free bundle written from scratch for DSH `0.3.0-rc.4`. It is not affiliated with OpenCode or DeepSeek.

**Current package version: 0.2.1** (see [CHANGELOG](./CHANGELOG.md)). The screenshots and live verification below document the v0.2.0 design unless noted otherwise; 0.2.1 adds the compact mobile dock pill.

## What it does

- **Quiet, native dock pill** — transparent and borderless at rest, with the same typography, tabular numerals, hover wash and focus treatment as the shipped statistics. A neutral three-bar mark and compact `OpenCode Go · 5h 82% · Woche 47% · Monat 23%` readings sit inline. There is no coloured capsule or tinted background.
- **Colour only as a status indicator** — a 6 px dot beside the mark and one beside each window reflect pressure: green below `75%`, amber from `75%`, red from `90%` or when OpenCode reports a non-`ok` status. Thresholds are configurable. The dot inks are blended 50/50 with the host's primary label ink so they stay distinct on both installed palettes.
- **One clear panel** — the panel is a calm single-column report: a small neutral mark, title, and subtitle stating that these are used shares, then three horizontal rows. Each row has a status dot, window label, right-aligned percentage, a thin neutral progress track, and a reset countdown. The exact reset date and time is available via the reset title and visually hidden screen-reader text. That exact time is not always-visible copy.
- **Local trend** — Pulse records percentage changes while DSH is running and draws a sparkline per window for the current quota cycle. It reports what was observed (`+2 % in 2 Std. 15 Min.`) and does not pretend to forecast your bill. The first ten minutes show one shared explanation of how the baseline is collected instead of three identical stalled-looking rows.
- **Honest states** — missing key, rejected key (HTTP 401), key not covered by an active Go subscription (HTTP 403), upstream throttling/outage, timeouts, malformed responses, and a stale last reading each have a specific message instead of a fake zero.
- **Opt-in alerts** — **Usage alerts** is off by default. Switching it on in the panel can show an accessible in-app notice and, if you grant browser-notification permission at that moment, a browser notification when a window crosses the warning threshold, the critical threshold, or reports a non-`ok` status. A window keeps one warning latch and one critical/limit latch per quota cycle. A warning latch re-arms after the reading falls below the warning threshold, the critical latch re-arms after the reading falls below the critical threshold, and both reset when the window's `resetsAt` changes. A non-`ok` status shares the critical latch while it persists; the first `ok` reading below the critical threshold re-arms it, so a later non-`ok` report in the same cycle alerts again. Repeated polls within an active latch, reloads in that cycle, failed requests, and stale last-good readings do not repeat alerts. Opening the panel keeps pending in-app notices visible inside it; only Dismiss or switching alerts off clears them. Tabs share the preference and latches through local storage; cross-tab de-duplication is best-effort, because without Web Locks or when a lock request fails, two visible tabs can each emit the same alert and browser notification. Because polling pauses while the page is hidden, alerts are evaluated only on the next visible poll — there is no push service, cloud relay, or Service Worker.
- **Bilingual** — English and German interface text follows the DSH language setting live.
- **Quiet and bounded** — one cached request per minute at most during normal polling, re-used across open tabs, with manual refresh bypassing the cache. Polling pauses while the page is hidden.

Both screenshots above are the historical v0.2.0 bundle at its verification moment in DSH (dark theme, German UI, 1282 × 821 window), not a capture of 0.2.1. The current 0.2.1 package keeps that design and adds the compact mobile dock pill. Percentages and trend summaries are a snapshot from that verification moment.

## Requirements

- DeepSeek Harness with the Web GUI and the `conversation.composer.dock` slot (tested on `0.3.0-rc.4`).
- An OpenCode Go subscription and API key configured for the `opencode-go` provider in DSH, normally under **Settings → Models**. By default Pulse reads the credential reference `OPENCODE_GO_API_KEY`.

No build step, native binary, runtime dependency, or install script is needed. The host and browser halves are plain ESM/JavaScript using Node built-ins and the DSH module table.

## Install

### From a local checkout (used for this repository)

Keep the checkout where you want it, then link it into a DSH profile:

```sh
dsh plugin --profile <profile> add link:/absolute/path/to/dsh-opencode-go-pulse
```

On Windows the equivalent target can use forward slashes or a `file:` URL. In the Desktop app you can also choose this directory through **Plugins → Add plugin**. The plugin was installed into the author's `desktop` profile through DSH's bundle manager, which reported `application: applied` with no warnings.

Restart or reload DSH if your installation does not apply linked bundles live. The toggle in **Plugins** is named **OpenCode Go Pulse**; its row id is `opencode-go-pulse`.

### From GitHub

The repository is public at [ordframe/dsh-opencode-go-pulse](https://github.com/ordframe/dsh-opencode-go-pulse):

```sh
dsh plugin --profile <profile> add github:ordframe/dsh-opencode-go-pulse
```

The npm name `dsh-opencode-go-pulse` was unclaimed when the repository was created. This release has **not** been published to npm.

### Uninstall

Disable or remove **OpenCode Go Pulse** in **Plugins**, or use the matching `dsh plugin ... rm` command. The observation log is plugin data and is not removed automatically; delete `$DSH_HOME/storages/opencode-go-pulse/` if you also want to erase it. Usage-alert data is not in that folder: the browser keeps the switch under the `localStorage` key `opencode-go-pulse.alerts.preference.v1` and the de-duplication latches under `opencode-go-pulse.alerts.state.v1`. To remove those as well, clear the DSH site data for the origin in your browser or delete those two keys.

## Use

1. Send a prompt or open any existing conversation in DSH. The pulse pill sits in the dock below the composer, alongside the built-in statistics and context meter.
2. Read the three values at a glance. Text, mark and progress tracks stay neutral; the small status dots carry the only colour.
3. Click the pill to open the detail panel.
4. Use the circular-arrow button to force a fresh upstream read. It uses `aria-disabled` while busy so keyboard focus is not dropped. `Esc` or the close button closes the panel and returns keyboard focus to the pill. Clicking outside, or tabbing to a control outside the popover, dismisses it and leaves focus on whatever you moved to. Escape is only handled while focus is inside the Pulse pill or panel.

The panel has five areas:

| Area | Meaning |
| --- | --- |
| Header | Neutral mark, title, explicit used-share subtitle, manual refresh, close. |
| Quota windows | Official `percent` used per `rolling` (5-hour), `weekly`, and `monthly` window as one horizontal row each: status dot, label, right-aligned value, neutral progress bar, and a reset countdown. |
| Alerts | The opt-in **Usage alerts** switch (off until you turn it on), its current delivery state, and the visible-poll limitation. Each alert is a compact live-region row naming only the window, used percentage, and reset time. |
| Local trend | Neutral sparkline per window for the current monotone run. A lower official reading starts a fresh curve for that window only. |
| Footer | When DSH last got a successful reading, and the background refresh interval. If a refresh fails, the last good reading stays visible with an amber explanation banner. |

**Trend states:** while all three windows are still insufficient, one shared message explains that a baseline is being collected and that trends appear with a change or at the next ten-minute sample while polling continues. After that, rows show `Unchanged for …` for a flat run or `+N% over …` for a rise; an individual window still awaiting data uses `Building a baseline…`. A point is stored immediately when the percentage changes, and an unchanged heartbeat is stored every ten minutes. History survives reopening DSH; samples are only collected while DSH is open and a page is polling.

**Alerts (opt-in):** switching **Usage alerts** on is the only action that can request browser-notification permission; loading a saved preference never prompts. In-app alerts still appear when browser notifications are blocked or unavailable. The switch's information line keeps the limit visible: alerts are checked only when a visible page polls, so a hidden page or closed DSH waits for the next visible poll. A reload does not re-alert within the same quota cycle because the per-window cycle markers and latches are kept in browser local storage; failed requests and stale last-good readings never alert. Switching alerts off removes visible notices but keeps the cycle markers, so re-enabling in the same cycle does not repeat an alert. Tabs share the preference and latches through local storage: switching alerts off in one tab clears notices and stops evaluation in the others, and each tab re-reads the stored preference and reloads the shared engine state under the Web Locks API where available before evaluating. Cross-tab de-duplication is best-effort: without Web Locks or if the lock request fails, each visible tab evaluates locally and two visible tabs can emit the same alert and browser notification. Opening the panel keeps a pending notice visible inside it; use Dismiss or switch alerts off to clear it. A non-`ok` status shares the critical latch while it persists; the first `ok` reading below the critical threshold re-arms it, so a later non-`ok` report in the same cycle alerts again.

## Configuration

All values are optional. Add an id-targeted override to your profile's `cordis.patch.yml`; DSH keeps that user layer across upgrades:

```yaml
- id: opencode-go-pulse
  config:
    pollIntervalMs: 120000
    warnPercent: 70
    criticalPercent: 92
```

| Key | Default | Bounds / notes |
| --- | --- | --- |
| `endpoint` | `https://opencode.ai/inference/go/v1/usage` | Absolute `http:`/`https:` URL. Default is the documented OpenCode Go usage endpoint; set `https://opencode.ai/zen/go/v1/usage` explicitly only if a deployment still requires the legacy path. Point it at a proxy or test server only if you intend to send your key there. |
| `apiKeyEnv` | `OPENCODE_GO_API_KEY` | Credential reference name resolved through DSH `ctx.credentials`. Set this if your `opencode-go` provider row uses another environment-variable name. |
| `timeoutMs` | `15000` | `1000`–`60000` |
| `cacheTtlMs` | `60000` | `1000`–`3600000`; window in which a successful reading is reused. Manual refresh bypasses it. |
| `pollIntervalMs` | `60000` | `15000`–`3600000`; sent to the browser and used for visible-page polling. |
| `historyDays` | `45` | `1`–`365`; retention for local observation points. 45 days covers a monthly cycle with margin. |
| `warnPercent` | `75` | `1`–`98` |
| `criticalPercent` | `90` | Must be above `warnPercent`; clamped to `warnPercent + 1` … `100`. |
| `dataDir` | `$DSH_HOME/storages/opencode-go-pulse` | Directory for `history.json`. |

Numeric strings are not coerced. Invalid numbers fall back to defaults; out-of-range values are clamped. The per-window maximum of 5,000 stored points and the ten-minute heartbeat are internal safety limits.

## How it works

```text
Browser (DSH Web GUI, Client half)                 DSH Host process (Host half)
┌───────────────────────────────────────┐           ┌─────────────────────────────────────┐
│ conversation.composer.dock            │           │ GET /api/opencode-go-pulse/usage    │
│  · pulse pill + readings              │  same-    │  · owner-only, auth: required       │
│  · portaled, CSS-anchored detail card │  origin   │  · resolves API key per operation   │
│  · React from DSH module table        │◄─────────►│  · 60 s success cache, de-duplicated│
│  · polls while visible; pauses hidden │  JSON     │  · GET /inference/go/v1/usage       │
│  · never receives the API key         │           │  · normalizes + records local trend │
└───────────────────────────────────────┘           └───────────────┬─────────────────────┘
                                                                    │ Bearer key (host only)
                                                                    ▼
                                                         opencode.ai usage endpoint
```

### Host half

| File | Role |
| --- | --- |
| `index.js` | Cordis plugin: resolves config, registers the owner-only `webServer` route, wires credential resolution and disposal. |
| `src/service.js` | Per-credential cache, in-flight request de-duplication, stale last-good payload, history recording. |
| `src/usage-api.js` | Typed `PulseError` mapping, official endpoint request, strict response normalization. |
| `src/history.js` | Atomic JSON observation store, account fingerprint, current-run trend analysis. |
| `src/config.js` | Defaults and bounded config resolution. |
| `src/errors.js` | Browser-safe error projection. |

The official response shape consumed by this release is:

```json
{
  "usage": {
    "rolling": { "status": "ok", "percent": 5, "resetsAt": "2026-12-18T01:24:07.000Z" },
    "weekly":  { "status": "ok", "percent": 2, "resetsAt": "2026-12-21T00:00:00.000Z" },
    "monthly": { "status": "ok", "percent": 1, "resetsAt": "2027-01-17T20:19:08.000Z" }
  }
}
```

Pulse keeps the three percentages, statuses, and reset instants. It rejects any other shape with `invalid-response` rather than guessing. The value is quota usage as reported by OpenCode; it is not a dollar amount.

OpenCode's Go docs specify HTTP 401 for a missing or invalid key (mapped to `unauthorized`) and HTTP 403 for a key not covered by an active Go, Go Plus, or Go Teams subscription (mapped to `subscription-required`). Upstream error bodies are never forwarded. The documented window statuses are `ok` and `rate-limited`; any non-`ok` status is shown as Limited.

The request identifies itself with `User-Agent: dsh-opencode-go-pulse/<package version>`, derived from `package.json`.

### Browser half

`client.js` is one hand-authored `window.__ModuleLoader__.load` module with id `dsh-opencode-go-pulse`. It registers its own locale dictionaries and one entry in `conversation.composer.dock` at order `20`, after the shipped statistics pills. It imports only `react` and `react-dom` from the DSH browser module table — no Harness Client package is imported as a runtime value.

The pill's root names a CSS anchor; the panel is portaled to `document.body`, anchored above the trigger, with try-fallbacks below and for tall/clipped placements when space runs out. Colours come only from DSH theme tokens and `color-mix()` over them. Text, glyphs, progress fills and sparklines use neutral primary/secondary ink; the semantic state tokens mix with primary ink only for the small status dots. Small secondary labels use the host's secondary ink directly rather than lowered opacity. Motion is limited to a refresh spin, a loading breathe, and the progress fill transition, all disabled under `prefers-reduced-motion`.

Usage alerts are opt-in as well: the panel switch stores only an on/off flag, requests `Notification.permission` only from that click, and feeds successful visible polls to a pure per-window alert engine. Its per-window quota-cycle markers and warning/critical latches are stored in local storage so a reload in the same cycle does not repeat an alert. Tabs share that state: a `storage` event updates the switch and reloads the engine, disabling alerts clears visible notices, and each tab re-reads the stored preference and shared latches under the Web Locks API where available before evaluating so a second tab does not repeat the notification. Without Web Locks, or if the lock request fails, cross-tab de-duplication is best-effort and two visible tabs can emit the same alert and notification. Warning notices use a polite status role; critical and limit notices use an assertive alert role. The engine ignores failed and stale payloads without consuming or resetting its latches; a non-`ok` status shares the critical latch and re-arms after the first `ok` reading below the critical threshold.

The request coordinator gives a manual refresh exclusive ownership of the request slot: polling ticks and visibility refreshes are ignored until it settles, and a manual request supersedes an older background read. This prevents a background request from stealing the sequence number and leaving the spinner active forever.

## Privacy and data

Pulse is designed so a session key stays on the host:

- The API key is resolved per operation from `ctx.credentials.resolve(apiKeyEnv)` (or the live process environment only when the credential seam is absent). It is sent only as the `Authorization: Bearer …` header to the configured endpoint. Redirects are refused.
- The key never appears in a response, log line, error message, browser state, or local history. Upstream error bodies are not forwarded.
- The only outbound request is `GET <endpoint>` when the cache is cold or you press refresh. Nothing is sent to analytics, GitHub, or the plugin author.
- The same-origin JSON route is admitted only for the authenticated owner (`auth: 'required'`, plus an explicit principal check) and sends `Cache-Control: no-store`.
- The browser receives normalized readings, timestamps, trend points, and config metadata. It never receives the credential or even its fingerprint.
- Alert preferences and de-duplication markers live only in the browser's local storage: an on/off flag under `opencode-go-pulse.alerts.preference.v1` plus per-window reset-time markers and alert latches under `opencode-go-pulse.alerts.state.v1`. Browser notifications are constructed locally from the window label, used percentage, and reset time; no API key, account fingerprint, endpoint, or usage history enters them, and no push service or Service Worker is involved.

Local history lives at `$DSH_HOME/storages/opencode-go-pulse/history.json`:

```json
{
  "version": 1,
  "account": "fe075b329c1f0a37",
  "updatedAt": 1797547114536,
  "series": {
    "rolling": [[1797547114536, 5]],
    "weekly": [[1797547114536, 2]],
    "monthly": [[1797547114536, 1]]
  }
}
```

`account` is the first 16 hex characters of a SHA-256 over a fixed domain separator plus the key. It is only a switch detector so a different key starts fresh history; it is not sent to the browser. The directory is created with mode `0700` and the file with mode `0600` where the OS supports POSIX modes; Windows inherits the user's profile ACLs. A corrupt or missing file is ignored and rebuilt from the next successful read. Changing keys resets the series on the next successful read. Deleting the folder resets all local trend data.

## Verification

The repository includes 40 Node tests covering config bounds and documented/legacy endpoint selection, response validation, User-Agent version derivation, status/error mapping including the 401/403 split, cache and refresh semantics, de-duplication, key rotation, stale readings, history fold/reset/heartbeat/retention behavior, the pure alert engine (warning/critical/limit de-duplication, reload rehydration, cycle and threshold resets, ignored failed/stale payloads, event field boundaries, and cross-tab hydration) loaded from the client bundle with React stubs, the alert storage helpers (off by default, malformed values, unavailable storage), the browser permission request path, the visible-page and stored-preference evaluation gate, storage-event key classification, and the Web Locks fallback, plus the real host route against a local HTTP fixture:

```sh
npm test          # or: node --test
npm run check     # syntax checks for both halves + all tests
```

Live verification on DSH `0.3.0-rc.4` (Windows, German UI, dark theme, 1282 × 821 window):

- Bundle manager installed and recomposed the linked package with `application: applied` and no warnings.
- Host row `include:opencode-go-pulse` is enabled with `fiberPhase: active`.
- Client slot `conversation.composer.dock` lists occupant `opencode-go-pulse` at order `20` as active beside the shipped `activity` and `usage` entries.
- The real host read the existing DSH credential, received live percentages from `opencode.ai`, persisted a sanitized history point, and never exposed the key.
- The local observation log filled by itself over a day: by the v0.2.0 capture the rolling window showed a real observed rise (`+77%` in `20 Std. 33 Min.`), weekly `+45%`, and monthly `+22%`, with real neutral sparklines and updated timestamps.
- The v0.2.0 design was opened by clicking the neutral dock pill in the running window. The anchored panel showed the amber rolling dot at `82%`, green dots for weekly `47%` and monthly `23%`, neutral progress tracks, live reset countdowns, and the local trend. The two preview images in this README are crops from that actual capture.
- The panel was dismissed through the same pill and the resting state was checked again. Manual refresh and keyboard/focus paths remain covered by the host/route tests and the earlier live click-through; the final visual pass did not re-run those inputs separately.
- **Acceptance exception (NOW-1):** contract recheck on 2026-12-19 (docs plus unauthenticated and local-credential probes): OpenCode's Go docs publish `GET https://opencode.ai/inference/go/v1/usage` with HTTP 401 for an invalid key and HTTP 403 for keys not covered by Go. Both `/inference/go/v1/usage` and the legacy `/zen/go/v1/usage` returned the same JSON 401 `AuthError` to unauthenticated probes; the locally available OpenCode Go credential also received 401 from both. A successful live read of the new default against a valid subscription was therefore not captured; live acceptance against a valid subscription remains unverified. The endpoint default, response shape, and 403 `subscription-required` path are covered by OpenCode's docs, fixtures, and tests, not by a successful live subscription read. This is a documented acceptance exception, not complete live verification.

Not captured live in this redesign: light theme and a red critical state were not forced on the real account. Status-dot ink contrast for both installed palettes was computed from the DSH token values (the mixed green, amber and red tones all exceed the 3:1 non-text threshold against the checked chip and panel surfaces). Neutral text uses primary/secondary host inks directly.

Not captured live for the opt-in alerts: the panel switch, browser permission prompt, in-app alert, and browser Notification delivery were not exercised in a running DSH window in this pass. The pure alert engine, storage helpers, permission request path, visibility and stored-preference gate, storage-event classification, and Web Locks fallback are covered by the Node tests; the React switch/panel wiring (including the in-lock stored-preference re-check and keeping pending notices when the panel opens), the anchored toast fallback without CSS anchor support, and browser Notification delivery are covered by source review.

## Known limitations

- **Upstream stability** — the default `https://opencode.ai/inference/go/v1/usage` is the endpoint published in [OpenCode's Go docs](https://opencode.ai/docs/console/go/), but it is not a versioned public contract. A response change surfaces as `invalid-response`; update `src/usage-api.js` and its fixture. The legacy `/zen/go/v1/usage` path can still be selected through the `endpoint` override if a deployment requires it.
- **Percent, not money** — the three windows are official usage percentages. Pulse does not estimate token cost, subscription price, or per-model multipliers.
- **Local observations only** — the trend is sampled while DSH runs and this page polls. It is not fetched from OpenCode's account history and does not include usage from other devices or from DSH being closed.
- **Local trend is simple by design** — current-cycle sparklines show observed change and average rate; they are not a prediction of when a limit will be reached.
- **Alerts are foreground-only** — polling pauses while the page is hidden, so a threshold crossing is evaluated on the next visible poll and waits until then. Pulse has no push service, cloud relay, or Service Worker; a closed page or closed DSH delivers nothing.
- **Cross-tab alert de-duplication is best-effort** — it relies on the Web Locks API and local storage. Without Web Locks, or if a lock request fails, each visible tab evaluates locally and two visible tabs can emit the same alert and browser notification.
- **Browser notifications depend on the browser** — permission is requested only when alerts are turned on. If notifications are unsupported, denied, or unavailable in the shell, in-app alerts still appear.
- **One credential per plugin row** — the default follows the DSH credential named by `apiKeyEnv`. Multiple concurrent keys or a multi-key pool are out of scope for the 0.2.x line.
- **Platform testing** — implemented with cross-platform Node APIs and verified live on Windows; macOS/Linux are untested here.

## License

[MIT](LICENSE) © 2026 renx
