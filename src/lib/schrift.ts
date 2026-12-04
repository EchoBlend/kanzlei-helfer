// Schriften für Mails: nur Namen von Schriften, die auf dem PC installiert sind.
// Es wird nie eine Schrift geladen (keine Webfonts, kein Netz) – der Empfänger-PC nimmt seine eigene
// oder die nächste Ersatzschrift. Gleiche Liste wie electron/versand.cjs (STAPEL).

/** Name → CSS-Schriftstapel mit Ersatzschriften. */
export const SCHRIFTEN: [string, string][] = [
  ["Aptos", "Aptos, Calibri, 'Segoe UI', Arial, sans-serif"],
  ["Calibri", "Calibri, Arial, sans-serif"],
  ["Arial", "Arial, Helvetica, sans-serif"],
  ["Segoe UI", "'Segoe UI', Arial, sans-serif"],
  ["Verdana", "Verdana, Arial, sans-serif"],
  ["Tahoma", "Tahoma, Arial, sans-serif"],
  ["Cambria", "Cambria, Georgia, serif"],
  ["Georgia", "Georgia, 'Times New Roman', serif"],
  ["Times New Roman", "'Times New Roman', Times, serif"],
];
export const GROESSEN = ["8", "9", "10", "10.5", "11", "12", "14", "16", "18", "20", "24", "28", "36"];
export const STANDARD_SCHRIFT = "Aptos", STANDARD_GROESSE = "11";

const sauber = (n: string) => n.replace(/[^\p{L}\p{N} \-]/gu, "").trim();
export const stapel = (name: string) => SCHRIFTEN.find(([n]) => n.toLowerCase() === name.toLowerCase())?.[1] ?? `'${sauber(name)}', Arial, sans-serif`;
/** Erster Name aus einem Stapel („'Segoe UI', Arial“ → „Segoe UI“), passend geschrieben. */
export function schriftName(f: string | null | undefined) {
  const erster = String(f ?? "").split(",")[0].trim().replace(/^["']|["']$/g, "");
  return SCHRIFTEN.find(([n]) => n.toLowerCase() === erster.toLowerCase())?.[0] ?? erster;
}

/**
 * Installiert? Lokal gemessen: Breite eines Probetexts in der Schrift gegen die Ersatzschriften.
 * Fehlt sie, fällt der Browser auf die Ersatzschrift zurück und die Breite bleibt gleich.
 */
const gemessen = new Map<string, boolean>();
export function istInstalliert(name: string) {
  if (gemessen.has(name)) return gemessen.get(name)!;
  const ctx = document.createElement("canvas").getContext("2d");
  let ja = false;
  if (ctx) {
    const probe = "mmmmmmmmmmlli WQ@#äöü 0123456789";
    for (const ersatz of ["monospace", "serif", "sans-serif"]) {
      ctx.font = `72px ${ersatz}`;
      const ohne = ctx.measureText(probe).width;
      ctx.font = `72px '${sauber(name)}', ${ersatz}`;
      if (ctx.measureText(probe).width !== ohne) { ja = true; break; }
    }
  }
  gemessen.set(name, ja);
  return ja;
}
/** Angebotene Schriften: die installierten aus der Liste (ohne Treffer, z. B. im Test, alle). */
export function lokaleSchriften() {
  const da = SCHRIFTEN.map(([n]) => n).filter(istInstalliert);
  return da.length ? da : SCHRIFTEN.map(([n]) => n);
}

/** Grundschrift der Mails (Einstellungen) – für Editor, Vorschau und Größenwahl. */
let grund = { schrift: STANDARD_SCHRIFT, groesse: STANDARD_GROESSE };
export const grundschrift = () => grund;
export function setzeGrundschrift(schrift?: string, groesse?: string) {
  grund = { schrift: schrift || STANDARD_SCHRIFT, groesse: groesse || STANDARD_GROESSE };
  const s = document.documentElement.style;
  s.setProperty("--mail-schrift", stapel(grund.schrift));
  s.setProperty("--mail-groesse", `${grund.groesse}pt`);
}
export const groesseText = (g: string) => g.replace(".", ",");
