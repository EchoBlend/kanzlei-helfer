/**
 * Installierte Schriften des PCs – dieselbe Liste, die Outlook und Word zeigen.
 * Rein lokal: Windows fragt die eigene Schriftenverwaltung (GDI+ InstalledFontCollection, auch
 * pro Benutzer installierte), Linux fontconfig (fc-list, nur für Entwicklung/Tests). Es wird keine
 * Schrift geladen oder heruntergeladen; Office-Cloud-Schriften erscheinen erst, wenn sie installiert sind.
 */
const path = require("node:path");
const { execFile } = require("node:child_process");

const POWERSHELL = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
const SKRIPT = `
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Drawing
$c = New-Object System.Drawing.Text.InstalledFontCollection
foreach ($f in $c.Families) { $f.Name }
$c.Dispose()
`;

/**
 * Familiennamen aus der Ausgabe: je Zeile ein Name (fc-list: erster vor dem Komma).
 * Nur Namen, die gefahrlos als Schriftname in CSS und Mail stehen (Buchstaben, Ziffern, Leerzeichen, Bindestrich) –
 * dieselbe Regel wie beim Speichern (ablage.cjs) und in der Mail (versand.cjs).
 */
function familienAus(text) {
  const namen = String(text ?? "").split(/\r?\n/).map((z) => z.split(",")[0].replace(/\\-/g, "-").trim())
    .filter((n) => n && n.length <= 60 && !n.startsWith("@") && /^[\p{L}\p{N}][\p{L}\p{N} \-]*$/u.test(n));
  return [...new Set(namen)].sort((a, b) => a.localeCompare(b, "de", { sensitivity: "base" }));
}

const lauf = (datei, args, eingabe) => new Promise((ok) => {
  try {
    const kind = execFile(datei, args, { timeout: 20000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (fehler, aus) => ok(fehler ? "" : String(aus || "")));
    kind.on("error", () => ok(""));
    if (eingabe !== undefined) { kind.stdin.on("error", () => {}); kind.stdin.end(eingabe); }
  } catch { ok(""); }
});

let liste = null;
/** Einmal je Programmstart ermittelt; ohne Ergebnis eine leere Liste (die Oberfläche nimmt dann ihre Grundauswahl). */
function installierteSchriften() {
  if (!liste) {
    liste = (process.platform === "win32"
      ? lauf(POWERSHELL, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-Command", "-"], SKRIPT + "\n\n")
      : lauf("fc-list", [":", "family"])).then(familienAus);
  }
  return liste;
}

module.exports = { installierteSchriften, familienAus };
