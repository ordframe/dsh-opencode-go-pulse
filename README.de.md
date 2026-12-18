# OpenCode Go Pulse

[English](README.md) | [Deutsch](README.de.md)

<img src="docs/chip.png" width="318" alt="OpenCode Go Pulse als ruhige, rahmenlose Dock-Pille: neutrales Zeichen, gelber Statuspunkt und 5h 82%, Woche 47%, Monat 23%" />

<img src="docs/panel.png" width="376" alt="OpenCode Go Pulse Detailpanel mit drei waagerechten Kontingentzeilen, gelbem und grünen Statuspunkten, Reset-Countdowns und neutralen Sparklines für den lokalen Verlauf" />

**Ein eigener, ruhiger Usage-Tracker für [OpenCode Go](https://opencode.ai/docs/go/) in der Web-Oberfläche des [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH).**

OpenCode Go Pulse ergänzt eine ruhige, nativ wirkende Anzeige in der DSH-Eingabedock. Sie zeigt auf einen Blick, wie viel der drei Kontingentfenster gerade verbraucht ist. Ein Klick öffnet eine fokussierte Ansicht mit den drei Prozentwerten, Reset-Countdowns und einem lokalen Verlauf aus eigenen Messpunkten.

Das Plugin ist ein unabhängiger, eigenständig geschriebener DSH-Bundle für `0.3.0-rc.4` ohne Laufzeit-Abhängigkeiten. Es gehört weder zu OpenCode noch zu DeepSeek.

## Funktionen

- **Ruhige, native Dock-Pille** — im Ruhezustand transparent und rahmenlos, mit derselben Typografie, Tabellenziffern, Hover-Fläche und Fokusbehandlung wie die eingebauten Statistiken. Ein neutrales Drei-Balken-Zeichen und kompakte Werte (`OpenCode Go · 5h 82% · Woche 47% · Monat 23%`) stehen inline. Es gibt keine farbige Kapsel und keinen getönten Hintergrund.
- **Farbe nur als Statusanzeige** — ein 6-px-Punkt neben dem Zeichen und je einer neben jedem Fenster zeigen den Druck: grün unter `75 %`, gelb ab `75 %`, rot ab `90 %` oder wenn OpenCode einen anderen Status als `ok` meldet. Die Schwellen sind konfigurierbar. Die Punkt-Farben werden 50/50 mit der primären Label-Farbe des Hosts gemischt, damit sie in beiden installierten Paletten klar unterscheidbar bleiben.
- **Ein aufgeräumtes Panel** — das Panel ist ein ruhiger einspaltiger Bericht: kleines neutrales Zeichen, Titel und Unterzeile mit dem ausdrücklichen Hinweis auf den genutzten Anteil, dann drei waagerechte Zeilen. Jede Zeile enthält Statuspunkt, Fensterbezeichnung, rechtsbündigen Prozentwert, einen dünnen neutralen Fortschrittsbalken und den Reset-Countdown. Der exakte Reset-Zeitpunkt ist über den Titel und visuell versteckten Screenreader-Text verfügbar, aber kein stets sichtbarer Text.
- **Lokaler Verlauf** — Pulse speichert Prozentänderungen, solange DSH läuft, und zeichnet je Fenster eine Sparkline für den aktuellen Zyklus. Angezeigt wird nur Beobachtetes (`+2 % in 2 Std. 15 Min.`) — keine vorgetäuschte Abrechnungsprognose. In den ersten zehn Minuten erklärt eine gemeinsame Zeile, wie die Basis entsteht, statt drei identischer scheinbar hängender Zeilen.
- **Ehrliche Zustände** — fehlender Schlüssel, abgelehnter Schlüssel, Drosselung/Ausfall, Timeout, unerwartete Antwort und ein veralteter letzter Stand haben jeweils eine eigene Meldung statt einer falschen Null.
- **Zweisprachig** — Englisch und Deutsch folgen der DSH-Spracheinstellung live.
- **Ruhig und begrenzt** — höchstens eine gecachte Abfrage pro Minute im Normalbetrieb, geteilt zwischen offenen Tabs; manuelles Aktualisieren umgeht den Cache. Im Hintergrund pausiert das Polling.

Beide Bilder oben zeigen das echte v0.2.0-Bundle im laufenden DSH (dunkles Theme, deutsche Oberfläche, Fenster 1282 × 821). Prozentwerte und Trendangaben sind eine Momentaufnahme dieses Prüfmoments.

## Voraussetzungen

- DeepSeek Harness mit Web-Oberfläche und Slot `conversation.composer.dock` (getestet mit `0.3.0-rc.4`).
- Ein OpenCode-Go-Abo und ein API-Schlüssel für den Anbieter `opencode-go` in den DSH-Einstellungen, normalerweise unter **Einstellungen → Modelle**. Standardmäßig liest Pulse die Credential-Referenz `OPENCODE_GO_API_KEY`.

Kein Build, kein natives Binary, keine Laufzeit-Abhängigkeiten und keine Installationsskripte. Host- und Browser-Hälfte sind reines JavaScript; der Host nutzt Node-Built-ins, der Browser die Modultabelle von DSH.

## Installation

### Aus einem lokalen Checkout

```sh
dsh plugin --profile <profil> add link:/absoluter/pfad/zu/dsh-opencode-go-pulse
```

Unter Windows funktioniert der Pfad auch mit Schrägstrichen. In der Desktop-App kann der Ordner alternativ über **Plugins → Add plugin** gewählt werden. Die Entwicklung wurde über den Bundle-Manager von DSH im Profil `desktop` installiert; er meldete `application: applied` ohne Warnungen.

Falls deine Installation verlinkte Bundles nicht sofort übernimmt, DSH neu laden. Der Eintrag unter **Plugins** heißt **OpenCode Go Pulse**, die Row-ID ist `opencode-go-pulse`.

### Von GitHub

Das Repository ist öffentlich unter [ordframe/dsh-opencode-go-pulse](https://github.com/ordframe/dsh-opencode-go-pulse):

```sh
dsh plugin --profile <profil> add github:ordframe/dsh-opencode-go-pulse
```

Der npm-Name `dsh-opencode-go-pulse` war bei Erstellung frei. Dieses Release wurde **nicht** auf npm veröffentlicht.

### Deinstallieren

**OpenCode Go Pulse** unter **Plugins** deaktivieren oder entfernen. Der lokale Verlauf wird nicht automatisch gelöscht. Lösche zusätzlich `$DSH_HOME/storages/opencode-go-pulse/`, wenn auch diese Daten verschwinden sollen.

## Bedienung

1. In einer beliebigen Unterhaltung sitzt die Pille im Dock unter dem Eingabefeld, neben den eingebauten Statistiken und dem Kontextmesser.
2. Die drei Werte sind direkt ablesbar. Text, Zeichen und Fortschrittsbalken bleiben neutral; nur die kleinen Statuspunkte tragen Farbe.
3. Klick auf die Pille öffnet das Panel.
4. Der Kreis-Pfeil erzwingt einen frischen Abruf und nutzt währenddessen `aria-disabled`, damit der Tastaturfokus nicht verloren geht. `Esc` oder das Schließen-Symbol schließen das Panel und geben den Fokus an die Pille zurück. Ein Klick außerhalb oder ein Tab zu einem äußeren Bedienelement schließt es und lässt den Fokus am Ziel. `Esc` wird nur behandelt, solange der Fokus in Pille oder Panel liegt.

Das Panel enthält einen Kopfbereich mit neutralem Zeichen, Titel, ausdrücklicher Unterzeile zum genutzten Anteil, manuellem Aktualisieren und Schließen. Die drei offiziellen Kontingentfenster (`rolling` = 5 Stunden, `weekly`, `monthly`) erscheinen als je eine waagerechte Zeile mit Statuspunkt, Bezeichnung, rechtsbündigem Wert, neutralem Fortschrittsbalken und Reset-Countdown. Darunter folgen der lokale Verlauf je Fenster sowie Fußzeilen mit letztem erfolgreichen Abruf und Aktualisierungsintervall. Schlägt ein Abruf fehl, bleibt der letzte gute Stand mit einem Erklärungsbanner sichtbar.

**Verlaufszustände:** Solange alle drei Fenster noch zu wenig Daten haben, erklärt eine gemeinsame Zeile, dass die Basis gesammelt wird und Trends bei Änderung oder beim nächsten Messpunkt im Zehn-Minuten-Takt erscheinen, solange das Polling läuft. Danach zeigen die Zeilen `Unverändert seit …` für einen flachen Lauf oder `+N % in …` für einen Anstieg; ein einzelnes Fenster ohne Daten zeigt `Basis wird aufgebaut…`. Ein Punkt wird sofort bei Prozentänderung gespeichert, zusätzlich alle zehn Minuten ein unveränderter Herzschlag. Der Verlauf überlebt ein erneutes Öffnen von DSH; Messpunkte entstehen nur, solange DSH geöffnet ist und eine Seite abfragt.

## Konfiguration

Alle Werte sind optional. Ein Override nach Row-ID in der `cordis.patch.yml` des Profils bleibt bei DSH-Upgrades erhalten:

```yaml
- id: opencode-go-pulse
  config:
    pollIntervalMs: 120000
    warnPercent: 70
    criticalPercent: 92
```

| Schlüssel | Standard | Hinweis |
| --- | --- | --- |
| `endpoint` | `https://opencode.ai/zen/go/v1/usage` | Absolute `http:`/`https:`-URL. Nur auf Proxy oder Testserver zeigen, wenn der Schlüssel dorthin darf. |
| `apiKeyEnv` | `OPENCODE_GO_API_KEY` | Name der Credential-Referenz über `ctx.credentials`. Nötig, wenn deine `opencode-go`-Row eine andere Umgebungsvariable nutzt. |
| `timeoutMs` | `15000` | `1000`–`60000` |
| `cacheTtlMs` | `60000` | `1000`–`3600000`; erfolgreiche Antworten werden darin wiederverwendet. Manuelles Aktualisieren umgeht das. |
| `pollIntervalMs` | `60000` | `15000`–`3600000`; Intervall für sichtbare Seiten. |
| `historyDays` | `45` | `1`–`365`; Aufbewahrung der lokalen Messpunkte. |
| `warnPercent` | `75` | `1`–`98` |
| `criticalPercent` | `90` | Muss über `warnPercent` liegen; begrenzt auf `warnPercent + 1` … `100`. |
| `dataDir` | `$DSH_HOME/storages/opencode-go-pulse` | Ordner für `history.json`. |

Zahlen werden nicht aus Strings umgewandelt. Ungültige Zahlen fallen auf Standardwerte zurück, Ausreißer werden begrenzt. Maximal 5.000 Punkte pro Fenster und der Zehn-Minuten-Herzschlag sind interne Sicherheitsgrenzen.

## Funktionsweise

```text
Browser (Client-Hälfte)                           DSH-Host (Host-Hälfte)
● Pille + Prozentwerte im conversation.composer.dock
● portaliertes, per CSS verankertes Panel         ● GET /api/opencode-go-pulse/usage
● React aus der DSH-Modultabelle                  ● nur Eigentümer, auth: required
● sichtbares Polling, pausiert im Hintergrund     ● Schlüssel pro Abruf aufgelöst
● sieht niemals den API-Schlüssel   ◄── JSON ──►  ● 60-s-Erfolgscache, Request-Deduplizierung
                                                  ● GET opencode.ai/zen/go/v1/usage
                                                  ● normalisieren + lokalen Trend speichern
                                                        │ Bearer-Schlüssel, nur Host
                                                        ▼
                                                  opencode.ai Usage-Endpunkt
```

### Host-Hälfte

| Datei | Aufgabe |
| --- | --- |
| `index.js` | Cordis-Plugin: Konfiguration, eigentümergeschützte `webServer`-Route, Credential-Auflösung, Aufräumen. |
| `src/service.js` | Cache je Zugang, Zusammenfassen paralleler Abrufe, letzter guter Stand, Verlauf. |
| `src/usage-api.js` | `PulseError`, Abruf des offiziellen Endpunkts, strikte Normalisierung. |
| `src/history.js` | Atomarer JSON-Verlauf, Konto-Fingerabdruck, Analyse des aktuellen Laufs. |
| `src/config.js` | Standardwerte und begrenzte Konfiguration. |
| `src/errors.js` | Browser-sichere Fehlerprojektion. |

Das offizielle Antwortformat ist `{ "usage": { "rolling": { "status", "percent", "resetsAt" }, "weekly": { … }, "monthly": { … } } }`. Pulse übernimmt nur Prozente, Status und Reset-Zeitpunkte und lehnt jede andere Struktur mit `invalid-response` ab. Die Zahlen sind Kontingentverbrauch laut OpenCode, kein Geldbetrag.

### Browser-Hälfte

`client.js` ist ein handgeschriebenes `window.__ModuleLoader__.load`-Modul mit der ID `dsh-opencode-go-pulse`. Es registriert die eigenen Sprachwörterbücher und einen Eintrag in `conversation.composer.dock` mit Reihenfolge `20`, hinter den eingebauten Statistik-Pillen. Aus der DSH-Modultabelle kommen nur `react` und `react-dom`; kein Harness-Client-Paket wird als Laufzeitwert importiert.

Der Wurzelknoten der Pille benennt einen CSS-Anker. Das Panel wird an `document.body` portaliert, über der Pille verankert und fällt bei Platzmangel nach unten sowie in hohe/abgeschnittene Platzierungen zurück. Farben kommen ausschließlich aus DSH-Theme-Tokens und `color-mix()` darüber. Text, Zeichen, Fortschrittsfüllungen und Sparklines nutzen neutrale primäre/sekundäre Tinte; die semantischen Status-Tokens werden nur für die kleinen Statuspunkte mit der primären Tinte gemischt. Kleine Sekundärtexte nutzen die sekundäre Host-Farbe direkt statt verringerter Deckkraft. Bewegung gibt es nur als Refresh-Rotation, Lade-Atmen und Fortschrittsübergang; `prefers-reduced-motion` schaltet alles ab.

Der Request-Koordinator gibt einem manuellen Refresh die ausschließliche Kontrolle über den Anfrageplatz: Polling-Ticks und Sichtbarkeits-Refreshes werden bis zu dessen Abschluss ignoriert, ein manueller Abruf verdrängt einen älteren Hintergrundabruf. So kann kein Hintergrundabruf die Sequenznummer stehlen und den Spinner dauerhaft aktiv lassen.

## Datenschutz und Daten

- Der API-Schlüssel wird pro Vorgang über `ctx.credentials.resolve(apiKeyEnv)` aufgelöst (nur ohne Credential-Seam aus der Prozessumgebung) und ausschließlich als `Authorization: Bearer …` an den konfigurierten Endpunkt gesendet. Redirects werden abgelehnt.
- Der Schlüssel erscheint nie in einer Antwort, einem Log, einer Fehlermeldung, dem Browser oder dem lokalen Verlauf. Upstream-Fehlertexte werden nicht weitergegeben.
- Die einzige ausgehende Anfrage ist `GET <endpoint>` bei kaltem Cache oder manuellem Refresh. Nichts geht an Analytics, GitHub oder den Plugin-Autor.
- Die gleichursprüngliche JSON-Route ist nur für den angemeldeten Eigentümer zugänglich (`auth: 'required'` plus explizite Prüfung) und sendet `Cache-Control: no-store`.
- Der Browser erhält normalisierte Werte, Zeitstempel, Verlaufspunkte und Konfigurationsmetadaten — nie den Schlüssel und nicht einmal dessen Fingerabdruck.

Der Verlauf liegt unter `$DSH_HOME/storages/opencode-go-pulse/history.json` und enthält nur Version, einen nicht umkehrbaren Konto-Handle, Zeitstempel und Prozentwerte. `account` sind die ersten 16 Hexzeichen eines SHA-256 über einen festen Trenner plus Schlüssel. Er dient nur dazu, bei einem Schlüsselwechsel frisch zu beginnen, und wird nie an den Browser geschickt. Ordner werden mit Modus `0700`, Dateien mit `0600` angelegt, soweit das Betriebssystem dies unterstützt; unter Windows gilt die ACL des Benutzerprofils. Eine fehlende oder beschädigte Datei wird ignoriert und beim nächsten Erfolg neu aufgebaut. Ein Schlüsselwechsel setzt die Reihen nach dem nächsten Erfolg zurück. Ordner löschen setzt den Verlauf zurück.

## Prüfung

23 Node-Tests decken Konfigurationsgrenzen, Antwortprüfung, Status-/Fehlerabbildung, Cache und Refresh, Zusammenfassen paralleler Abfragen, Schlüsselwechsel, veraltete Stände, Verlauf mit Reset/Herzschlag/Aufbewahrung und die echte Host-Route gegen einen lokalen HTTP-Fixture ab:

```sh
npm test
npm run check
```

Live geprüft mit DSH `0.3.0-rc.4` unter Windows, deutscher Oberfläche, dunklem Theme und 1282 × 821 Fenster:

- Der Bundle-Manager installierte und rekombinierte das verlinkte Paket mit `application: applied` und ohne Warnungen.
- Host-Row `include:opencode-go-pulse`: aktiviert, `fiberPhase: active`.
- Client-Slot `conversation.composer.dock`: Eintrag `opencode-go-pulse`, Reihenfolge `20`, aktiv neben den eingebauten Einträgen `activity` und `usage`.
- Der echte Host las den vorhandenen DSH-Zugang, erhielt Live-Prozente von `opencode.ai`, speicherte einen bereinigten Verlaufspunkt und gab den Schlüssel nicht preis.
- Der lokale Verlauf füllte sich über den folgenden Tag von selbst: Beim v0.2.0-Screenshot zeigte das rollierende Fenster einen echten beobachteten Anstieg (`+77 %` in `20 Std. 33 Min.`), die Woche `+45 %` und der Monat `+22 %` – mit echten neutralen Sparklines und aktualisierten Zeitstempeln.
- Das v0.2.0-Design wurde durch Klick auf die neutrale Dock-Pille im laufenden Fenster geöffnet. Das verankerte Panel zeigte den gelben Punkt des rollierenden Fensters bei `82 %`, grüne Punkte für Woche `47 %` und Monat `23 %`, neutrale Fortschrittsbalken, Live-Reset-Countdowns und den lokalen Verlauf. Die beiden Vorschaubilder in dieser README sind Ausschnitte aus dieser echten Aufnahme.
- Das Panel wurde über dieselbe Pille geschlossen und der Ruhezustand erneut geprüft. Manuelles Aktualisieren sowie Tastatur-/Fokuspfade bleiben durch Host-/Route-Tests und den früheren Live-Klicktest abgedeckt; der finale visuelle Durchgang hat diese Eingaben nicht separat wiederholt.

Nicht live aufgenommen beim Redesign: helles Theme und ein roter kritischer Zustand wurden auf dem echten Konto nicht erzwungen. Der Kontrast der Statuspunkt-Farben für beide installierten Paletten wurde aus den DSH-Token-Werten berechnet (die gemischten grünen, gelben und roten Töne überschreiten alle den 3:1-Schwellwert für Nicht-Text gegen die geprüften Pillen- und Panelflächen). Neutraler Text nutzt primäre/sekundäre Host-Tinte direkt.

## Bekannte Grenzen

- **Upstream** — `https://opencode.ai/zen/go/v1/usage` wird von der OpenCode-Go-Tooling genutzt, ist aber keine breit dokumentierte, versionierte öffentliche Schnittstelle. Eine Formatänderung erscheint als `invalid-response`.
- **Prozent statt Geld** — Pulse zeigt offizielle Nutzungsprozente, keine Tokenkosten, Abopreise oder Modell-Multiplikatoren.
- **Nur lokale Beobachtungen** — der Trend entsteht nur, solange DSH läuft und diese Seite abfragt. Er enthält keine Nutzung von anderen Geräten oder aus Zeiten, in denen DSH geschlossen war.
- **Bewusst einfacher Trend** — Sparklines zeigen beobachtete Änderung und Durchschnittsrate im aktuellen Zyklus, keine Vorhersage des Limit-Zeitpunkts.
- **Ein Zugang pro Plugin-Row** — Standard ist die DSH-Credential namens `apiKeyEnv`. Mehrere gleichzeitige Schlüssel oder ein Key-Pool sind nicht Teil von 0.2.0.
- **Plattformen** — mit plattformübergreifenden Node-APIs umgesetzt und unter Windows live geprüft; macOS/Linux sind hier nicht getestet.

## Lizenz

[MIT](LICENSE) © 2026 renx
