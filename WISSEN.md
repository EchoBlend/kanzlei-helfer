# Wissen Kanzlei-Helfer
Fallen und Rezepte; ergänzen, wenn etwas gelernt wird.

## DATEVconnect
- Desktop-API (REST), Basis `http://localhost:58454/datev/api/master-data/v1`; Anmeldung mit dem Windows-Konto (NTLM) über `net.fetch` und `auth-server-allowlist` im Hauptprozess
- Mandanten: `GET /clients` liefert `natural_person_id` bzw. `legal_person_id`; Details über `GET /addressees/{id}?expand=*`
- Beziehungen: `GET /relationships`. `has_addressee` = Gesellschaft/Eltern, `is_addressee` = Gesellschafter/Kind
- Beziehungspartner: nur deren Standard-Adresse zählt; Partner-Adressaten werden nachgeladen
- Auftragswesen (`order-management/v1/orders`) nur mit EO comfort; Leistungen über `/responsibilities`
- DATEV-Mails haben keine Art; privat/geschäftlich steht nur in `note`
- OpenAPI-Spezifikation öffentlich (MIT): Repo daniel-jorg-schuppelius/datev-php-sdk, `docs/OpenAPI/Desktop/Client Master Data-1.7.1.json`
- Bewusst nicht übernommen (Datensparsamkeit): Konfession, SV- und Ausweisnummern

## Outlook und Versand
- Outlook per PowerShell-COM über stdin; Daten als UTF-8-JSON-Datei
- Ausweg `.eml` mit X-Unsent, wenn neues Outlook genutzt wird
- Pro-Mandant-Anhänge: Dateiname beginnt mit der Mandantennummer (`10004_Bescheid.pdf`)
- Serienmail: Adressregel standard / eigene / alle, pro Mandant anpassbar; GmbH ohne eigene Mail geht an die Gesellschafter; mehrere Adressen in eine Mail
- Platzhalter: `{{Anrede}} {{Name}} {{Vorname}} {{Nachname}} {{Mandantennummer}} {{FehlendeAngaben}} {{Grussformel}} {{Datum}} {{Jahr}} {{Vorjahr}} {{Signatur}}`
- Outlook-Weg bisher ohne Test

## Oberfläche
- Stack: Electron 44, Vite 6, React 19, Tailwind 4, shadcn/ui
- Design: Petrol `#00665E`; Schrift Source Sans 3, IBM Plex Mono nur für Kennungen (IBAN, Steuer-ID, Nummern); Tailwind-Grade umgedeutet (sm = 15 px)
- Titelleiste: `titleBarStyle hidden` + `titleBarOverlay`; Mica über `backgroundMaterial` (Windows Build ≥ 22621); Test ohne Mica: `KH_OHNE_MICA`; Schrift Segoe UI Variable
- Tabelle: eigene Tabelle seit 1.1 (TanStack-Version überholt); Mandanten mit mehreren Leistungen erscheinen in jeder Gruppe
- Sticky Tabellenkopf braucht einen Container ohne `overflow`
- shadcn-Registry schreibt `import { cn } from "cn"` und npm-Pakete `cn`/`next-themes`: auf `@/lib/utils` umbiegen, Pakete entfernen
- 21st.dev verlangt seit 2026 Anmeldung; offene Quellen: `npx shadcn add` (ui.shadcn.com) oder Origin UI `comp-NNN.json` als Vorlage

## Befehle
- `npm run bau`: Typen prüfen und Build
- `npm run app`: Build, dann Electron starten
- `npm run pruefe`: `node --test "tests/*.test.cjs"` (Glob in Anführungszeichen)
- `npm run pruefe:app`: Playwright `_electron` gegen Fake-DATEVconnect mit Windows-Anmeldung (Port 58456); Dateidialog per `app.evaluate` ersetzt
- `npm run installer`: electron-builder, Ausgabe nach `paket\`
- Demodaten neu: `node tests/demodaten-bauen.cjs` (27 erfundene Mandanten)
- Eigener Daten-Ordner für Tests: Umgebungsvariable `KH_DATEN` (nur für automatische Tests)

## Fallen
- npm 11 lässt Electron- und esbuild-Skripte nicht laufen: `node node_modules/electron/install.js`
- Python-Heredoc: `\\n` wird zum echten Zeilenumbruch; Dateien lieber direkt schreiben
- Playwright erzwingt helles Design: `emulateMedia({colorScheme: null})` setzen
- Installer ist unsigniert: Windows warnt beim ersten Start („Weitere Informationen → Trotzdem ausführen“)
- Installer (`paket\`, ~110 MB je Version) bleiben lokal und werden per `gh release create` veröffentlicht

## Entscheidungen
- Desktop-App statt PowerShell-Prototyp; der Prototyp liegt in `prototyp-powershell\` und ist überholt
- Eigene Gruppen gibt es nur in der App; DATEV bleibt unverändert
- Demodaten statt echter Mandanten für Tests und Vorführungen
