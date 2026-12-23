window.__ModuleLoader__.load({
  id: 'dsh-opencode-go-pulse',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState } = React

    const NS = 'opencode-go-pulse'
    const API_URL = '/api/opencode-go-pulse/usage'
    const WINDOW_KEYS = ['rolling', 'weekly', 'monthly']
    const TONE_RANK = { normal: 0, warn: 1, critical: 2 }
    const ALERT_PREFERENCE_KEY = 'opencode-go-pulse.alerts.preference.v1'
    const ALERT_STATE_KEY = 'opencode-go-pulse.alerts.state.v1'
    const ALERT_LOCK_NAME = 'opencode-go-pulse.alerts'
    const ALERT_MAX_VISIBLE = 6
    // In-memory fallback for the alert preference and latches. Every write
    // updates this copy first; when browser storage is blocked or full, reads
    // use the copy and a dirty value is flushed once storage works again.
    let alertsPreferenceFallback = null
    let alertsPreferenceDirty = false
    let alertStateFallback = null
    let alertStateDirty = false

    const EN = {
      'panel.title': 'OpenCode Go Pulse',
      'panel.subtitle': 'Used share of your OpenCode Go quota',
      'panel.loading': 'Reading your usage…',
      'refresh': 'Refresh usage',
      'refreshing': 'Refreshing…',
      'close': 'Close usage details',
      'alerts.label': 'Usage alerts',
      'alerts.off': 'Off. Nothing is shown or sent.',
      'alerts.on.granted': 'On. In-app and browser notifications.',
      'alerts.on.default': 'On. In-app only — browser notifications aren’t enabled.',
      'alerts.on.denied': 'On. In-app only — browser notifications are blocked.',
      'alerts.on.unsupported': 'On. In-app only — this browser has no notifications.',
      'alerts.limit': 'Checked on visible polls only. Alerts wait while this page is hidden.',
      'alerts.dismiss': 'Dismiss alerts',
      'alert.message': '{window} {percent} · resets at {time}',
      'alert.notificationTitle': 'OpenCode Go · {window} {percent}',
      'alert.notificationBody': 'Resets at {time}',
      'retry': 'Try again',
      'chip.tooltip': 'OpenCode Go used share — open details',
      'chip.loading': 'Checking usage…',
      'chip.name': 'OpenCode Go',
      'chip.rolling': '5h',
      'chip.weekly': 'Week',
      'chip.monthly': 'Month',
      'chip.error.notConfigured': 'Key missing',
      'chip.error.unauthorized': 'Key rejected',
      'chip.error.subscriptionRequired': 'No Go plan',
      'chip.error.busy': 'Service busy',
      'chip.error.offline': 'Offline',
      'chip.error.hostUnreachable': 'Host offline',
      'chip.error.unavailable': 'Unavailable',
      'chip.error.other': 'Unavailable',
      'chip.aria': 'OpenCode Go used quota: 5-hour {rolling} used, weekly {weekly} used, monthly {monthly} used. Open details.',
      'chip.ariaStale': '{base} {reason}.',
      'chip.ariaError': 'OpenCode Go usage unavailable: {reason}. Open details.',
      'chip.ariaLoading': 'OpenCode Go usage is loading. Open details.',
      'window.rolling': '5-hour',
      'window.weekly': 'Weekly',
      'window.monthly': 'Monthly',
      'windows.aria': 'OpenCode Go quota windows',
      'window.limited': 'Limited',
      'resetsIn': 'Resets in',
      'resetsExact': 'Resets at {time}',
      'resetting': 'Resetting…',
      'duration.seconds': '{value}s',
      'duration.underMinute': '<1m',
      'duration.minutes': '{value}m',
      'duration.hours': '{value}h',
      'duration.hoursMinutes': '{hours}h {minutes}m',
      'duration.days': '{value}d',
      'duration.daysHours': '{days}d {hours}h',
      'trend.title': 'Local trend',
      'trend.note': 'Local samples while DSH is open',
      'trend.building': 'Collecting a baseline. Trends appear when usage changes, or at the next ten-minute sample.',
      'trend.insufficient': 'Building a baseline…',
      'trend.flat': 'Unchanged for {duration}',
      'trend.rising': '+{delta}% over {duration}',
      'footer.autoRefresh': 'Refreshes every {seconds}s',
      'footer.retries': 'Retrying every {seconds}s',
      'footer.lastReading': 'Last reading at {time}',
      'updated.justNow': 'Updated just now',
      'updated.at': 'Updated at {time}',
      'error.showingLast': 'Showing the last successful reading from {time}.',
      'error.notConfigured.title': 'Connect your OpenCode Go key',
      'error.notConfigured.body': 'Add an API key for the opencode-go provider under Settings → Models. Pulse reads OPENCODE_GO_API_KEY from your DSH credentials.',
      'error.unauthorized.title': 'OpenCode Go rejected your key',
      'error.unauthorized.body': 'Check or replace OPENCODE_GO_API_KEY under Settings → Models, then try again.',
      'error.subscriptionRequired.title': 'OpenCode Go subscription required',
      'error.subscriptionRequired.body': 'This key is valid but isn’t covered by an active OpenCode Go subscription. Check your Go, Go Plus, or Go Teams plan in the OpenCode Console, then try again.',
      'error.busy.title': 'Usage service is busy',
      'error.busy.body': 'OpenCode is rate limiting usage reads right now. Wait a moment and try again.',
      'error.unavailable.title': 'Usage service is unavailable',
      'error.unavailable.body': 'OpenCode did not return usage right now. Pulse tries again automatically.',
      'error.offline.title': 'Can’t reach the usage service',
      'error.offline.body': 'Check your internet connection. Pulse only contacts opencode.ai with your key.',
      'error.hostUnreachable.title': 'Plugin host is not responding',
      'error.hostUnreachable.body': 'The local usage route did not answer. Check that OpenCode Go Pulse is enabled under Plugins, then try again.',
      'error.forbidden.title': 'This page can’t read usage',
      'error.forbidden.body': 'Open the tracker from the authenticated DSH window.',
      'error.credentialError.title': 'Saved key could not be read',
      'error.credentialError.body': 'DSH could not read the credential store. Check Settings → Models and try again.',
      'error.internal.title': 'Tracker hit an internal error',
      'error.internal.body': 'Reload DSH or check that OpenCode Go Pulse is active under Plugins, then try again.',
      'error.unexpected.title': 'Usage couldn’t be read',
      'error.unexpected.body': 'OpenCode returned an unexpected response. Try again in a moment.',
    }

    const DE = {
      'panel.title': 'OpenCode Go Pulse',
      'panel.subtitle': 'Genutzter Anteil deines Kontingents',
      'panel.loading': 'Nutzung wird gelesen…',
      'refresh': 'Nutzung aktualisieren',
      'refreshing': 'Wird aktualisiert…',
      'close': 'Nutzungsdetails schließen',
      'alerts.label': 'Nutzungshinweise',
      'alerts.off': 'Aus. Es wird nichts angezeigt oder gesendet.',
      'alerts.on.granted': 'Ein. Hinweise in DSH und Browser-Benachrichtigungen.',
      'alerts.on.default': 'Ein. Vorerst nur in DSH – Browser-Benachrichtigungen sind nicht aktiviert.',
      'alerts.on.denied': 'Ein. Nur in DSH – Browser-Benachrichtigungen sind blockiert.',
      'alerts.on.unsupported': 'Ein. Nur in DSH – dieser Browser unterstützt keine Benachrichtigungen.',
      'alerts.limit': 'Wird nur bei sichtbaren Polls geprüft. Solange diese Seite ausgeblendet ist, warten Hinweise.',
      'alerts.dismiss': 'Hinweise schließen',
      'alert.message': '{window} {percent} · Zurücksetzung um {time}',
      'alert.notificationTitle': 'OpenCode Go · {window} {percent}',
      'alert.notificationBody': 'Zurücksetzung um {time}',
      'retry': 'Erneut versuchen',
      'chip.tooltip': 'Genutzter OpenCode-Go-Anteil – Details öffnen',
      'chip.loading': 'Nutzung wird geprüft…',
      'chip.name': 'OpenCode Go',
      'chip.rolling': '5h',
      'chip.weekly': 'Woche',
      'chip.monthly': 'Monat',
      'chip.error.notConfigured': 'Schlüssel fehlt',
      'chip.error.unauthorized': 'Schlüssel abgelehnt',
      'chip.error.subscriptionRequired': 'Kein Go-Abo',
      'chip.error.busy': 'Dienst ausgelastet',
      'chip.error.offline': 'Offline',
      'chip.error.hostUnreachable': 'Host offline',
      'chip.error.unavailable': 'Nicht verfügbar',
      'chip.error.other': 'Nicht verfügbar',
      'chip.aria': 'OpenCode-Go-Kontingent (verbraucht): 5 Stunden {rolling} genutzt, Woche {weekly} genutzt, Monat {monthly} genutzt. Details öffnen.',
      'chip.ariaStale': '{base} {reason}.',
      'chip.ariaError': 'OpenCode-Go-Nutzung nicht verfügbar: {reason}. Details öffnen.',
      'chip.ariaLoading': 'OpenCode-Go-Nutzung wird geladen. Details öffnen.',
      'window.rolling': '5 Stunden',
      'window.weekly': 'Woche',
      'window.monthly': 'Monat',
      'windows.aria': 'OpenCode-Go-Kontingentfenster',
      'window.limited': 'Begrenzt',
      'resetsIn': 'Zurücksetzung in',
      'resetsExact': 'Zurücksetzung um {time}',
      'resetting': 'Wird zurückgesetzt…',
      'duration.seconds': '{value} Sek.',
      'duration.underMinute': '<1 Min.',
      'duration.minutes': '{value} Min.',
      'duration.hours': '{value} Std.',
      'duration.hoursMinutes': '{hours} Std. {minutes} Min.',
      'duration.days': '{value} T',
      'duration.daysHours': '{days} T {hours} Std.',
      'trend.title': 'Lokaler Verlauf',
      'trend.note': 'Lokale Messpunkte, solange DSH geöffnet ist',
      'trend.building': 'Basis wird gesammelt. Trends erscheinen bei Änderungen oder beim nächsten Messpunkt im Zehn-Minuten-Takt.',
      'trend.insufficient': 'Basis wird aufgebaut…',
      'trend.flat': 'Unverändert seit {duration}',
      'trend.rising': '+{delta} % in {duration}',
      'footer.autoRefresh': 'Aktualisiert alle {seconds}s',
      'footer.retries': 'Neuer Versuch alle {seconds}s',
      'footer.lastReading': 'Letzter Stand um {time}',
      'updated.justNow': 'Gerade aktualisiert',
      'updated.at': 'Aktualisiert um {time}',
      'error.showingLast': 'Angezeigt wird der letzte erfolgreiche Stand von {time}.',
      'error.notConfigured.title': 'OpenCode-Go-Schlüssel verbinden',
      'error.notConfigured.body': 'Hinterlege unter Einstellungen → Modelle einen API-Schlüssel für den Anbieter opencode-go. Pulse liest OPENCODE_GO_API_KEY aus deinen DSH-Zugangsdaten.',
      'error.unauthorized.title': 'OpenCode Go hat deinen Schlüssel abgelehnt',
      'error.unauthorized.body': 'Prüfe oder ersetze OPENCODE_GO_API_KEY unter Einstellungen → Modelle und versuche es erneut.',
      'error.subscriptionRequired.title': 'OpenCode-Go-Abo erforderlich',
      'error.subscriptionRequired.body': 'Dieser Schlüssel ist gültig, aber nicht von einem aktiven OpenCode-Go-Abo abgedeckt. Prüfe dein Abo (Go, Go Plus oder Go Teams) in der OpenCode-Konsole und versuche es erneut.',
      'error.busy.title': 'Nutzungsdienst ist ausgelastet',
      'error.busy.body': 'OpenCode begrenzt gerade die Abfragen. Warte einen Moment und versuche es erneut.',
      'error.unavailable.title': 'Nutzungsdienst ist nicht erreichbar',
      'error.unavailable.body': 'OpenCode hat gerade keine Nutzungsdaten geliefert. Pulse versucht es automatisch erneut.',
      'error.offline.title': 'Keine Verbindung zum Nutzungsdienst',
      'error.offline.body': 'Prüfe deine Internetverbindung. Pulse kontaktiert nur opencode.ai mit deinem Schlüssel.',
      'error.hostUnreachable.title': 'Plugin-Host antwortet nicht',
      'error.hostUnreachable.body': 'Die lokale Route hat nicht geantwortet. Prüfe, ob OpenCode Go Pulse unter Plugins aktiviert ist, und versuche es erneut.',
      'error.forbidden.title': 'Diese Seite darf die Nutzung nicht lesen',
      'error.forbidden.body': 'Öffne den Tracker im angemeldeten DSH-Fenster.',
      'error.credentialError.title': 'Gespeicherter Schlüssel konnte nicht gelesen werden',
      'error.credentialError.body': 'DSH konnte den Zugangsdaten-Speicher nicht lesen. Prüfe Einstellungen → Modelle und versuche es erneut.',
      'error.internal.title': 'Der Tracker hat einen internen Fehler festgestellt',
      'error.internal.body': 'Lade DSH neu oder prüfe, ob OpenCode Go Pulse unter Plugins aktiv ist, und versuche es erneut.',
      'error.unexpected.title': 'Nutzung konnte nicht gelesen werden',
      'error.unexpected.body': 'OpenCode hat unerwartet geantwortet. Versuche es gleich noch einmal.',
    }

    const CSS = `
.ogp-anchor {
  anchor-name: var(--ogp-anchor);
  display: inline-flex;
  min-width: 0;
  font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px);
  line-height: calc(20px + var(--dsh-content-font-delta-secondary, 0px));
}

.ogp-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  height: 22px;
  max-width: 100%;
  margin: 0;
  padding: 0 8px;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-variant-numeric: tabular-nums;
  line-height: inherit;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.ogp-chip:hover,
.ogp-chip--open {
  background: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent));
  color: var(--dsw-alias-label-primary);
}

.ogp-chip:active {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent);
}

.ogp-chip:focus-visible,
.ogp-icon-button:focus-visible,
.ogp-retry:focus-visible,
.ogp-alert-toggle:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}

.ogp-glyph {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
}

.ogp-glyph svg {
  display: block;
  overflow: visible;
}

.ogp-chip .ogp-glyph {
  color: var(--dsw-alias-label-secondary);
  transition: color 120ms ease;
}

.ogp-chip:hover .ogp-glyph,
.ogp-chip--open .ogp-glyph {
  color: var(--dsw-alias-label-primary);
}

.ogp-glyph--loading {
  animation: ogp-breathe 1.8s ease-in-out infinite;
}

.ogp-name {
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}

.ogp-stale-mark {
  display: inline-flex;
  align-items: center;
  color: var(--ogp-tone);
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.ogp-status-dot {
  display: inline-block;
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ogp-tone);
}

.ogp-readings {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: 2px;
}

.ogp-reading {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
}

.ogp-reading-label {
  color: var(--dsw-alias-label-secondary);
}

.ogp-reading-value {
  color: var(--dsw-alias-label-primary);
  font-weight: 550;
}

.ogp-chip-status {
  color: var(--dsw-alias-label-secondary);
}

.ogp-tone-normal {
  --ogp-tone: color-mix(in srgb, var(--dsw-alias-state-success-primary) 50%, var(--dsw-alias-label-primary));
}

.ogp-tone-warn {
  --ogp-tone: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 50%, var(--dsw-alias-label-primary));
}

.ogp-tone-critical {
  --ogp-tone: color-mix(in srgb, var(--dsw-alias-state-error-primary) 50%, var(--dsw-alias-label-primary));
}

.ogp-panel {
  position: fixed;
  position-anchor: var(--ogp-anchor);
  z-index: 1200;
  box-sizing: border-box;
  width: max-content;
  min-width: min(376px, calc(100vw - 24px));
  max-width: min(376px, calc(100vw - 24px));
  max-height: calc(100dvh - 24px);
  margin: 0;
  padding: 16px;
  overflow-x: hidden;
  overflow-y: auto;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-label-secondary);
  box-shadow: var(--dsw-elevation-prominent, 0 16px 40px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(20px));
  font-family: var(--dsh-font-family-base, inherit);
  font-size: 12px;
  line-height: 18px;
  text-align: left;
  font-variant-numeric: tabular-nums;
  cursor: default;
  top: auto;
  bottom: calc(anchor(top) + 10px);
  left: anchor(left);
  right: 12px;
  align-self: end;
  justify-self: start;
  height: fit-content;
  outline: none;
  position-try-fallbacks: --ogp-panel-below, --ogp-panel-wide-below, --ogp-panel-tall;
}

@position-try --ogp-panel-below {
  top: calc(anchor(bottom) + 10px);
  bottom: auto;
  max-height: calc(100dvh - 24px);
  align-self: start;
}

@position-try --ogp-panel-wide-below {
  top: calc(anchor(bottom) + 10px);
  bottom: 12px;
  left: 12px;
  right: 12px;
  max-height: calc(100dvh - 24px);
  align-self: start;
  justify-self: safe end;
}

@position-try --ogp-panel-tall {
  position-area: none;
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  bottom: 12px;
  left: anchor(left);
  right: 12px;
  height: fit-content;
  max-height: calc(100dvh - 12px - max(12px, var(--dsh-frame-overlay-top, 12px)));
  align-self: safe start;
  justify-self: start;
}

@position-try --ogp-toast-tall {
  position-area: none;
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  bottom: auto;
  left: 12px;
  right: 12px;
  width: auto;
  max-height: calc(100dvh - 12px - max(12px, var(--dsh-frame-overlay-top, 12px)));
  align-self: start;
  justify-self: end;
}

.ogp-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.ogp-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.ogp-brand-glyph {
  display: grid;
  place-items: center;
  flex: none;
  width: 22px;
  height: 22px;
  color: var(--dsw-alias-label-secondary);
}

.ogp-brand-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ogp-title {
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.005em;
  line-height: 18px;
}

.ogp-subtitle {
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}

.ogp-actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 2px;
  margin: -3px -4px 0 0;
}

.ogp-icon-button {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.ogp-icon-button:hover:not([aria-disabled="true"]) {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
  color: var(--dsw-alias-label-primary);
}

.ogp-icon-button[aria-disabled="true"] {
  opacity: 0.42;
  cursor: default;
}

.ogp-spin {
  animation: ogp-spin 900ms linear infinite;
}

.ogp-rule {
  height: 1px;
  margin: 14px 0 12px;
  border: 0;
  background: var(--dsw-alias-border-l1);
}

.ogp-windows {
  display: flex;
  flex-direction: column;
  gap: 15px;
  padding: 2px 0 0;
}

.ogp-window {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ogp-window-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.ogp-window-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.ogp-window-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
}

.ogp-window-value {
  display: inline-flex;
  align-items: baseline;
  flex: none;
  color: var(--dsw-alias-label-primary);
  font-size: 22px;
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 26px;
}

.ogp-window-unit {
  margin-left: 2px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0;
}

.ogp-meter {
  position: relative;
  height: 4px;
  margin-top: 7px;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 11%, transparent);
}

.ogp-meter-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--dsw-alias-label-primary);
  opacity: 0.72;
  transition: width 320ms cubic-bezier(0.22, 0.8, 0.3, 1);
}

.ogp-window-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 17px;
  margin-top: 7px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}

.ogp-reset {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  min-width: 0;
}

.ogp-flag {
  display: inline-flex;
  align-items: center;
  flex: none;
  color: var(--ogp-tone);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
}

.ogp-reset-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}

.ogp-reset-value {
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  white-space: nowrap;
}

.ogp-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.ogp-trend-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}

.ogp-trend-title {
  flex: none;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  font-weight: 600;
  line-height: 17px;
}

.ogp-trend-note {
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 15px;
  text-align: right;
}

.ogp-trend-row {
  display: grid;
  grid-template-columns: minmax(52px, auto) 84px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  min-height: 25px;
}

.ogp-trend-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}

.ogp-trend-summary {
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ogp-spark {
  display: block;
  overflow: visible;
  color: var(--dsw-alias-label-secondary);
}

.ogp-spark-base {
  stroke: currentColor;
  stroke-width: 1;
  opacity: 0.16;
}

.ogp-spark-line {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ogp-spark-dot {
  fill: currentColor;
}

.ogp-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 15px;
}

.ogp-banner {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin-bottom: 14px;
  padding: 10px 11px;
  border: 1px solid color-mix(in srgb, var(--ogp-tone) 32%, var(--dsw-alias-border-l1));
  border-radius: 12px;
  background: color-mix(in srgb, var(--ogp-tone) 10%, var(--dsw-alias-bg-layer-1));
  color: var(--ogp-tone);
}

.ogp-banner-icon,
.ogp-empty-mark {
  flex: none;
  display: inline-flex;
  margin-top: 1px;
}

.ogp-banner-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ogp-banner-title {
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  font-weight: 620;
  line-height: 17px;
}

.ogp-banner-body {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}

.ogp-loading,
.ogp-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 14px 16px;
  text-align: center;
}

.ogp-loading {
  gap: 11px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
}

.ogp-loading .ogp-glyph {
  color: var(--dsw-alias-label-secondary);
}

.ogp-empty-mark {
  margin: 0 0 10px;
  color: var(--ogp-tone);
}

.ogp-empty-title {
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  font-weight: 650;
  line-height: 19px;
}

.ogp-empty-body {
  max-width: 31ch;
  margin: 6px 0 14px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
}

.ogp-retry {
  height: 30px;
  margin: 0;
  padding: 0 15px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 120ms ease;
}

.ogp-retry:hover:not([aria-disabled="true"]) {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, var(--dsw-alias-bg-layer-2));
}

.ogp-retry[aria-disabled="true"] {
  opacity: 0.5;
  cursor: default;
}

.ogp-preferences {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 13px;
}

.ogp-alert-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  text-align: left;
  cursor: pointer;
}

.ogp-switch {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  width: 28px;
  height: 16px;
  padding: 2px;
  box-sizing: border-box;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 16%, transparent);
  transition: background-color 120ms ease;
}

.ogp-switch-thumb {
  display: block;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2));
  box-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 24%, transparent);
  transition: transform 140ms ease;
}

.ogp-alert-toggle[aria-checked="true"] .ogp-switch {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 62%, transparent);
}

.ogp-alert-toggle[aria-checked="true"] .ogp-switch-thumb {
  transform: translateX(12px);
}

.ogp-preference-note {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 15px;
}

.ogp-alert-toast {
  position: fixed;
  position-anchor: var(--ogp-anchor);
  z-index: 1190;
  box-sizing: border-box;
  width: max-content;
  max-width: min(344px, calc(100vw - 24px));
  top: auto;
  bottom: calc(anchor(top) + 10px);
  left: anchor(left);
  right: 12px;
  align-self: end;
  justify-self: start;
  height: fit-content;
  position-try-fallbacks: --ogp-panel-below, --ogp-panel-wide-below, --ogp-toast-tall;
}

@supports not (anchor-name: --x) {
  .ogp-alert-toast {
    top: max(12px, var(--dsh-frame-overlay-top, 12px));
    bottom: auto;
    left: auto;
    right: 12px;
    width: min(344px, calc(100vw - 24px));
    max-width: calc(100vw - 24px);
  }
}

.ogp-alert-box {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  box-sizing: border-box;
  padding: 10px 8px 10px 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2));
  box-shadow: var(--dsw-elevation-prominent, 0 16px 40px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(20px));
}

.ogp-alert-inline {
  margin-bottom: 14px;
}

.ogp-alert-inline .ogp-alert-box {
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: none;
}

.ogp-alert-list {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.ogp-alert-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}

.ogp-alert-row .ogp-status-dot {
  margin-top: 5px;
}

.ogp-alert-text {
  min-width: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 11.5px;
  line-height: 16px;
  overflow-wrap: anywhere;
}

.ogp-alert-box .ogp-icon-button {
  flex: none;
  width: 24px;
  height: 24px;
  margin: -3px -2px 0 0;
}

.ogp-trend-building {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 4px 0 1px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
}

.ogp-trend-building .ogp-glyph {
  flex: none;
  color: var(--dsw-alias-label-secondary);
}

@keyframes ogp-spin {
  to { transform: rotate(360deg); }
}

@keyframes ogp-breathe {
  0%, 100% { opacity: 0.45; }
  50% { opacity: 1; }
}

@media (max-width: 767px) {
  .ogp-anchor {
    flex: none;
  }
  .ogp-name {
    display: none;
  }
}

@media (max-width: 520px) {
  .ogp-chip {
    gap: 4px;
    padding: 0 4px;
  }
  .ogp-reading-label {
    display: none;
  }
  .ogp-readings {
    gap: 4px;
    margin-left: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ogp-spin,
  .ogp-glyph--loading {
    animation: none;
  }
  .ogp-chip,
  .ogp-icon-button,
  .ogp-meter-fill,
  .ogp-retry,
  .ogp-switch,
  .ogp-switch-thumb {
    transition: none;
  }
}
`

    function localeTag(locale) {
      if (locale === 'de') return 'de-DE'
      if (locale === 'zh') return 'zh-CN'
      return locale || 'en-GB'
    }

    function formatPercent(value, locale) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '–'
      const rounded = Math.round(value * 10) / 10
      if (Number.isInteger(rounded)) return String(rounded)
      try {
        return new Intl.NumberFormat(localeTag(locale), { maximumFractionDigits: 1 }).format(rounded)
      } catch {
        return rounded.toFixed(1)
      }
    }

    function formatNumber(value, locale) {
      try {
        return new Intl.NumberFormat(localeTag(locale), { maximumFractionDigits: 2 }).format(value)
      } catch {
        return String(value)
      }
    }

    function formatClock(milliseconds, locale) {
      try {
        return new Intl.DateTimeFormat(localeTag(locale), {
          hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        }).format(milliseconds)
      } catch {
        return new Date(milliseconds).toLocaleTimeString()
      }
    }

    function formatDateTime(milliseconds, locale) {
      try {
        return new Intl.DateTimeFormat(localeTag(locale), {
          dateStyle: 'medium', timeStyle: 'short',
        }).format(milliseconds)
      } catch {
        return new Date(milliseconds).toLocaleString()
      }
    }

    function formatDuration(milliseconds, t) {
      const seconds = Math.max(0, Math.floor(milliseconds / 1000))
      if (seconds < 60) return t('duration.seconds', { value: seconds })
      const minutes = Math.floor(seconds / 60)
      if (minutes < 60) return t('duration.minutes', { value: minutes })
      const hours = Math.floor(minutes / 60)
      if (hours < 24) {
        const remainingMinutes = minutes % 60
        return remainingMinutes > 0
          ? t('duration.hoursMinutes', { hours, minutes: remainingMinutes })
          : t('duration.hours', { value: hours })
      }
      const days = Math.floor(hours / 24)
      const remainingHours = hours % 24
      return remainingHours > 0
        ? t('duration.daysHours', { days, hours: remainingHours })
        : t('duration.days', { value: days })
    }

    function formatCountdown(resetsAtMs, now, t) {
      const difference = resetsAtMs - now
      if (difference <= 0) return t('resetting')
      if (difference < 60_000) return t('duration.underMinute')
      return formatDuration(difference, t)
    }

    function formatUpdated(fetchedAt, now, t, locale) {
      const age = now - fetchedAt
      if (age >= 0 && age < 5_000) return t('updated.justNow')
      return t('updated.at', { time: formatClock(fetchedAt, locale) })
    }

    function toneForPercent(percent, meta) {
      const warn = typeof meta?.warnPercent === 'number' ? meta.warnPercent : 75
      const critical = typeof meta?.criticalPercent === 'number' ? meta.criticalPercent : 90
      if (percent >= critical) return 'critical'
      if (percent >= warn) return 'warn'
      return 'normal'
    }

    function toneForWindow(window, meta) {
      if (!window || typeof window !== 'object') return 'normal'
      if (typeof window.status === 'string' && window.status.toLowerCase() !== 'ok') return 'critical'
      return toneForPercent(typeof window.percent === 'number' ? window.percent : 0, meta)
    }

    function worstTone(data) {
      let worst = 'normal'
      for (const key of WINDOW_KEYS) {
        const tone = toneForWindow(data.windows?.[key], data.meta)
        if (TONE_RANK[tone] > TONE_RANK[worst]) worst = tone
      }
      return worst
    }

    function browserStorage() {
      try {
        if (typeof localStorage === 'undefined') return null
        return localStorage
      } catch {
        return null
      }
    }

    function storageRead(key) {
      const storage = browserStorage()
      if (storage === null) return { available: false, value: null }
      try {
        return { available: true, value: storage.getItem(key) }
      } catch {
        return { available: false, value: null }
      }
    }

    function storageWrite(key, value) {
      const storage = browserStorage()
      if (storage === null) return false
      try {
        storage.setItem(key, value)
        return true
      } catch {
        return false
      }
    }

    function parseAlertState(raw) {
      if (raw === null || raw === undefined) return null
      try {
        const parsed = JSON.parse(raw)
        return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
      } catch {
        return null
      }
    }

    function alertStorageChange(key) {
      return {
        preference: key === null || key === ALERT_PREFERENCE_KEY,
        state: key === null || key === ALERT_STATE_KEY,
      }
    }

    function shouldEvaluateAlerts(enabled, visibilityState) {
      return enabled === true && visibilityState === 'visible'
    }

    function shouldEvaluateAlertsFromStorage(enabled, visibilityState) {
      return shouldEvaluateAlerts(enabled, visibilityState) && readAlertsPreference()
    }

    function runWithAlertLock(task) {
      let ran = false
      const run = () => {
        if (ran) return
        ran = true
        task()
      }
      try {
        const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
        if (locks !== undefined && locks !== null && typeof locks.request === 'function') {
          Promise.resolve(locks.request(ALERT_LOCK_NAME, () => run())).catch(run)
          return
        }
      } catch {
        // Fall through to local evaluation.
      }
      run()
    }

    function readAlertsPreference() {
      if (alertsPreferenceDirty) {
        if (storageWrite(ALERT_PREFERENCE_KEY, alertsPreferenceFallback === true ? '1' : '0')) {
          alertsPreferenceDirty = false
        }
        return alertsPreferenceFallback === true
      }
      const stored = storageRead(ALERT_PREFERENCE_KEY)
      if (!stored.available) return alertsPreferenceFallback === true
      alertsPreferenceFallback = stored.value === '1'
      return alertsPreferenceFallback
    }

    function writeAlertsPreference(enabled) {
      const next = enabled === true
      alertsPreferenceFallback = next
      if (storageWrite(ALERT_PREFERENCE_KEY, next ? '1' : '0')) {
        alertsPreferenceDirty = false
      } else {
        // Blocked, full or disabled storage: keep the switch working for this
        // page lifetime and flush the preference when storage returns.
        alertsPreferenceDirty = true
      }
    }

    function readAlertState() {
      if (alertStateDirty) {
        if (alertStateFallback !== null && storageWrite(ALERT_STATE_KEY, alertStateFallback)) {
          alertStateDirty = false
        }
        return parseAlertState(alertStateFallback)
      }
      const stored = storageRead(ALERT_STATE_KEY)
      if (!stored.available) return parseAlertState(alertStateFallback)
      alertStateFallback = stored.value
      return parseAlertState(stored.value)
    }

    function writeAlertState(state) {
      let raw
      try {
        raw = JSON.stringify(state)
      } catch {
        return
      }
      if (typeof raw !== 'string') return
      alertStateFallback = raw
      if (storageWrite(ALERT_STATE_KEY, raw)) {
        alertStateDirty = false
      } else {
        // Keep latches in memory so the running page still de-duplicates.
        alertStateDirty = true
      }
    }

    function readNotificationPermission() {
      try {
        if (typeof Notification === 'undefined') return 'unsupported'
        const permission = Notification.permission
        return permission === 'granted' || permission === 'denied' || permission === 'default'
          ? permission
          : 'unsupported'
      } catch {
        return 'unsupported'
      }
    }

    function requestNotificationPermission(onChange) {
      try {
        if (readNotificationPermission() !== 'default') return
        if (typeof Notification.requestPermission !== 'function') return
        const result = Notification.requestPermission(() => onChange(readNotificationPermission()))
        if (result !== null && typeof result === 'object' && typeof result.then === 'function') {
          result.then(
            () => onChange(readNotificationPermission()),
            () => onChange(readNotificationPermission()),
          )
        }
      } catch {
        onChange(readNotificationPermission())
      }
    }

    function alertThresholds(meta) {
      const warn = typeof meta?.warnPercent === 'number' && Number.isFinite(meta.warnPercent)
        ? meta.warnPercent
        : 75
      let critical = typeof meta?.criticalPercent === 'number' && Number.isFinite(meta.criticalPercent)
        ? meta.criticalPercent
        : 90
      if (!(critical > warn)) critical = Math.min(100, warn + 1)
      return { warnPercent: warn, criticalPercent: critical }
    }

    function emptyAlertWindowState() {
      return { cycle: null, warned: false, critical: false }
    }

    function normalizeAlertWindowState(state) {
      if (state === null || typeof state !== 'object') return emptyAlertWindowState()
      return {
        cycle: typeof state.cycle === 'string' ? state.cycle : null,
        warned: state.warned === true,
        critical: state.critical === true,
      }
    }

    /**
     * Pure alert decision engine. One evaluation consumes a successful usage
     * payload and returns the alerts that crossed a threshold. It keeps only
     * per-window cycle markers and alert latches, so the same state can be
     * persisted and replayed without replaying old alerts. Failed or stale
     * payloads are ignored without touching the latches.
     */
    class AlertEngine {
      constructor(stored) {
        this.hydrate(stored)
      }

      hydrate(stored) {
        const windows = stored !== null && typeof stored === 'object'
          && stored.version === 1 && stored.windows !== null && typeof stored.windows === 'object'
          ? stored.windows
          : null
        this.windows = {}
        for (const key of WINDOW_KEYS) {
          this.windows[key] = normalizeAlertWindowState(windows === null ? null : windows[key])
        }
      }

      snapshot() {
        const windows = {}
        for (const key of WINDOW_KEYS) windows[key] = { ...this.windows[key] }
        return { version: 1, windows }
      }

      evaluate(body) {
        if (body === null || typeof body !== 'object') return []
        if (body.ok !== true || body.source === 'stale') return []
        if (body.windows === null || typeof body.windows !== 'object') return []
        const { warnPercent, criticalPercent } = alertThresholds(body.meta)
        const alerts = []
        for (const key of WINDOW_KEYS) {
          const window = body.windows[key]
          if (window === null || typeof window !== 'object') continue
          if (typeof window.percent !== 'number' || !Number.isFinite(window.percent)) continue
          const cycle = typeof window.resetsAt === 'string' && window.resetsAt !== ''
            ? window.resetsAt
            : null
          if (cycle === null) continue
          const resetsAtMs = typeof window.resetsAtMs === 'number' && Number.isFinite(window.resetsAtMs)
            ? window.resetsAtMs
            : Date.parse(cycle)
          if (!Number.isFinite(resetsAtMs)) continue
          const percent = window.percent
          const limited = typeof window.status === 'string' && window.status.toLowerCase() !== 'ok'
          const entry = this.windows[key]
          if (entry.cycle !== cycle) {
            entry.cycle = cycle
            entry.warned = false
            entry.critical = false
          }
          const atWarn = percent >= warnPercent
          // A non-ok status shares the critical latch while it persists. The
          // first ok reading below the critical threshold clears the latch,
          // which re-arms both critical and limit alerts for this cycle.
          const atCritical = limited || percent >= criticalPercent
          if (!atWarn) entry.warned = false
          if (!atCritical) entry.critical = false
          if (atCritical) {
            if (!entry.critical) {
              entry.critical = true
              if (atWarn) entry.warned = true
              alerts.push({
                window: key,
                kind: limited ? 'limit' : 'critical',
                percent,
                resetsAt: cycle,
                resetsAtMs,
              })
            }
          } else if (atWarn && !entry.warned) {
            entry.warned = true
            alerts.push({ window: key, kind: 'warn', percent, resetsAt: cycle, resetsAtMs })
          }
        }
        return alerts
      }
    }

    function alertTone(kind) {
      return kind === 'warn' ? 'warn' : 'critical'
    }

    function alertPreferenceNote(enabled, permission, t) {
      if (!enabled) return t('alerts.off')
      if (permission === 'granted') return t('alerts.on.granted')
      if (permission === 'denied') return t('alerts.on.denied')
      if (permission === 'unsupported') return t('alerts.on.unsupported')
      return t('alerts.on.default')
    }

    function alertMessage(alert, t, locale) {
      return t('alert.message', {
        window: t('window.' + alert.window),
        percent: formatPercent(alert.percent, locale) + '%',
        time: formatDateTime(alert.resetsAtMs, locale),
      })
    }

    function showBrowserNotification(alert, t, locale) {
      if (readNotificationPermission() !== 'granted') return
      try {
        new Notification(
          t('alert.notificationTitle', {
            window: t('window.' + alert.window),
            percent: formatPercent(alert.percent, locale) + '%',
          }),
          {
            body: t('alert.notificationBody', { time: formatDateTime(alert.resetsAtMs, locale) }),
            tag: 'opencode-go-pulse-' + alert.window + '-' + alert.kind,
          },
        )
      } catch {
        // Some browser shells cannot construct notifications; the in-app
        // alert remains the reliable channel.
      }
    }

    function errorCopy(code, t) {
      switch (code) {
        case 'not-configured':
          return { title: t('error.notConfigured.title'), body: t('error.notConfigured.body') }
        case 'unauthorized':
          return { title: t('error.unauthorized.title'), body: t('error.unauthorized.body') }
        case 'subscription-required':
          return { title: t('error.subscriptionRequired.title'), body: t('error.subscriptionRequired.body') }
        case 'rate-limited':
          return { title: t('error.busy.title'), body: t('error.busy.body') }
        case 'upstream-unavailable':
          return { title: t('error.unavailable.title'), body: t('error.unavailable.body') }
        case 'timeout':
        case 'network':
          return { title: t('error.offline.title'), body: t('error.offline.body') }
        case 'host-unreachable':
          return { title: t('error.hostUnreachable.title'), body: t('error.hostUnreachable.body') }
        case 'forbidden':
          return { title: t('error.forbidden.title'), body: t('error.forbidden.body') }
        case 'credential-error':
          return { title: t('error.credentialError.title'), body: t('error.credentialError.body') }
        case 'internal-error':
        case 'unavailable':
          return { title: t('error.internal.title'), body: t('error.internal.body') }
        default:
          return { title: t('error.unexpected.title'), body: t('error.unexpected.body') }
      }
    }

    function shortErrorLabel(code, t) {
      switch (code) {
        case 'not-configured':
          return t('chip.error.notConfigured')
        case 'unauthorized':
          return t('chip.error.unauthorized')
        case 'subscription-required':
          return t('chip.error.subscriptionRequired')
        case 'rate-limited':
          return t('chip.error.busy')
        case 'timeout':
        case 'network':
          return t('chip.error.offline')
        case 'host-unreachable':
          return t('chip.error.hostUnreachable')
        case 'upstream-unavailable':
          return t('chip.error.unavailable')
        case 'credential-error':
        case 'forbidden':
        case 'invalid-response':
        case 'http-error':
        case 'internal-error':
        case 'unavailable':
          return t('chip.error.other')
        default:
          return t('chip.error.other')
      }
    }

    const MARK_BARS = [
      { x: 2, y: 7, height: 9, opacity: 0.52 },
      { x: 8, y: 1, height: 15, opacity: 0.95 },
      { x: 14, y: 4, height: 12, opacity: 0.72 },
    ]

    function pulseMark(loading = false) {
      return h(
        'span',
        { className: 'ogp-glyph' + (loading ? ' ogp-glyph--loading' : ''), 'aria-hidden': 'true' },
        h(
          'svg',
          { viewBox: '0 0 19 16', width: 16, height: 14, focusable: 'false' },
          MARK_BARS.map(bar => h('rect', {
            key: bar.x,
            x: bar.x,
            y: bar.y,
            width: 3.2,
            height: bar.height,
            rx: 1.6,
            fill: 'currentColor',
            opacity: bar.opacity,
          })),
        ),
      )
    }

    function iconRefresh(spinning) {
      return h(
        'svg',
        {
          viewBox: '0 0 16 16', width: 15, height: 15, fill: 'none', stroke: 'currentColor',
          strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
          className: spinning ? 'ogp-spin' : undefined, 'aria-hidden': 'true',
        },
        h('path', { d: 'M13.1 8a5.1 5.1 0 1 1-1.49-3.61' }),
        h('path', { d: 'M13.1 2.9v2.7h-2.7' }),
      )
    }

    function iconClose() {
      return h(
        'svg',
        {
          viewBox: '0 0 16 16', width: 15, height: 15, fill: 'none', stroke: 'currentColor',
          strokeWidth: 1.5, strokeLinecap: 'round', 'aria-hidden': 'true',
        },
        h('path', { d: 'M4 4l8 8M12 4l-8 8' }),
      )
    }

    function iconAlert() {
      return h(
        'svg',
        {
          viewBox: '0 0 18 18', width: 17, height: 17, fill: 'none', stroke: 'currentColor',
          strokeWidth: 1.5, strokeLinecap: 'round', 'aria-hidden': 'true',
        },
        h('circle', { cx: 9, cy: 9, r: 7 }),
        h('path', { d: 'M9 5.2v4.6' }),
        h('circle', { cx: 9, cy: 12.35, r: 0.8, fill: 'currentColor', stroke: 'none' }),
      )
    }

    function renderAlertBox(alerts, t, locale, onDismiss) {
      return h(
        'div',
        { className: 'ogp-alert-box' },
        h(
          'div',
          { className: 'ogp-alert-list' },
          alerts.map(alert => h(
            'div',
            {
              key: alert.id,
              className: 'ogp-alert-row ogp-tone-' + alertTone(alert.kind),
              role: alert.kind === 'warn' ? 'status' : 'alert',
              'aria-live': alert.kind === 'warn' ? 'polite' : 'assertive',
              'aria-atomic': 'true',
            },
            h('span', { className: 'ogp-status-dot', 'aria-hidden': 'true' }),
            h('span', { className: 'ogp-alert-text' }, alertMessage(alert, t, locale)),
          )),
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'ogp-icon-button',
            'aria-label': t('alerts.dismiss'),
            title: t('alerts.dismiss'),
            onClick: onDismiss,
          },
          iconClose(),
        ),
      )
    }

    function sparklineGeometry(series) {
      const points = Array.isArray(series)
        ? series.filter(point => Array.isArray(point) && point.length === 2
          && Number.isFinite(point[0]) && Number.isFinite(point[1]))
        : []
      if (points.length === 0) return null
      const width = 84
      const height = 22
      const padX = 3
      const padY = 4
      const firstTime = points[0][0]
      const lastTime = points[points.length - 1][0]
      const timeSpan = lastTime - firstTime
      let minPercent = Math.min(...points.map(point => point[1]))
      let maxPercent = Math.max(...points.map(point => point[1]))
      if (minPercent === maxPercent) {
        minPercent -= 1
        maxPercent += 1
      }
      const coordinates = points.map(([time, percent]) => {
        const x = points.length === 1 || timeSpan <= 0
          ? width - padX
          : padX + ((time - firstTime) / timeSpan) * (width - padX * 2)
        const y = height - padY - ((percent - minPercent) / (maxPercent - minPercent)) * (height - padY * 2)
        return [x, y]
      })
      return {
        d: coordinates.map(([x, y], index) => (index === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2)).join(' '),
        last: coordinates[coordinates.length - 1],
      }
    }

    function Sparkline({ series }) {
      const geometry = sparklineGeometry(series)
      return h(
        'svg',
        {
          className: 'ogp-spark', viewBox: '0 0 84 22', width: 84, height: 22,
          focusable: 'false', 'aria-hidden': 'true',
        },
        h('line', { className: 'ogp-spark-base', x1: 3, y1: 11, x2: 81, y2: 11 }),
        geometry !== null
          ? h('path', { className: 'ogp-spark-line', d: geometry.d })
          : null,
        geometry !== null
          ? h('circle', { className: 'ogp-spark-dot', cx: geometry.last[0], cy: geometry.last[1], r: 2.15 })
          : null,
      )
    }

    function useLocaleSnapshot(locale) {
      const [snapshot, setSnapshot] = useState(() => locale.getSnapshot())
      useEffect(() => {
        const update = () => setSnapshot(locale.getSnapshot())
        update()
        return locale.subscribe(update)
      }, [locale])
      return snapshot
    }

    function PulseTracker({ t, locale }) {
      const [data, setData] = useState(null)
      const [error, setError] = useState(null)
      const [loading, setLoading] = useState(true)
      const [refreshing, setRefreshing] = useState(false)
      const [open, setOpen] = useState(false)
      const [now, setNow] = useState(() => Date.now())
      const [alertsEnabled, setAlertsEnabled] = useState(readAlertsPreference)
      const [notificationPermission, setNotificationPermission] = useState(readNotificationPermission)
      const [alerts, setAlerts] = useState([])
      const [alertEngine] = useState(() => new AlertEngine(readAlertState()))
      const rootRef = useRef(null)
      const panelRef = useRef(null)
      const buttonRef = useRef(null)
      const requestSequence = useRef(0)
      const refreshingRef = useRef(false)
      const alertsEnabledRef = useRef(alertsEnabled)
      const alertSequence = useRef(0)
      const copyRef = useRef({ t, locale })
      copyRef.current = { t, locale }
      const reactId = useId()
      const cleanId = reactId.replace(/[^a-zA-Z0-9_-]/g, '') || 'root'
      const anchorName = '--ogp-anchor-' + cleanId
      const panelId = 'ogp-panel-' + cleanId
      const alertPreferenceNoteId = 'ogp-alert-preference-' + cleanId
      const alertLimitNoteId = 'ogp-alert-limit-' + cleanId

      const pushAlerts = useCallback(events => {
        if (events.length === 0) return
        const added = events.map(event => ({ ...event, id: ++alertSequence.current }))
        setAlerts(previous => {
          const next = previous.concat(added)
          return next.length > ALERT_MAX_VISIBLE ? next.slice(next.length - ALERT_MAX_VISIBLE) : next
        })
        const { t: translate, locale: activeLocale } = copyRef.current
        for (const event of added) showBrowserNotification(event, translate, activeLocale)
      }, [])

      const evaluateAlerts = useCallback(body => {
        const visibility = () => (typeof document === 'undefined' ? 'visible' : document.visibilityState)
        if (!shouldEvaluateAlertsFromStorage(alertsEnabledRef.current, visibility())) return
        runWithAlertLock(() => {
          // Re-check inside the cross-tab lock: another tab may have switched
          // alerts off in storage (the React ref can lag behind the storage
          // event), or the page may have become hidden while waiting.
          if (!shouldEvaluateAlertsFromStorage(alertsEnabledRef.current, visibility())) return
          // Re-read the shared latches before deciding so a second tab that
          // persisted an alert does not emit the same notification again.
          const stored = readAlertState()
          if (stored !== null) alertEngine.hydrate(stored)
          const before = JSON.stringify(alertEngine.snapshot())
          const events = alertEngine.evaluate(body)
          const afterState = alertEngine.snapshot()
          if (JSON.stringify(afterState) !== before) writeAlertState(afterState)
          if (events.length > 0) pushAlerts(events)
        })
      }, [alertEngine, pushAlerts])

      const syncAlertsFromStorage = useCallback(event => {
        const changed = alertStorageChange(event.key)
        if (changed.preference) {
          const enabled = readAlertsPreference()
          alertsEnabledRef.current = enabled
          setAlertsEnabled(enabled)
          setNotificationPermission(readNotificationPermission())
          if (!enabled) setAlerts([])
        }
        if (changed.state) {
          alertEngine.hydrate(readAlertState())
        } else if (changed.preference) {
          const stored = readAlertState()
          if (stored !== null) alertEngine.hydrate(stored)
        }
      }, [alertEngine])

      useEffect(() => {
        if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return
        window.addEventListener('storage', syncAlertsFromStorage)
        return () => window.removeEventListener('storage', syncAlertsFromStorage)
      }, [syncAlertsFromStorage])

      const load = useCallback(async ({ fresh = false, manual = false } = {}) => {
        // A manual refresh owns the request slot until it settles. Background
        // polling and visibility refreshes must not supersede its sequence.
        if (!manual && refreshingRef.current) return
        const sequence = ++requestSequence.current
        if (manual) {
          refreshingRef.current = true
          setRefreshing(true)
        }
        try {
          const response = await fetch(API_URL + (fresh ? '?fresh=1' : ''), {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' },
          })
          let body = null
          try {
            body = await response.json()
          } catch {
            body = null
          }
          if (sequence !== requestSequence.current) return
          if (!response.ok || body === null || typeof body !== 'object') {
            setError(
              body !== null && typeof body === 'object' && body.error && typeof body.error.code === 'string'
                ? body.error
                : { code: response.status === 403 ? 'forbidden' : 'host-unreachable' },
            )
            if (response.status === 403) setData(null)
          } else if (body.ok === true && body.windows && body.meta) {
            setData(body)
            setError(null)
            evaluateAlerts(body)
          } else {
            const nextError = body.error && typeof body.error.code === 'string'
              ? body.error
              : { code: 'internal-error' }
            setError(nextError)
            setData(body.lastGood && typeof body.lastGood === 'object' ? body.lastGood : null)
          }
        } catch (requestError) {
          if (requestError?.name === 'AbortError') return
          if (sequence !== requestSequence.current) return
          setError({ code: 'host-unreachable' })
        } finally {
          if (sequence === requestSequence.current) {
            setLoading(false)
            if (manual) {
              refreshingRef.current = false
              setRefreshing(false)
            }
          }
        }
      }, [evaluateAlerts])

      useEffect(() => {
        void load()
        return () => {
          requestSequence.current += 1
          refreshingRef.current = false
        }
      }, [load])

      const pollIntervalMs = data?.meta?.pollIntervalMs ?? 60_000
      useEffect(() => {
        let timer
        const tick = () => {
          if (document.visibilityState === 'visible') void load()
          timer = setTimeout(tick, Math.max(15_000, pollIntervalMs))
        }
        timer = setTimeout(tick, Math.max(15_000, pollIntervalMs))
        const onVisibility = () => {
          if (document.visibilityState === 'visible') {
            clearTimeout(timer)
            void load()
            timer = setTimeout(tick, Math.max(15_000, pollIntervalMs))
          }
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
          clearTimeout(timer)
          document.removeEventListener('visibilitychange', onVisibility)
        }
      }, [load, pollIntervalMs])

      useEffect(() => {
        if (!open) return
        setNow(Date.now())
        setNotificationPermission(readNotificationPermission())
        const timer = setInterval(() => setNow(Date.now()), 1_000)
        return () => clearInterval(timer)
      }, [open])

      useEffect(() => {
        if (!open) return
        const isInside = target => target instanceof Node
          && (rootRef.current?.contains(target) === true || panelRef.current?.contains(target) === true)
        const onPointerDown = event => {
          if (!(event.target instanceof Node)) return
          if (isInside(event.target)) return
          setOpen(false)
        }
        const onClick = event => {
          if (!(event.target instanceof Node)) return
          if (isInside(event.target)) return
          setOpen(false)
        }
        const onFocusOut = event => {
          // Tabbing out of the non-modal popover dismisses it, leaving focus
          // on the control the user tabbed to. A null relatedTarget means the
          // window lost focus or a focused button became unavailable.
          if (event.relatedTarget instanceof Node && !isInside(event.relatedTarget)) setOpen(false)
        }
        const onKeyDown = event => {
          if (event.key !== 'Escape') return
          // Never claim Escape after focus has already left the popover.
          if (!isInside(document.activeElement)) return
          event.preventDefault()
          event.stopPropagation()
          setOpen(false)
          buttonRef.current?.focus({ preventScroll: true })
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('click', onClick, true)
        document.addEventListener('keydown', onKeyDown, true)
        document.addEventListener('focusout', onFocusOut)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('click', onClick, true)
          document.removeEventListener('keydown', onKeyDown, true)
          document.removeEventListener('focusout', onFocusOut)
        }
      }, [open])

      useEffect(() => {
        if (!open) return
        panelRef.current?.focus({ preventScroll: true })
      }, [open])

      const closeAndRestore = useCallback(() => {
        setOpen(false)
        requestAnimationFrame(() => buttonRef.current?.focus({ preventScroll: true }))
      }, [])

      const refresh = useCallback(() => {
        if (refreshingRef.current || (loading && !data)) return
        void load({ fresh: true, manual: true })
      }, [load, loading, data])

      const toggleAlerts = useCallback(() => {
        const next = !alertsEnabledRef.current
        alertsEnabledRef.current = next
        setAlertsEnabled(next)
        writeAlertsPreference(next)
        if (!next) {
          setAlerts([])
          setNotificationPermission(readNotificationPermission())
          return
        }
        const permission = readNotificationPermission()
        setNotificationPermission(permission)
        // Only this explicit enable action may ask for browser notification
        // permission. Loading a saved preference never prompts.
        if (permission === 'default') requestNotificationPermission(setNotificationPermission)
      }, [])

      const dismissAlertsTo = useCallback(target => {
        setAlerts([])
        requestAnimationFrame(() => target?.focus({ preventScroll: true }))
      }, [])

      const meta = data?.meta ?? null
      const copy = error ? errorCopy(error.code, t) : null
      let chipTone = data ? worstTone(data) : 'normal'
      if (error) {
        if (!data) chipTone = error.code === 'not-configured' ? 'warn' : 'critical'
        else if (TONE_RANK[chipTone] < TONE_RANK.warn) chipTone = 'warn'
      }

      let chipAria
      if (data) {
        const base = t('chip.aria', {
          rolling: formatPercent(data.windows.rolling.percent, locale) + '%',
          weekly: formatPercent(data.windows.weekly.percent, locale) + '%',
          monthly: formatPercent(data.windows.monthly.percent, locale) + '%',
        })
        chipAria = copy ? t('chip.ariaStale', { base, reason: copy.title }) : base
      } else if (error) {
        chipAria = t('chip.ariaError', { reason: shortErrorLabel(error.code, t) })
      } else {
        chipAria = t('chip.ariaLoading')
      }

      const chip = h(
        'button',
        {
          ref: buttonRef,
          type: 'button',
          className: 'ogp-chip' + (open ? ' ogp-chip--open' : ''),
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          'aria-controls': open ? panelId : undefined,
          'aria-label': chipAria,
          title: copy ? copy.title : t('chip.tooltip'),
          onClick: () => setOpen(next => !next),
        },
        pulseMark(loading && !data && !error),
        h('span', { className: 'ogp-status-dot ogp-tone-' + chipTone, 'aria-hidden': 'true' }),
        h('span', { className: 'ogp-name' }, t('chip.name')),
        error && data
          ? h('span', { className: 'ogp-stale-mark', 'aria-hidden': 'true' }, '!')
          : null,
        data
          ? h(
              Fragment,
              null,
              h(
                'span',
                { className: 'ogp-readings' },
                WINDOW_KEYS.map(key => {
                  const window = data.windows[key]
                  return h(
                    'span',
                    { key, className: 'ogp-reading' },
                    h('span', { className: 'ogp-reading-label' }, t('chip.' + key)),
                    h('span', { className: 'ogp-reading-value' }, formatPercent(window.percent, locale) + '%'),
                  )
                }),
              ),
            )
          : h(
              'span',
              { className: 'ogp-chip-status' },
              loading ? t('chip.loading') : shortErrorLabel(error?.code ?? 'unknown', t),
            ),
      )

      let panel = null
      if (open) {
        const header = h(
          'div',
          { className: 'ogp-head' },
          h(
            'div',
            { className: 'ogp-brand' },
            h('span', { className: 'ogp-brand-glyph' }, pulseMark(loading && !data && !error)),
            h(
              'div',
              { className: 'ogp-brand-copy' },
              h('span', { className: 'ogp-title' }, t('panel.title')),
              h('span', { className: 'ogp-subtitle' }, t('panel.subtitle')),
            ),
          ),
          h(
            'div',
            { className: 'ogp-actions' },
            h(
              'button',
              {
                type: 'button',
                className: 'ogp-icon-button',
                'aria-label': refreshing ? t('refreshing') : t('refresh'),
                'aria-busy': refreshing,
                title: refreshing ? t('refreshing') : t('refresh'),
                'aria-disabled': refreshing || (loading && !data),
                onClick: refresh,
              },
              iconRefresh(refreshing),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'ogp-icon-button',
                'aria-label': t('close'),
                title: t('close'),
                onClick: closeAndRestore,
              },
              iconClose(),
            ),
          ),
        )

        let content
        if (!data && error) {
          content = h(
            'div',
            { className: 'ogp-empty ogp-tone-warn', role: 'alert' },
            h('span', { className: 'ogp-empty-mark' }, iconAlert()),
            h('div', { className: 'ogp-empty-title' }, copy.title),
            h('p', { className: 'ogp-empty-body' }, copy.body),
            h(
              'button',
              {
                type: 'button',
                className: 'ogp-retry',
                'aria-disabled': refreshing,
                onClick: refresh,
              },
              refreshing ? t('refreshing') : t('retry'),
            ),
          )
        } else if (!data) {
          content = h(
            'div',
            { className: 'ogp-loading', role: 'status' },
            pulseMark(true),
            h('span', null, t('panel.loading')),
          )
        } else {
          const banner = error
            ? h(
                'div',
                { className: 'ogp-banner ogp-tone-warn', role: 'status' },
                h('span', { className: 'ogp-banner-icon' }, iconAlert()),
                h(
                  'div',
                  { className: 'ogp-banner-copy' },
                  h('span', { className: 'ogp-banner-title' }, copy.title),
                  h(
                    'span',
                    { className: 'ogp-banner-body' },
                    copy.body + ' ' + t('error.showingLast', { time: formatClock(data.fetchedAt, locale) }),
                  ),
                ),
              )
            : null

          const windows = h(
            'div',
            { className: 'ogp-windows', role: 'group', 'aria-label': t('windows.aria') },
            WINDOW_KEYS.map(key => {
              const window = data.windows[key]
              const tone = toneForWindow(window, meta)
              const limited = typeof window.status === 'string' && window.status.toLowerCase() !== 'ok'
              const numericPercent = typeof window.percent === 'number' ? window.percent : 0
              const meterPercent = Math.min(100, Math.max(0, numericPercent))
              const exactReset = formatDateTime(window.resetsAtMs, locale)
              return h(
                'div',
                { key, className: 'ogp-window ogp-tone-' + tone },
                h(
                  'div',
                  { className: 'ogp-window-top' },
                  h(
                    'span',
                    { className: 'ogp-window-title' },
                    h('span', { className: 'ogp-status-dot', 'aria-hidden': 'true' }),
                    h('span', { className: 'ogp-window-label' }, t('window.' + key)),
                  ),
                  h(
                    'span',
                    { className: 'ogp-window-value' },
                    formatPercent(window.percent, locale),
                    h('span', { className: 'ogp-window-unit' }, '%'),
                  ),
                ),
                h(
                  'div',
                  {
                    className: 'ogp-meter',
                    role: 'progressbar',
                    'aria-label': t('window.' + key),
                    'aria-valuemin': 0,
                    'aria-valuemax': 100,
                    'aria-valuenow': meterPercent,
                  },
                  h('span', { className: 'ogp-meter-fill', style: { width: meterPercent + '%' } }),
                ),
                h(
                  'div',
                  { className: 'ogp-window-foot' },
                  h(
                    'span',
                    { className: 'ogp-reset' },
                    h('span', { className: 'ogp-reset-label' }, t('resetsIn')),
                    h(
                      'span',
                      { className: 'ogp-reset-value', title: exactReset },
                      formatCountdown(window.resetsAtMs, now, t),
                      h('span', { className: 'ogp-sr-only' }, ' ' + t('resetsExact', { time: exactReset })),
                    ),
                  ),
                  limited
                    ? h('span', { className: 'ogp-flag', title: window.status }, t('window.limited'))
                    : null,
                ),
              )
            }),
          )

          const preferences = h(
            'div',
            { className: 'ogp-preferences' },
            h(
              'button',
              {
                type: 'button',
                role: 'switch',
                className: 'ogp-alert-toggle',
                'aria-checked': alertsEnabled,
                'aria-describedby': alertPreferenceNoteId + ' ' + alertLimitNoteId,
                onClick: toggleAlerts,
              },
              h('span', { className: 'ogp-preference-label' }, t('alerts.label')),
              h(
                'span',
                { className: 'ogp-switch', 'aria-hidden': 'true' },
                h('span', { className: 'ogp-switch-thumb' }),
              ),
            ),
            h(
              'p',
              { id: alertPreferenceNoteId, className: 'ogp-preference-note' },
              alertPreferenceNote(alertsEnabled, notificationPermission, t),
            ),
            h('p', { id: alertLimitNoteId, className: 'ogp-preference-note' }, t('alerts.limit')),
          )

          const trendRows = WINDOW_KEYS.map(key => {
            const window = data.windows[key]
            const trend = window.trend ?? { state: 'insufficient', delta: 0, spanMs: 0 }
            let summary
            if (trend.state === 'rising') {
              summary = t('trend.rising', {
                delta: formatNumber(trend.delta, locale),
                duration: formatDuration(trend.spanMs, t),
              })
            } else if (trend.state === 'flat') {
              summary = t('trend.flat', { duration: formatDuration(trend.spanMs, t) })
            } else {
              summary = t('trend.insufficient')
            }
            return h(
              'div',
              { key, className: 'ogp-trend-row' },
              h('span', { className: 'ogp-trend-label' }, t('window.' + key)),
              h(Sparkline, { series: window.series }),
              h('span', { className: 'ogp-trend-summary' }, summary),
            )
          })

          const buildingBaseline = WINDOW_KEYS.every(
            key => (data.windows[key].trend?.state ?? 'insufficient') === 'insufficient',
          )
          const trend = h(
            'div',
            { className: 'ogp-trend' },
            h(
              'div',
              { className: 'ogp-trend-head' },
              h('span', { className: 'ogp-trend-title' }, t('trend.title')),
              h('span', { className: 'ogp-trend-note' }, t('trend.note')),
            ),
            buildingBaseline
              ? h(
                  'div',
                  { className: 'ogp-trend-building' },
                  pulseMark(false),
                  h('span', null, t('trend.building')),
                )
              : trendRows,
          )

          const seconds = Math.max(1, Math.round(pollIntervalMs / 1000))
          const footer = h(
            'div',
            { className: 'ogp-foot' },
            h(
              'span',
              null,
              error
                ? t('footer.lastReading', { time: formatClock(data.fetchedAt, locale) })
                : formatUpdated(data.fetchedAt, now, t, locale),
            ),
            h(
              'span',
              null,
              error
                ? t('footer.retries', { seconds })
                : t('footer.autoRefresh', { seconds }),
            ),
          )

          content = h(Fragment, null, banner, windows, preferences, h('hr', { className: 'ogp-rule' }), trend, footer)
        }

        const inlineAlerts = alerts.length > 0
          ? h(
              'div',
              { className: 'ogp-alert-inline' },
              renderAlertBox(alerts, t, locale, () => dismissAlertsTo(panelRef.current)),
            )
          : null

        const panelNode = h(
          'div',
          {
            ref: panelRef,
            id: panelId,
            className: 'ogp-panel',
            role: 'dialog',
            'aria-label': t('panel.title'),
            tabIndex: -1,
            style: { '--ogp-anchor': anchorName },
          },
          header,
          inlineAlerts,
          content,
        )
        panel = ReactDOM.createPortal(panelNode, document.body)
      }

      let toast = null
      if (alerts.length > 0 && !open) {
        toast = ReactDOM.createPortal(
          h(
            'div',
            { className: 'ogp-alert-toast', style: { '--ogp-anchor': anchorName } },
            renderAlertBox(alerts, t, locale, () => dismissAlertsTo(buttonRef.current)),
          ),
          document.body,
        )
      }

      return h(
        Fragment,
        null,
        h('style', null, CSS),
        h(
          'span',
          { ref: rootRef, className: 'ogp-anchor', style: { '--ogp-anchor': anchorName } },
          chip,
        ),
        panel,
        toast,
      )
    }

    function PulseEntry({ locale }) {
      const snapshot = useLocaleSnapshot(locale)
      const t = locale.bind(NS)
      return h(PulseTracker, { t, locale: snapshot.active })
    }

    return {
      inject: ['slots', 'locale'],
      AlertEngine,
      ALERT_PREFERENCE_KEY,
      ALERT_STATE_KEY,
      readAlertsPreference,
      readAlertState,
      writeAlertsPreference,
      writeAlertState,
      readNotificationPermission,
      requestNotificationPermission,
      shouldEvaluateAlerts,
      shouldEvaluateAlertsFromStorage,
      alertStorageChange,
      runWithAlertLock,
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, 'en', EN), 'opencode-go-pulse: English dictionary')
        ctx.effect(() => ctx.locale.register(NS, 'de', DE), 'opencode-go-pulse: German dictionary')
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register(
          {
            name: 'conversation.composer.dock',
            id: 'opencode-go-pulse',
            order: 20,
          },
          () => h(PulseEntry, { locale: ctx.locale }),
        ))
      },
    }
  },
})
