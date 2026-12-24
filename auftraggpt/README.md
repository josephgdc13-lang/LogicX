# AuftragGPT — Gemini-gestützter Auftragsassistent

Ein Web-Prototyp für kleine Dienstleistungsbetriebe. Das Node-Backend stellt die Oberfläche bereit und ruft Gemini serverseitig auf. Der API-Key wird niemals an den Browser ausgeliefert.

## Automatischer Ablauf

Wenn eine neue Anfrage über das Formular gespeichert wird und Gemini eingerichtet sowie freigeschaltet ist, kann AuftragGPT:

- die Kunden-Nachricht klassifizieren und zusammenfassen
- Leistungsart, Dringlichkeit, Zeitwunsch und genannte Mengen erkennen
- konkrete Arbeitsschritte vorschlagen
- fehlende Informationen als Rückfragen auflisten
- einen Angebotsentwurf mit einem vorsichtigen Leistungsumfang erstellen

Der Angebotsentwurf bleibt unverbindlich. Preise, Steuern, Rabatte, Materialkosten, Dauer und Zusagen werden nicht erfunden. Der Betrieb muss jeden Entwurf prüfen und den Preis selbst festlegen.

## Gemini sicher konfigurieren

Im Render-Dashboard des Web Service unter **Environment** folgende Variablen hinzufügen:

| Key | Value |
|---|---|
| `GEMINI_API_KEY` | Dein Schlüssel aus Google AI Studio |
| `APP_PASSWORD` | Ein eigener, langer und einzigartiger Zugangscode |
| `GEMINI_MODEL` | Optional: `gemini-3.8-flash` |

Wichtig:
- Trage den Gemini-Key ausschließlich im Render-Dashboard als Environment-Secret ein. Nicht in GitHub, nicht in HTML/JavaScript und nicht in einen Chat.
- Der Zugangscode `APP_PASSWORD` schützt den öffentlichen KI-Endpunkt, damit Besucher nicht ohne Zugang dein Gemini-Kontingent verbrauchen.
- Nach dem Speichern der Variablen muss Render den Dienst neu deployen. Danach auf der Website auf **KI verbinden** klicken und den Wert von `APP_PASSWORD` eingeben.
- Der Browser erhält nur ein signiertes, kurzlebiges HttpOnly-Cookie. Der Gemini-Key wird nie an den Browser gesendet.
- Der Server begrenzt KI-Anfragen pro IP und global pro Prozess. Diese einfache Begrenzung ist kein vollständiger Schutz vor Missbrauch.

## Render Web Service

- Repository: `josephgdc13-lang/LogicX`
- Branch: `auftraggpt`
- Root Directory: `auftraggpt`
- Build Command: `npm install`
- Start Command: `npm start`
- Health Check: `/healthz`
- Runtime: Node.js 20+

## API-Routen

- `GET /api/status` — Status ohne geheime Werte
- `POST /api/login` — Zugangscode prüfen und Sitzung starten
- `POST /api/logout` — Sitzung beenden
- `POST /api/analyze` — Text über Gemini analysieren (geschützte Sitzung erforderlich)
- `GET /healthz` — Render-Health-Check

## Daten und Datenschutz

- Die Oberfläche speichert Formulareinträge weiterhin im Local Storage des jeweils verwendeten Browsers. Es gibt keine Cloud-Datenbank oder geräteübergreifende Synchronisierung.
- Für die Gemini-Analyse werden nur der Nachrichtentext und die ausgewählte Kategorie an Google übermittelt. Name, E-Mail, Telefonnummer und Ort werden vom Frontend nicht an die Gemini-Route gesendet.
- Vor der Nutzung mit echten Kundendaten sind ein vollständiges Datenschutzkonzept, geeignete Rechtsgrundlage/Information der Betroffenen, sichere Nutzerkonten, Datenbank, Lösch- und Exportprozesse sowie ggf. vertragliche Prüfung erforderlich.
- Der öffentliche Prototyp sollte nicht mit vertraulichen Geschäftsinformationen oder echten Kundendaten produktiv verwendet werden.

## Kosten

Das Node-Backend selbst hat keine SDK-Abhängigkeiten. Gemini-API-Aufrufe werden nach den Bedingungen, Limits und dem Tarif des Google-AI-Studio-Projekts abgerechnet. Prüfe Nutzung und Abrechnung in Google AI Studio. Ein kostenloser Hosting-Tarif kann schlafen gehen oder Limits haben.

## Lokal starten

```bash
npm install
APP_PASSWORD="dein-lokaler-code" GEMINI_API_KEY="dein-schlüssel" npm start
```

Setze echte Schlüssel lokal nur über deine sichere Shell-Umgebung; lege keine `.env`-Datei mit Geheimnissen ins Repository.
