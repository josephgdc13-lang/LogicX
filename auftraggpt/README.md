# AuftragGPT — Automatische Auftragsvorbereitung (MVP)

Ein statischer, interaktiver Prototyp für kleine Dienstleistungsbetriebe.

## Neu: Automatischer Ablauf

Wenn eine neue Kundenanfrage über das Formular gespeichert wird, führt AuftragGPT im Browser eine regelbasierte Textanalyse aus und erzeugt automatisch:

- eine sortierte Leistungsart (z. B. Garten, Reinigung, Hausmeisterservice oder Reparatur)
- einen kurzen Titel und eine Zusammenfassung
- erkannte Dringlichkeit und genannte Zeitwünsche
- erkannte Mengen-/Größenangaben, sofern vorhanden
- eine Liste vorgeschlagener Arbeitsschritte
- gezielte Rückfragen zu fehlenden Angaben
- einen verknüpften Angebotsentwurf mit vorbereitetem Leistungstext

Der neue Auftrag erhält den Status „Strukturiert“. Der Angebotsentwurf erscheint automatisch unter „Angebote“. Dort kann der Nutzer den Entwurf öffnen, Preis und Gültigkeit ergänzen und ihn aktualisieren.

## Weitere Funktionen

- Dashboard mit Anfragen, Angeboten und Auftragsstatus
- Kundenanfragen manuell erfassen und durchsuchen
- Statuswechsel: Strukturiert → In Bearbeitung → Angebot erstellt → Erledigt
- Kundenübersicht aus Anfragen
- Angebotsentwürfe bearbeiten und in die Zwischenablage kopieren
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

## Wichtige Grenzen und Datenschutz

Diese Version hat **keine generative KI**. Die Analyse nutzt feste, nachvollziehbare Textregeln direkt im Browser; sie kann falsch klassifizieren oder Details übersehen. Alle Vorschläge müssen geprüft werden.

Es gibt keine WhatsApp- oder E-Mail-Integration, keine Nutzerkonten, keine Cloud-Datenbank und keinen automatischen Versand. Alle Einträge bleiben ausschließlich im Local Storage des jeweils verwendeten Browsers und werden nicht zwischen Geräten synchronisiert.

Bitte in diesem Prototyp keine echten Kundendaten, privaten Telefonnummern, vollständigen Adressen oder vertraulichen Geschäftsinformationen speichern.

## Was für einen echten Geschäftsbetrieb noch fehlt

1. Backend mit sicherer Anmeldung und Datenbank.
2. Sichere serverseitige Verbindung zu einem KI-Modell. Ein API-Schlüssel darf niemals im Browsercode veröffentlicht werden.
3. Konfigurierbare betriebliche Preislisten, Steuern, Zuschläge und Kalkulationsregeln. Der Prototyp erfindet daher absichtlich keine Preise.
4. Offizielle WhatsApp-/E-Mail-APIs und Einwilligungs-/Vorlagenregeln.
5. Rollen- und Rechteverwaltung, Backups, Export/Löschung, Datenschutz und rechtliche Pflichtseiten.
6. Zahlungsanbieter und echte Tarife erst nach Tests und rechtlicher Prüfung.

## Geplante Preisidee

Starter kostenlos, Plus 19 €/Monat und Team 49 €/Monat sind nur Platzhalter für die Produktplanung. Es werden derzeit keine Gebühren erhoben.