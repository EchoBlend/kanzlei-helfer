# Stand Kanzlei-Helfer – 11.12.2026
Version/Live: 1.2.0 (Commit 91847ad, `main` = `origin/main`); Installer `paket\Kanzlei-Helfer-Setup-1.2.0.exe` lokal, nicht im Repo; auf dem Kanzlei-PC installiert (laut LIESMICH.md)

## Gilt
- Desktop-App: Electron 44 + Vite 6 + React 19 + Tailwind 4 + shadcn/ui; Hauptprozess `electron/`, Oberfläche `src/`
- Stammdaten-Scan aus DATEVconnect (rund 45 Felder, Leistungen, Beziehungen), Prüfung mit Ampel, Tabelle mit Spaltenfiltern, Gruppierung und eigenen Gruppen
- Serienmail: Vorlagen mit Platzhaltern, Anhänge (für alle oder pro Mandant), Outlook-Entwürfe oder direkt senden, Ausweg `.eml`
- Daten nur lokal unter `%APPDATA%\Kanzlei-Helfer`; Mandantendaten werden nicht gespeichert, nichts geht ins Internet
- Installer pro Benutzer, unsigniert (Windows-SmartScreen-Hinweis ist erwartet)

## Offen
- Outlook-COM-Weg (klassisches Outlook) ungetestet; bei neuem Outlook Versand auf `.eml` stellen
- Echtes DATEVconnect inkl. Auftragswesen (nur mit EO comfort) ungetestet
- Tests vorhanden: `npm run pruefe`, `npm run pruefe:app`; letzter Lauf für 1.2.0 nicht belegt
- Timo: `prototyp-powershell/` (alter PowerShell-Prototyp) behalten oder entfernen?
- Timo: `LIESMICH.md` als `README.md` umbenennen (Handbuch Abschnitt 2)?
- Timo: `.gitignore` um `.env*` ergänzen? (Repo ist öffentlich, kein `.env` vorhanden)

## Wo
- Regeln: CLAUDE.md · Wissen: WISSEN.md · Verlauf: `git log` (kein CHANGELOG.md) · Kompass-Projekt „Kanzlei“
