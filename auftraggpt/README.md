# AuftragGPT — MVP

Ein statischer, interaktiver Prototyp eines Auftragsassistenten für kleine Dienstleistungsbetriebe.

## Enthaltene Funktionen

- Dashboard mit Demo-Kennzahlen und offenen Anfragen
- Kundenanfragen manuell erfassen und durchsuchen
- Statuswechsel: Neu → In Bearbeitung → Angebot erstellt → Erledigt
- Kundenübersicht aus Anfragen
- Angebotsentwürfe mit Betrag, Leistungsbeschreibung und Gültigkeit anlegen
- Angebotsentwurf in die Zwischenablage kopieren
- Beispieldaten zurücksetzen
- Responsive Darstellung für Desktop und Smartphone

## Lokal starten

Öffne `index.html` im Browser oder nutze einen lokalen statischen Server.

## Render Static Site

- Repository: `josephgdc13-lang/LogicX`
- Branch: `auftraggpt`
- Root Directory: `auftraggpt`
- Build Command: `echo "No build required"`
- Publish Directory: `.`

## Ehrliche MVP-Grenzen

Diese Version hat **keine echte KI**, keine WhatsApp- oder E-Mail-Integration, keine Nutzerkonten, keine Cloud-Datenbank, keinen automatischen Versand und keine Zahlungsabwicklung. Der Demo-Analysehinweis ist statischer Beispieltext. Alle veränderlichen Daten werden ausschließlich im Local Storage des jeweiligen Browsers gehalten und nicht zwischen Geräten geteilt.

Bitte in dieser Demo keine echten Kundendaten, privaten Telefonnummern, vollständigen Adressen oder vertraulichen Geschäftsinformationen speichern.

## Schritte vor einem echten kommerziellen Einsatz

1. Backend mit sicherer Anmeldung und Datenbank bereitstellen.
2. Datenschutz, Rollen- und Rechtekonzept, Lösch- und Exportfunktionen, Backups und Protokollierung implementieren.
3. KI-Anbieter und Kostenlimits bewusst auswählen; Inhalte nur mit geeigneter Rechtsgrundlage verarbeiten.
4. Offizielle WhatsApp-/E-Mail-APIs und Einwilligungs-/Vorlagenregeln integrieren.
5. Rechtliche Seiten, Impressum, Datenschutz, Auftragsverarbeitungsverträge und sichere Betriebsprozesse ergänzen.
6. Zahlungsanbieter und echte Tarife erst nach Tests und rechtlicher Prüfung hinzufügen.

## Geplante Preisidee

Starter kostenlos, Plus 19 €/Monat und Team 49 €/Monat sind nur Platzhalter für die Produktplanung. Es werden derzeit keine Gebühren erhoben.