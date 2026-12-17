# OpenCode Go Pulse

[English](README.md) | [Deutsch](README.de.md)

<img src="docs/chip.png" width="374" alt="OpenCode Go Pulse in der DSH-Eingabedock, mit Genutzt: 5h 7%, Woche 2%, Monat 1%" />

**Ein eigener, ruhiger Usage-Tracker für [OpenCode Go](https://opencode.ai/docs/go/) in der Web-Oberfläche des [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH).**

OpenCode Go Pulse ergänzt eine kleine Instrumenten-Pille unter dem Eingabefeld. Sie zeigt auf einen Blick, wie viel der drei Kontingentfenster gerade verbraucht ist. Ein Klick öffnet eine fokussierte Ansicht mit den drei Prozentwerten, Reset-Countdowns und einem lokalen Verlauf aus eigenen Messpunkten.

Das Plugin ist ein unabhängiger, eigenständig geschriebener DSH-Bundle für `0.3.0-rc.4` ohne Laufzeit-Abhängigkeiten. Es gehört weder zu OpenCode noch zu DeepSeek.

## Funktionen

- **Pulse-Pille für zwischendurch** — das dreispaltige Glyph ist zugleich Markenzeichen und Live-Anzeige; danach folgen das ausdrückliche Wort **Genutzt** und die Prozente für das rollende 5-Stunden-Fenster, die Woche und den Monat. Niedrige grüne Werte lassen sich so nicht als Restguthaben missverstehen.
- **Kompaktes Detailpanel** — die Unterzeile nennt ausdrücklich den genutzten Anteil; darüber stehen große Prozentwerte über senkrechten Füllrohren und darunter die Reset-Countdowns. Der genaue Reset-Zeitpunkt steckt im Titel und in visuell verstecktem Screenreader-Text. Dieser exakte Zeitpunkt ist derzeit nur per Zeiger-Hover und für Screenreader verfügbar, nicht immer sichtbar.
- **Druckampel** — normal unter `75 %`, gelb ab `75 %`, rot ab `90 %` oder wenn OpenCode für ein Fenster einen anderen Status als `ok` meldet. Die Schwellen sind konfigurierbar. Semantische Statusfarben werden vor Verwendung als Schrift oder Füllung 50/50 mit der primären Label-Farbe des Hosts gemischt; die berechnete Textkontrastquote bleibt in beiden installierten Paletten auf Pille, Panel und getönten Badges über `4,5:1`.
- **Lokaler Verlauf** — Pulse speichert Prozentänderungen, solange DSH läuft, und zeichnet je Fenster eine Sparkline für den aktuellen Zyklus. Angezeigt wird nur Beobachtetes (`+2 % in 2 Std. 15 Min.`) — keine vorgetäuschte Abrechnungsprognose. In den ersten zehn Minuten erklärt eine gemeinsame Zeile, wie die Basis entsteht, statt drei identischer scheinbar hängender Zeilen.
- **Ehrliche Zustände** — fehlender Schlüssel, abgelehnter Schlüssel, Drosselung/Ausfall, Timeout, unerwartete Antwort und ein veralteter letzter Stand haben jeweils eine eigene Meldung statt einer falschen Null.
- **Zweisprachig** — Englisch und Deutsch folgen der DSH-Spracheinstellung live.
- **Ruhig und begrenzt** — höchstens eine gecachte Abfrage pro Minute im Normalbetrieb, geteilt zwischen offenen Tabs; manuelles Aktualisieren umgeht den Cache. Im Hintergrund pausiert das Polling.

Das Bild oben ist die finale installierte Pille, schreibgeschützt im laufenden DSH-Fenster aufgenommen. Die Werte sind eine Momentaufnahme dieses Prüfmoments.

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

Das Repository ist öffentlich unter [xen-re/dsh-opencode-go-pulse](https://github.com/xen-re/dsh-opencode-go-pulse):

```sh
dsh plugin --profile <profil> add github:xen-re/dsh-opencode-go-pulse
```

Der npm-Name `dsh-opencode-go-pulse` war bei Erstellung frei. Dieses Release wurde **nicht** auf npm veröffentlicht.

### Deinstallieren

**OpenCode Go Pulse** unter **Plugins** deaktivieren oder entfernen. Der lokale Verlauf wird nicht automatisch gelöscht. Lösche zusätzlich `$DSH_HOME/storages/opencode-go-pulse/`, wenn auch diese Daten verschwinden sollen.

## Bedienung

1. In einer beliebigen Unterhaltung sitzt die Pille im Dock unter dem Eingabefeld, neben den eingebauten Statistiken und dem Kontextmesser.
2. Die drei Werte sind direkt ablesbar. Farbe und Tönung richten sich nach dem Fenster mit dem höchsten Druck.
3. Klick auf die Pille öffnet das Panel.
4. Der Kreis-Pfeil erzwingt einen frischen Abruf und nutzt währenddessen `aria-disabled`, damit der Tastaturfokus nicht verloren geht. `Esc` oder das Schließen-Symbol schließen das Panel und geben den Fokus an die Pille zurück. Ein Klick außerhalb oder ein Tab zu einem äußeren Bedienelement schließt es und lässt den Fokus am Ziel. `Esc` wird nur behandelt, solange der Fokus in Pille oder Panel liegt.

Das Panel enthält Kopfbereich mit manuellem Aktualisieren, die drei offiziellen Kontingentfenster (`rolling` = 5 Stunden, `weekly`, `monthly`) mit Prozentwert und Reset-Countdown, den lokalen Verlauf je Fenster sowie Fußzeilen mit letztem erfolgreichen Abruf und Aktualisierungsintervall. Schlägt ein Abruf fehl, bleibt der letzte gute Stand mit einem gelben Erklärungsbanner sichtbar.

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

Der Wurzelknoten der Pille benennt einen CSS-Anker. Das Panel wird an `document.body` portaliert, über der Pille verankert und fällt bei Platzmangel nach unten sowie in hohe/abgeschnittene Platzierungen zurück. Farben kommen ausschließlich aus DSH-Theme-Tokens und `color-mix()` darüber; Statusfarben erben die primäre Label-Farbe des Themes, damit sie auf heller und dunkler Palette lesbar bleiben. Kleine Sekundärtexte nutzen die sekundäre Host-Farbe direkt statt verringerter Deckkraft. Bewegung gibt es nur als Refresh-Rotation, Lade-Atmen und Füllübergang; `prefers-reduced-motion` schaltet alles ab.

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

Live geprüft mit DSH `0.3.0-rc.4` unter Windows, deutscher Oberfläche und dunklem Theme:

- Der Bundle-Manager installierte und rekombinierte das verlinkte Paket mit `application: applied` und ohne Warnungen.
- Host-Row `include:opencode-go-pulse`: aktiviert, `fiberPhase: active`.
- Client-Slot `conversation.composer.dock`: Eintrag `opencode-go-pulse`, Reihenfolge `20`, aktiv neben den eingebauten Einträgen `activity` und `usage`.
- Der echte Host las den vorhandenen DSH-Zugang, erhielt Live-Prozente von `opencode.ai`, speicherte einen bereinigten Verlaufspunkt und gab den Schlüssel nicht preis.
- Der lokale Verlauf füllte sich anschließend von selbst: Das rollierende Fenster verzeichnete einen echten Anstieg von `5 %` auf `6 %`, während Woche und Monat ihre unveränderten Zehn-Minuten-Herzschlagpunkte erhielten. Damit hatten alle drei Trendzeilen echte Live-Daten.
- Der Kontrast der gemischten Statusfarben wurde gegen die installierten hellen und dunklen Token-Werte berechnet: Der geringste Textkontrast in den geprüften Zuständen ist `5,13:1` (gelb auf seinem getönten Badge im hellen Theme); alle übrigen Text-/Füllungspaarungen liegen höher. Das ist eine Token-Rechnung, keine Pixelprobe aus einem Screenshot des hellen Themes.
- Die echte Pille erschien im Dock; ein Klick öffnete das verankerte Panel mit deutscher Sprache. Während des Pollings rückte die Fußzeile ihre Uhrzeit des erfolgreichen Abrufs weiter, und die Pille blieb über mehrere aktive Unterhaltungen hinweg sichtbar. Nach der finalen Überarbeitung bestätigte ein schreibgeschützter Screenshot des neu zusammengesetzten Bundles die neue **Genutzt**-Angabe und die gemischte mintgrüne Statusfarbe in der Live-Pille. Manuelles Aktualisieren ist über Host-Service- und Route-Tests abgedeckt; die Schaltfläche wurde im Live-Test nicht separat angeklickt.

Nicht separat live geprüft: Die abschließende Barrierefreiheits-Überarbeitung des geöffneten Panels wurde über Syntaxprüfung, Token-Kontrastrechnung und Codereview verifiziert, nicht über einen zweiten aufgezeichneten Klicktest; der Nutzer war im Fenster aktiv, daher wurde nur die neu zusammengesetzte Pille schreibgeschützt aufgenommen. Das helle Theme sowie erzwungene gelbe/rote Zustände wurden nicht auf dem echten Konto aufgezeichnet. Diese Pfade nutzen dieselbe tokenbasierte Komponente; Schwellen und Farbtonlogik sind logisch getestet.

## Bekannte Grenzen

- **Upstream** — `https://opencode.ai/zen/go/v1/usage` wird von der OpenCode-Go-Tooling genutzt, ist aber keine breit dokumentierte, versionierte öffentliche Schnittstelle. Eine Formatänderung erscheint als `invalid-response`.
- **Prozent statt Geld** — Pulse zeigt offizielle Nutzungsprozente, keine Tokenkosten, Abopreise oder Modell-Multiplikatoren.
- **Nur lokale Beobachtungen** — der Trend entsteht nur, solange DSH läuft und diese Seite abfragt. Er enthält keine Nutzung von anderen Geräten oder aus Zeiten, in denen DSH geschlossen war.
- **Bewusst einfacher Trend** — Sparklines zeigen beobachtete Änderung und Durchschnittsrate im aktuellen Zyklus, keine Vorhersage des Limit-Zeitpunkts.
- **Ein Zugang pro Plugin-Row** — Standard ist die DSH-Credential namens `apiKeyEnv`. Mehrere gleichzeitige Schlüssel oder ein Key-Pool sind nicht Teil von 0.1.0.
- **Plattformen** — mit plattformübergreifenden Node-APIs umgesetzt und unter Windows live geprüft; macOS/Linux sind hier nicht getestet.

## Lizenz

[MIT](LICENSE) © 2026 renx
