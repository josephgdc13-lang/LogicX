# AuftragGPT — Auftragsassistent mit Benutzerkonten

AuftragGPT ist eine Web-App für kleine Dienstleistungsbetriebe. Nutzer registrieren sich mit Name, E-Mail-Adresse und Passwort. Jeder Zugang erhält einen getrennten Arbeitsbereich.

## Funktionen

- Registrierung und Anmeldung mit E-Mail-Adresse und Passwort
- Passwort-Hashes mit Node.js scrypt; Passwörter werden nicht im Klartext gespeichert
- Zufällige serverseitige Sitzungs-Tokens in HttpOnly-/Secure-Cookies
- Eigene Anfragen, Kunden und Angebotsentwürfe pro Konto
- Speicherung in PostgreSQL statt im Local Storage des Browsers
- Gemini-Analyse automatisch für angemeldete Nutzer, ohne gemeinsamen KI-Zugangscode
- KI-Entwürfe bleiben unverbindlich; Preise, Steuern, Rabatte, Materialkosten, Dauer und Zusagen werden nicht erfunden

## Kostenloser Datenbankbetrieb

Render Free Postgres läuft nur 30 Tage und wird deshalb von dieser Konfiguration **nicht** verwendet.

Die App nutzt eine externe PostgreSQL-Verbindungs-URL über `DATABASE_URL`. Als mögliche kostenlose Hobby-Datenbank ist Neons Free-Plan geeignet: aktuell $0 ohne Zeitlimit und ohne Kreditkarte; 1 GB Postgres-Speicher, 100 Compute-Stunden und 5 GB Netzwerktransfer pro Projekt und Monat. Die Datenbank skaliert im Leerlauf auf null. Bei Überschreiten bestimmter Freikontingente kann die Datenbank bis zum nächsten Abrechnungszeitraum pausiert werden oder Schreibvorgänge können blockiert sein. Free ist für Prototypen und kleine Hobbyprojekte gedacht, nicht mit Verfügbarkeitsgarantie für einen geschäftskritischen Dienst.

Beim Neon Free-Plan keine kostenpflichtige Erweiterung aktivieren. Wenn die Kontingente nicht reichen, lieber den Dienst pausieren statt ein kostenpflichtiges Upgrade einzuschalten.

## Render-Konfiguration

Web Service:

- Repository: `josephgdc13-lang/LogicX`
- Branch: `auftraggpt`
- Root Directory: `auftraggpt`
- Build Command: `npm install`
- Start Command: `npm start`
- Health Check: `/healthz`
- Runtime: Node.js 20+
- Instance: Free (schläft bei Inaktivität ein und braucht beim ersten Aufruf ggf. einen Moment zum Aufwachen)

Environment-Variablen im Render-Dashboard:

| Key | Bedeutung |
|---|---|
| `DATABASE_URL` | Neon-Postgres-Verbindungs-URL, niemals in GitHub oder Chat speichern |
| `GEMINI_API_KEY` | Gemini-API-Key; nur serverseitig speichern |
| `GEMINI_MODEL` | Optionales Modell-Override |

Die Neon-Verbindungs-URL muss TLS verwenden (Neon stellt üblicherweise eine URL mit `sslmode=require` bereit). Den vollständigen Wert nur direkt im Render-Dashboard unter Environment einfügen. Nicht hier in den Chat senden.

`APP_PASSWORD` wird von der neuen Version nicht mehr verwendet. Nutzer melden sich mit ihrem eigenen Konto an.

## KI-Limits und Kosten

- 10 KI-Analysen pro Konto und Tag
- Maximal 150 Analysen pro Tag über alle Konten
- Zusätzlich 8 Anfragen pro IP-Adresse innerhalb von 10 Minuten

Diese Limits begrenzen den Verbrauch der App, garantieren aber keine Kostenfreiheit, falls das Google-Projekt auf einem kostenpflichtigen API-Tarif läuft. Für 0 € muss das Gemini-Projekt ausdrücklich im kostenlosen API-Tarif bleiben. Google kann die kostenlose API-Verfügbarkeit kontobezogen einschränken und die Quoten verändern. Wenn kein kostenloses Kontingent verfügbar ist, wird die KI nicht nutzbar sein; kein kostenpflichtiges Billing aktivieren.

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
- Bei einer KI-Analyse wird der Nachrichtentext samt gewählter Kategorie an Google Gemini übermittelt. Persönliche Angaben, die Nutzer in den Nachrichtentext schreiben, können ebenfalls übertragen werden.
- Neon Free hat keine Produktions-SLA und keine automatischen Backups. Erstelle regelmäßig einen manuellen Export. Kontingentüberschreitungen können den Dienst unterbrechen.
- Render Free schläft bei Inaktivität ein und ist laut Render für Tests/Hobbyprojekte, nicht für Produktionsanwendungen, vorgesehen.
- Die Gratis-Tarife und Quoten können sich ändern; "kostenlos" bedeutet keine garantierte permanente Verfügbarkeit.
- Vor der Nutzung mit echten Kundendaten müssen Datenschutz, Rechtsgrundlage, Betroffeneninformationen, Lösch- und Exportprozesse sowie sichere E-Mail-Verifizierung ergänzt und geprüft werden.

## Lokal starten

Node.js 20+ erforderlich. Die Umgebungsvariablen sicher über die lokale Shell setzen, keine Schlüssel in GitHub eintragen:

```bash
npm install
DATABASE_URL="postgres://..." GEMINI_API_KEY="..." npm start
```
