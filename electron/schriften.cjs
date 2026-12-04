/**
 * Installierte Schriften des PCs – wie in Outlook/Word, auch nachträglich installierte.
 * Rein lokal, keine Verbindung: Die Schriftdateien selbst werden gelesen (nur der Namensteil), aus
 * - dem Windows-Schriftenordner (für alle Benutzer),
 * - %LOCALAPPDATA%\Microsoft\Windows\Fonts (Rechtsklick → „Installieren“ legt Schriften seit Windows 10 pro Benutzer hier ab),
 * - den Einträgen der Windows-Registrierung (HKLM/HKCU …\Fonts, auch Schriften an anderen Orten),
 * dazu die Liste der Windows-Schriftenverwaltung (GDI+, kennt u. a. benannte Schnitte wie „Bahnschrift Light“).
 * Bei jedem Abruf neu gelesen: Was nach dem Start installiert wurde, erscheint beim nächsten Öffnen.
 * Linux (Entwicklung/Tests): Schriftenordner von fontconfig.
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFile } = require("node:child_process");

const WINDOWS = process.env.SystemRoot || process.env.windir || "C:\\Windows";
const POWERSHELL = path.join(WINDOWS, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
const REG = path.join(WINDOWS, "System32", "reg.exe");
const GDI_SKRIPT = `
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Drawing
$c = New-Object System.Drawing.Text.InstalledFontCollection
foreach ($f in $c.Families) { $f.Name }
$c.Dispose()
`;
const ENDUNG = /\.(ttf|otf|ttc|otc)$/i;

/** Nur Namen, die gefahrlos als Schriftname in CSS und Mail stehen (gleiche Regel wie ablage.cjs und versand.cjs). */
function namenSauber(liste) {
  const namen = liste.map((n) => String(n ?? "").replace(/\0/g, "").trim())
    .filter((n) => n && n.length <= 60 && !n.startsWith("@") && /^[\p{L}\p{N}][\p{L}\p{N} \-]*$/u.test(n));
  return [...new Set(namen)].sort((a, b) => a.localeCompare(b, "de", { sensitivity: "base" }));
}
/** Familiennamen aus Textausgabe: je Zeile ein Name (fc-list: erster vor dem Komma). */
const familienAus = (text) => namenSauber(String(text ?? "").split(/\r?\n/).map((z) => z.split(",")[0].replace(/\\-/g, "-")));

// ---------- Schriftdateien lesen (nur Tabellenverzeichnis und „name“-Tabelle) ----------
function lies(fd, pos, laenge) {
  const b = Buffer.alloc(laenge);
  return b.subarray(0, fs.readSync(fd, b, 0, laenge, pos));
}
/** Familienname (Name-ID 1, wie Outlook/Word ihn zeigen) aus der name-Tabelle; Deutsch vor Englisch vor anderen. */
function familieAusNameTabelle(b) {
  if (b.length < 6) return null;
  const anzahl = b.readUInt16BE(2), speicher = b.readUInt16BE(4);
  let bester = null, rang = 99;
  for (let i = 0; i < anzahl; i++) {
    const p = 6 + i * 12;
    if (p + 12 > b.length) break;
    const plattform = b.readUInt16BE(p), kodierung = b.readUInt16BE(p + 2), sprache = b.readUInt16BE(p + 4), id = b.readUInt16BE(p + 6);
    const laenge = b.readUInt16BE(p + 8), s = speicher + b.readUInt16BE(p + 10);
    if (id !== 1 || s + laenge > b.length) continue;
    let text = null, r;
    if (plattform === 3 || plattform === 0) {
      if (laenge % 2) continue;
      text = Buffer.from(b.subarray(s, s + laenge)).swap16().toString("utf16le");
      r = plattform === 0 ? 3 : sprache === 0x0407 ? 0 : sprache === 0x0409 ? 1 : 2;
    } else if (plattform === 1 && kodierung === 0) { text = b.toString("latin1", s, s + laenge); r = 4; }
    if (text && r < rang) { bester = text; rang = r; }
  }
  return bester;
}
function familieBei(fd, start) {
  const kopf = lies(fd, start, 12);
  if (kopf.length < 12 || ![0x00010000, 0x4f54544f, 0x74727565].includes(kopf.readUInt32BE(0))) return null; // TrueType, OpenType (OTTO), Apple
  const anzahl = Math.min(kopf.readUInt16BE(4), 200);
  const verz = lies(fd, start + 12, anzahl * 16);
  for (let i = 0; (i + 1) * 16 <= verz.length; i++) {
    if (verz.toString("latin1", i * 16, i * 16 + 4) !== "name") continue;
    return familieAusNameTabelle(lies(fd, verz.readUInt32BE(i * 16 + 8), Math.min(verz.readUInt32BE(i * 16 + 12), 512 * 1024)));
  }
  return null;
}
/** Familiennamen einer Datei (.ttc/.otc: jede Schrift der Sammlung). Kaputte Dateien liefern nichts. */
function familienAusDatei(datei) {
  let fd;
  try {
    fd = fs.openSync(datei, "r");
    const kopf = lies(fd, 0, 12);
    if (kopf.length < 12) return [];
    const starts = kopf.toString("latin1", 0, 4) === "ttcf"
      ? (() => { const t = lies(fd, 12, 4 * Math.min(kopf.readUInt32BE(8), 64)); return Array.from({ length: t.length / 4 }, (_, i) => t.readUInt32BE(i * 4)); })()
      : [0];
    return starts.map((s) => familieBei(fd, s)).filter(Boolean);
  } catch { return []; } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch { /* egal */ } }
}

// ---------- Wo liegen Schriften? ----------
function dateienIn(ordner, tiefe = 0, aus = []) {
  let eintraege = [];
  try { eintraege = fs.readdirSync(ordner, { withFileTypes: true }); } catch { return aus; }
  for (const e of eintraege) {
    const p = path.join(ordner, e.name);
    if (e.isDirectory() && tiefe < 3) dateienIn(p, tiefe + 1, aus);
    else if (e.isFile() && ENDUNG.test(e.name)) aus.push(p);
  }
  return aus;
}
const lauf = (datei, args, eingabe) => new Promise((ok) => {
  try {
    const kind = execFile(datei, args, { timeout: 20000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (fehler, aus) => ok(fehler ? "" : String(aus || "")));
    kind.on("error", () => ok(""));
    if (eingabe !== undefined) { kind.stdin.on("error", () => {}); kind.stdin.end(eingabe); }
  } catch { ok(""); }
});
/** Schriftdateien aus der Registrierung: Werte unter …\Fonts (Dateiname im Windows-Schriftenordner oder voller Pfad). */
async function registrierteDateien() {
  const aus = [];
  for (const schluessel of ["HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts", "HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Fonts"]) {
    for (const z of (await lauf(REG, ["query", schluessel])).split(/\r?\n/)) {
      const t = /^\s{2,}.+?\s{2,}REG_(?:EXPAND_)?SZ\s{2,}(.+?)\s*$/.exec(z);
      if (!t) continue;
      const wert = t[1].replace(/%([^%]+)%/g, (g, n) => process.env[n] ?? g);
      if (ENDUNG.test(wert)) aus.push(path.isAbsolute(wert) ? wert : path.join(WINDOWS, "Fonts", wert));
    }
  }
  return aus;
}
function schriftOrdner() {
  if (process.platform === "win32") {
    return [path.join(WINDOWS, "Fonts"), path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "Microsoft", "Windows", "Fonts")];
  }
  return ["/usr/share/fonts", "/usr/local/share/fonts", path.join(os.homedir(), ".local", "share", "fonts"), path.join(os.homedir(), ".fonts")];
}

/** GDI+-Liste einmal je Start (benannte Schnitte); neu installierte Dateien deckt das Lesen der Dateien ab. */
let gdi = null;
const gdiListe = () => (gdi ??= process.platform === "win32"
  ? lauf(POWERSHELL, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-Command", "-"], GDI_SKRIPT + "\n\n").then(familienAus)
  : Promise.resolve([]));

let laufend = null;
/** Alle installierten Schriften; gleichzeitige Abrufe teilen sich einen Durchgang. */
function installierteSchriften() {
  laufend ??= (async () => {
    const dateien = [...schriftOrdner().flatMap((o) => dateienIn(o)), ...(process.platform === "win32" ? await registrierteDateien() : [])];
    const einmal = [...new Map(dateien.map((d) => [d.toLowerCase(), d])).values()];
    const ausDateien = einmal.flatMap(familienAusDatei);
    return namenSauber([...ausDateien, ...(await gdiListe())]);
  })().finally(() => { laufend = null; });
  return laufend;
}

module.exports = { installierteSchriften, familienAus, familienAusDatei, namenSauber };
