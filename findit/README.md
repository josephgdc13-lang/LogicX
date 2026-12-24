# FindIt

FindIt ist ein statischer, deutschsprachiger Prototyp einer Entdeckungsplattform. Die erste Version läuft ohne Server, Datenbank oder kostenpflichtige API.

## Funktionen

- Suche über 12 kuratierte Beispiel-Ideen
- Kategorien und Schnellfilter
- Detailansicht mit einem kleinen Start-Tipp
- Favoriten im lokalen Browser-Speicher
- Zufallsentdeckung
- Responsive Darstellung für Handy und Desktop

## Lokal starten

Öffne `index.html` im Browser oder starte einen lokalen statischen Server.

## Render-Konfiguration

- Typ: Static Site
- Branch: `findit-site`
- Root Directory: `findit`
- Build Command: `echo "No build required"`
- Publish Directory: `.`

## Wichtige Hinweise

Dies ist ein MVP mit Beispielinhalten, keine Live-Suchmaschine und noch keine KI-Personalisierung. Favoriten werden nur lokal im jeweiligen Browser gespeichert. Für echte Nutzerkonten, geteilte Favoriten, dynamische Inhalte, Analytik und Partnerangebote wäre später ein Backend nötig.

Die Partnersektion ist ein Platzhalter. Es gibt noch keine aktiven Affiliate-Verträge, Zahlungsabwicklung oder Einnahmen. Vor dem Start von Werbung oder Partnerschaften müssen Anbieter, Links, Kennzeichnungen, Datenschutz und rechtliche Pflichtseiten ergänzt werden.

## Technologie

Vanilla HTML, CSS und JavaScript. Keine externen Laufzeit-Abhängigkeiten. Google Fonts werden optional von Google Fonts geladen; bei Nichterreichbarkeit greift eine System-Fallback-Schrift.