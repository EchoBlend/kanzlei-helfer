# Kanzlei-Helfer 1.3

Desktop-App: prüft Mandanten-Stammdaten aus DATEV, zeigt Leistungen und Zuständigkeiten, gruppiert Mandanten und schreibt sie per Vorlage an (Serienmail mit Anhängen, Outlook-Entwürfe).

## Installieren (Kanzlei-PC)
- `paket\Kanzlei-Helfer-Setup-1.3.0.exe` auf den PC kopieren und starten. Keine Adminrechte nötig (Installation pro Benutzer). Eine ältere Fassung wird ersetzt, Vorlagen, Signaturen, Gruppen und Protokoll bleiben (alte Klartext-Vorlagen und -Signatur werden übernommen).
- Windows warnt beim ersten Mal („Der Computer wurde durch Windows geschützt“), weil das Programm nicht gekauft signiert ist: **Weitere Informationen → Trotzdem ausführen**. Sperrt die IT unsignierte Programme, braucht es ihre Freigabe.
- Erster Start: **Einstellungen** → DATEVconnect-Adresse prüfen (Standard `http://localhost:58454/datev/api/master-data/v1`) → Speichern. Anmeldung läuft mit dem Windows-Konto.
- Zu Hause ausprobieren: Einstellungen → **Demodaten verwenden** (27 erfundene Mandanten).

## Was die App kann
- **Scan** („Neu scannen“ mit Fortschritt): Mandanten aus DATEVconnect mit rund 45 Feldern – Kontakt, Briefanrede, Person, Anschrift, Steuer, Bank, Gesellschaft (Rechtsform, Register, USt-IdNr.), Branche, Ansprechpartner, **Leistungen** (Aufgabenbereiche mit zuständigem Mitarbeiter), **Aufträge** (Auftragswesen, nur mit EO comfort), DATEV-Gruppen und -Kategorien.
- **Prüfung** mit Ampel: E-Mail, Telefon, Anschrift, Briefanrede, Geburtsdatum (Personen), Steuernummer, Finanzamt, Steuer-ID (mit Prüfziffer), IBAN (mit Prüfziffer), USt-IdNr./Rechtsform/Register (Gesellschaften, Register nur bei Pflicht), Zuständigkeit. Jede Regel in den Einstellungen abschaltbar.
- **Tabelle wie in DATEV:** Suche über alles, **Filterzeile pro Spalte**, Sortieren per Klick, **Gruppieren nach** Stand, Typ, Ort, Rechtsform, Finanzamt, Leistung, Zuständigem, Auftragsart, Gruppen … (Menü oder Rechtsklick auf den Spaltenkopf; Mandanten mit mehreren Leistungen stehen in jeder Gruppe), **Spaltenauswahl**, feste erste Spalten, Export für Excel. Ansicht bleibt gespeichert.
- **Eigene Gruppen** (Seitenleiste): Mandanten auswählen → „Zu Gruppe“, umbenennen, löschen, „Alle anschreiben“. Nur in der App, DATEV bleibt unverändert. DATEV-Gruppen stehen darunter zum Filtern.
- **Mehrere E-Mails und Beziehungen:** Jede Adresse mit Herkunft (Person, Inhaber, Unternehmen, Gesellschafter, Geschäftsführer, Ansprechpartner …) und DATEV-Bemerkung (z. B. „privat“). Beziehungen aus DATEV (`/relationships`) als Spalten „Beziehungen“ und „Verbund“ (gruppieren: Gesellschaft mit ihren Gesellschaftern). Von Beziehungspartnern zählt nur deren Standard-Adresse.
- **Serienmail:** Empfänger aus Auswahl oder Gruppe, Adressen per Regel (Standard-Adresse · alle eigenen · eigene + Beziehungen) oder pro Mandant angekreuzt (@-Knopf); mehrere Adressen gehen in eine Mail. GmbH ohne eigene Mail → an die Gesellschafter. Vorlage mit Platzhaltern (`{{Anrede}} {{Name}} {{Vorname}} {{Nachname}} {{Mandantennummer}} {{FehlendeAngaben}} {{Grussformel}} {{Datum}} {{Jahr}} {{Vorjahr}} {{Signatur}}`), Vorschau je Mandant, Anhänge für alle oder pro Mandant (`10004_Bescheid.pdf`), Outlook-Entwürfe oder direkt senden, .eml als Ausweg.
- **Formatierter Text** in Vorlagen, Serienmail und Signaturen: Schriftart, Größe (pt), fett/kursiv/unterstrichen, Schriftfarbe (Palette, „Weitere Farben“, „Automatisch“), Markierfarbe, Aufzählung/Nummerierung, „Formatierung entfernen“. Fläche immer weiß wie die Mail, auch im dunklen Design. Einfügen aus Word/Web wird bereinigt (keine Bilder, Skripte, Word-Reste). Mails gehen als HTML + Klartext (Outlook: `HTMLBody`, .eml: multipart/alternative). Grundschrift der Mails in den Einstellungen.
- **Signaturen** (Seitenleiste): allgemeine der Kanzlei + eigene (z. B. Name, Funktion, Durchwahl), wahlweise mit Kanzlei-Signatur darunter. Standard festlegen; in der Serienmail pro Versand umschaltbar. `{{Signatur}}` setzt die gewählte ein.
- **Vorlagen**, **Protokoll** (mit „Zuletzt angeschrieben“), **Einstellungen** (DATEVconnect, Prüfregeln, Auftragswesen-Status, Versand, Schrift der Mails, Hell/Dunkel).
- Aussehen: eigene Titelleiste, Seitenleiste auf Windows-11-Material (Mica), Systemschrift Segoe UI Variable, Petrol hell/dunkel.
- Daten: `%APPDATA%\Kanzlei-Helfer` (Einstellungen, Vorlagen, Signaturen, Gruppen, Ansicht, `protokoll.csv`, `ausgang\`). Mandantendaten werden nie gespeichert, nichts geht ins Internet: Schriften nur die installierten (Mail nennt nur den Namen), Rechtschreib-Wörterbuch liegt der App bei (`electron/woerterbuch`, sonst lädt Electron es von Google), Netz-Mitschnitt im Test: keine fremde Verbindung. Nicht übernommen (Datensparsamkeit): Konfession, SV- und Ausweisnummern.

## Entwickeln
- `npm install`, `npm run app` · Tests: `npm run pruefe`, `npm run pruefe:app` (Ende-zu-Ende gegen nachgebautes DATEVconnect mit Windows-Anmeldung) · `npm run installer`
- Demodaten neu erzeugen: `node tests/demodaten-bauen.cjs`
- Technik: Electron + React + Tailwind + shadcn/ui. Hauptprozess `electron/`, Oberfläche `src/`, Spalten in `src/lib/spalten.ts`, Farben/Schrift in `src/index.css`.

## Noch nicht in der Kanzlei getestet
- Outlook-Weg (COM) und echtes DATEVconnect inkl. Auftragswesen. Beim neuen Outlook: Versand auf „.eml-Dateien“.
