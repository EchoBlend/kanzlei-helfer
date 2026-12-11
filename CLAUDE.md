# Kanzlei-Helfer

> Teil von Echoblend · Karte + globale Regeln: Repo `EchoBlend/echoblend` (`KARTE.md`) · Stand: `STAND.md` · Kompass-Projekt: „Kanzlei“

## Regeln
- Das Repo ist öffentlich: keine echten Mandantendaten, Kanzleiinterna, Tokens, Passwörter oder persönliche Pfade in Code, Tests, Doku oder Commits. Testdaten bleiben erfunden (`electron/demodaten.json`, `tests/demodaten-bauen.cjs`).
- Mandantendaten nie speichern oder loggen; sie bleiben im Arbeitsspeicher.
- DATEVconnect nur über `localhost`; nichts ins Internet senden.
- Vor dem Commit prüfen: `npm run bau` (Typen + Build) und `npm run pruefe`; bei Oberfläche oder Versand zusätzlich `npm run pruefe:app`.
- Spalten: Register `src/lib/spalten.ts`. Farben und Schrift: `src/index.css`.
- Tests mit eigenem Datenordner laufen lassen (`KH_DATEN`); echte Nutzerdaten nicht anfassen.
- Installer bauen: `npm run installer` (Ausgabe `paket\`, nicht ins Repo).
- Commits nach Conventional Commits, direkt auf `main`; nur eigene Änderungen committen.
- Neue Dateien oben nur nach Repo-Handbuch (README, CLAUDE, STAND, WISSEN, CHANGELOG); alles andere in Ordnern.

## Stand
Siehe `STAND.md`, Verlauf: `git log`. Wissen und Fallen: `WISSEN.md`.
