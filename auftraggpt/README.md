# AuftragGPT — Auftragsassistent mit Benutzerkonten

AuftragGPT ist eine Web-App für kleine Dienstleistungsbetriebe. Nutzer registrieren sich mit Name, E-Mail-Adresse und Passwort. Jeder Zugang erhält einen eigenen, getrennt gespeicherten Arbeitsbereich.

## Funktionen

- Registrierung und Anmeldung mit E-Mail-Adresse und Passwort
- Passwort-Hashes mit Node.js scrypt; Passwörter werden nicht im Klartext gespeichert
- Serverseitige, zufällige Sitzungs-Tokens in HttpOnly-/Secure-Cookies
- Eigene Anfragen, Kunden und Angebotsentwürfe pro Konto
- Speicherung in PostgreSQL statt im Local Storage des Browsers
- Gemini-Analyse automatisch für angemeldete Nutzer, ohne zusätzlichen KI-Zugangscode
- KI-Entwürfe bleiben unverbindlich; Preise, Steuern, Rabatte, Materialkosten, Dauer und Zusagen werden nicht erfunden

## Render-Konfiguration

Web Service:

- Repository: `josephgdc13-lang/LogicX`
- Branch: `auftraggpt`
- Root Directory: `auftraggpt`
- Build Command: `npm install`
- Start Command: `npm start`
- Health Check: `/healthz`
- Runtime: Node.js 20+

Erforderliche Environment-Variablen:

| Key | Bedeutung |
|---|---|
| `DATABASE_URL` | Interne Render-Postgres-Verbindungs-URL |
| `GEMINI_API_KEY` | Gemini-API-Key; nur serverseitig speichern |
| `GEMINI_MODEL` | Optionales Modell-Override |

`APP_PASSWORD` wird nicht mehr verwendet. Nutzer melden sich mit ihrem eigenen Konto an. Der Gemini-Key wird nie an den Browser ausgeliefert.

## KI-Limits

- 10 KI-Analysen pro Konto und Tag
- Maximal 150 Analysen pro Tag über alle Konten
- Zusätzlich 8 Anfragen pro IP-Adresse innerhalb von 10 Minuten

Die Limits schützen das gemeinsame API-Kontingent. Sie sind keine Abrechnung oder Zusage eines kostenlosen Gemini-Tarifs. Prüfe Nutzung und Abrechnung im Google-AI-Projekt.

## API-Routen

- `GET /api/status` — KI-Konfigurationsstatus ohne geheime Werte
- `POST /api/auth/register` — Benutzerkonto anlegen
- `POST /api/auth/login` — anmelden
- `GET /api/auth/me` — aktuelles Konto prüfen
- `POST /api/auth/logout` — abmelden
- `GET /api/data` — Daten des angemeldeten Kontos lesen
- `PUT /api/data` — Daten des angemeldeten Kontos speichern
- `POST /api/analyze` — Nachricht über Gemini analysieren
- `GET /healthz` — Server- und Datenbank-Health-Check

## Wichtige Einschränkungen vor einem öffentlichen Start

Diese Version ist noch ein Testsystem und kein fertiger Produktionsdienst:

- Es gibt noch keine E-Mail-Bestätigung und keine Passwort-Wiederherstellung.
- Es gibt noch keine vollständige Datenschutzseite, kein Impressum und keine formelle Lösch-/Exportfunktion.
- Bei einer KI-Analyse wird der Nachrichtentext samt gewählter Kategorie an Google Gemini übermittelt. Kontaktdaten werden nicht als separate Felder an die KI-Route gesendet; persönliche Angaben, die Nutzer in den Nachrichtentext schreiben, können jedoch ebenfalls übertragen werden.
- Die Zugangsdaten und Kontodaten liegen in Render Postgres. Die kostenlose Render-Postgres-Variante ist nur 30 Tage verfügbar, hat keine automatischen Backups und ist nur für Tests geeignet. Vor einem dauerhaften öffentlichen Einsatz muss die Datenbank mit erwachsener Unterstützung auf einen geeigneten bezahlten Tarif umgestellt und die Rechts-/Datenschutzseite geprüft werden.
- Das Gemini-API-Kontingent kann aufgebraucht werden oder Kosten verursachen. Die KI ist nur für angemeldete Nutzer verfügbar und zusätzlich limitiert.
- Vor der Nutzung mit echten Kundendaten müssen Datenschutz, Rechtsgrundlage, Betroffeneninformationen, Lösch- und Exportprozesse sowie sichere E-Mail-Verifizierung ergänzt und geprüft werden.

## Lokal starten

Node.js 20+ erforderlich. Die Umgebungsvariablen sicher über die lokale Shell setzen, keine Schlüssel in GitHub eintragen:

```bash
npm install
DATABASE_URL="postgres://..." GEMINI_API_KEY="..." npm start
```
