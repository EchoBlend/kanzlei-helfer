/**
 * Formatierter Mailtext: Schriften, Größen, Farben, Bereinigen und Umwandeln.
 *
 * Vorlagen, Signaturen und Serienmail speichern HTML. Erlaubt ist nur, was Outlook sicher
 * darstellt: fett/kursiv/unterstrichen, Schriftart, Größe in pt, Schrift- und Markierfarbe,
 * Listen, Links. Alles andere (Word-Reste, Skripte, Bilder) fliegt beim Bereinigen raus.
 */
import type { CSSProperties } from "react";

export const SCHRIFTEN: { name: string; stapel: string }[] = [
  { name: "Calibri", stapel: "Calibri, Arial, sans-serif" },
  { name: "Aptos", stapel: "Aptos, Calibri, Arial, sans-serif" },
  { name: "Arial", stapel: "Arial, Helvetica, sans-serif" },
  { name: "Segoe UI", stapel: "'Segoe UI', Arial, sans-serif" },
  { name: "Verdana", stapel: "Verdana, Arial, sans-serif" },
  { name: "Tahoma", stapel: "Tahoma, Arial, sans-serif" },
  { name: "Cambria", stapel: "Cambria, Georgia, serif" },
  { name: "Georgia", stapel: "Georgia, 'Times New Roman', serif" },
  { name: "Times New Roman", stapel: "'Times New Roman', Times, serif" },
];
/**
 * Ist die Schrift auf diesem PC installiert? Gemessen wird lokal (Textbreite gegenüber den
 * Ersatzschriften) – es wird nie eine Schrift aus dem Netz geladen.
 */
const installiert = new Map<string, boolean>();
export function istInstalliert(name: string) {
  if (!installiert.has(name)) {
    const c = document.createElement("canvas").getContext("2d");
    const probe = "mmmmmmmmmmlli1WQ@#äöüß";
    installiert.set(name, !!c && ["monospace", "serif", "sans-serif"].some((g) => {
      c.font = `72px ${g}`;
      const ohne = c.measureText(probe).width;
      c.font = `72px '${name.replace(/'/g, "")}', ${g}`;
      return c.measureText(probe).width !== ohne;
    }));
  }
  return installiert.get(name)!;
}
/** Auswahl im Editor und in den Einstellungen: nur Schriften, die hier installiert sind. */
export const lokaleSchriften = () => SCHRIFTEN.map((s) => s.name).filter(istInstalliert);

export const GROESSEN = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 24, 28];

/** Schriftfarben wie in Outlook: Standard + je Farbe eine dunklere Stufe. */
export const FARBEN: { name: string; wert: string }[] = [
  { name: "Schwarz", wert: "#000000" }, { name: "Dunkelgrau", wert: "#404040" }, { name: "Grau", wert: "#7F7F7F" },
  { name: "Dunkelblau", wert: "#1F3864" }, { name: "Blau", wert: "#2E74B5" }, { name: "Petrol", wert: "#00665E" },
  { name: "Grün", wert: "#38761D" }, { name: "Dunkelrot", wert: "#990000" }, { name: "Rot", wert: "#C00000" }, { name: "Orange", wert: "#C55A11" },
];
export const MARKER: { name: string; wert: string }[] = [
  { name: "Gelb", wert: "#FFFF00" }, { name: "Hellgrün", wert: "#C6EFCE" }, { name: "Hellblau", wert: "#DDEBF7" },
  { name: "Rosa", wert: "#FCE4EC" }, { name: "Hellgrau", wert: "#E7E6E6" },
];
/** Platzhalterfarben für „Automatisch“ und „Keine Markierung“: werden nach dem Befehl wieder entfernt. */
export const OHNE_FARBE = "#010203";
export const OHNE_MARKER = "#010204";

export const stapel = (name: string) => SCHRIFTEN.find((s) => s.name.toLowerCase() === name.toLowerCase())?.stapel ?? `'${name.replace(/['";<>]/g, "")}', sans-serif`;
/** Erster Name aus einer CSS-Schriftliste, z. B. "\"Segoe UI\", Arial" → Segoe UI. */
export const schriftName = (familie: string) => {
  const erster = familie.split(",")[0]?.trim().replace(/^["']|["']$/g, "") ?? "";
  return SCHRIFTEN.find((s) => s.name.toLowerCase() === erster.toLowerCase())?.name ?? erster;
};
export const grundstil = (schrift: string, groesse: number | string): CSSProperties => ({ fontFamily: stapel(schrift), fontSize: `${groesse}pt` });
const grundCss = (schrift: string, groesse: number | string) => `font-family: ${stapel(schrift)}; font-size: ${groesse}pt;`;

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Klartext (alte Vorlagen, Signatur aus 1.2) → HTML mit einer Zeile pro <div>, wie der Editor sie erzeugt. */
export const textZuHtml = (t: string) => (t ?? "").split(/\r?\n/).map((z) => (z ? `<div>${esc(z)}</div>` : "<div><br></div>")).join("");
/** Sieht der Wert schon nach HTML aus? Sonst ist es Klartext aus einer älteren Fassung. */
export const istHtml = (s: string) => /<(div|br|p|span|b|i|u|strong|em|ul|ol|font|a)\b/i.test(s ?? "");
export const alsHtml = (s: string) => (istHtml(s) ? bereinigen(s) : textZuHtml(s));

const BLOCK = new Set(["DIV", "P", "LI", "UL", "OL", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "TABLE", "TR", "PRE"]);

/** HTML → Klartext (für den Textteil der Mail und die Prüfung auf offene Platzhalter). */
export function htmlZuText(html: string) {
  const body = new DOMParser().parseFromString(html ?? "", "text/html").body;
  let aus = "";
  const zeile = () => { if (aus && !aus.endsWith("\n")) aus += "\n"; };
  const lauf = (n: Node, nr: { i: number } | null) => {
    if (n.nodeType === Node.TEXT_NODE) { aus += (n.textContent ?? "").replace(/[ \t\r\n]+/g, " "); return; }
    if (n.nodeType !== Node.ELEMENT_NODE) return;
    const tag = (n as Element).tagName;
    if (tag === "BR") { aus += "\n"; return; }
    if (tag === "SCRIPT" || tag === "STYLE") return;
    const block = BLOCK.has(tag);
    if (block) zeile();
    if (tag === "LI") aus += nr ? `${++nr.i}. ` : "– ";
    const innen = tag === "OL" ? { i: 0 } : tag === "UL" ? null : nr;
    for (const k of n.childNodes) lauf(k, innen);
    if (block) zeile();
  };
  for (const k of body.childNodes) lauf(k, null);
  return aus.replace(/ /g, " ").replace(/ +\n/g, "\n").replace(/\n+$/, "");
}

const ERLAUBT = new Set(["B", "STRONG", "I", "EM", "U", "S", "BR", "DIV", "SPAN", "UL", "OL", "LI", "A"]);
const ALS_DIV = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "TABLE", "TBODY", "THEAD", "TR", "CENTER", "SECTION", "ARTICLE", "HEADER", "FOOTER", "PRE", "ADDRESS"]);
const WEG = new Set(["SCRIPT", "STYLE", "HEAD", "META", "TITLE", "LINK", "IFRAME", "FRAME", "OBJECT", "EMBED", "SVG", "MATH", "TEMPLATE",
  "IMG", "PICTURE", "VIDEO", "AUDIO", "CANVAS", "INPUT", "BUTTON", "SELECT", "TEXTAREA", "FORM", "NOSCRIPT", "XML", "BASE"]);
const STILE = ["font-family", "font-size", "font-weight", "font-style", "color", "background-color", "text-align"] as const;
/** <font size="1…7"> → pt */
const FONT_PT: Record<string, string> = { "1": "8pt", "2": "10pt", "3": "12pt", "4": "14pt", "5": "18pt", "6": "24pt", "7": "36pt" };

/** rgb(…) → #RRGGBB: Outlook (Word) kennt Hex sicher, rgb() nicht überall. */
export function hex(farbe: string) {
  const t = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i.exec(farbe.trim());
  if (!t) return farbe.trim();
  if (t[4] !== undefined && parseFloat(t[4]) === 0) return "transparent";
  return "#" + [t[1], t[2], t[3]].map((x) => Number(x).toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** Übernimmt nur erlaubte Stile; Unterstreichen/Durchstreichen als text-decoration (versteht Outlook). */
function stileUebernehmen(von: HTMLElement, nach: HTMLElement) {
  for (const p of STILE) {
    let v = von.style.getPropertyValue(p);
    if (!v || /url\(|expression|javascript:/i.test(v)) continue;
    if (p === "color" || p === "background-color") {
      v = hex(v);
      if (v === "transparent" || v === "initial" || v === "inherit") continue;
    }
    if (p === "font-weight" && /^(normal|400)$/.test(v)) continue;
    nach.style.setProperty(p, v);
  }
  const deko = von.style.getPropertyValue("text-decoration-line") || von.style.getPropertyValue("text-decoration");
  const linien = ["underline", "line-through"].filter((l) => deko.includes(l));
  if (linien.length) nach.style.setProperty("text-decoration", linien.join(" "));
}

/**
 * Lässt nur sichere, Outlook-taugliche Formatierung übrig (Einfügen aus Word/Web, alte Dateien).
 * Unbekannte Elemente werden aufgelöst (Text bleibt), gefährliche samt Inhalt entfernt.
 */
export function bereinigen(html: string) {
  const quelle = new DOMParser().parseFromString(html ?? "", "text/html").body;
  const doc = document.implementation.createHTMLDocument("");
  const ziel = doc.createElement("div");
  const lauf = (von: Node, nach: Node) => {
    for (const n of [...von.childNodes]) {
      if (n.nodeType === Node.TEXT_NODE) { nach.appendChild(doc.createTextNode(n.textContent ?? "")); continue; }
      if (n.nodeType !== Node.ELEMENT_NODE) continue;
      const el = n as HTMLElement;
      const roh = el.tagName.toUpperCase();
      if (WEG.has(roh)) continue;
      if (roh === "TD" || roh === "TH") { lauf(el, nach); nach.appendChild(doc.createTextNode(" ")); continue; }
      const tag = ALS_DIV.has(roh) ? "DIV" : roh === "FONT" ? "SPAN" : roh;
      const href = el.getAttribute("href") ?? "";
      if (!ERLAUBT.has(tag) || (tag === "A" && !/^(https?:|mailto:)/i.test(href.trim()))) { lauf(el, nach); continue; }
      const neu = doc.createElement(tag);
      if (tag === "A") neu.setAttribute("href", href.trim());
      stileUebernehmen(el, neu);
      if (roh === "FONT") {
        const face = el.getAttribute("face"), size = el.getAttribute("size"), color = el.getAttribute("color");
        if (face && !neu.style.fontFamily) neu.style.fontFamily = stapel(schriftName(face));
        if (size && FONT_PT[size] && !neu.style.fontSize) neu.style.fontSize = FONT_PT[size];
        if (color && !neu.style.color) neu.style.color = hex(color);
      }
      const align = el.getAttribute("align");
      if (align && /^(left|right|center|justify)$/i.test(align) && !neu.style.textAlign) neu.style.textAlign = align.toLowerCase();
      if (tag === "SPAN" && !neu.getAttribute("style")) { lauf(el, nach); continue; }
      lauf(el, neu);
      nach.appendChild(neu);
    }
  };
  lauf(quelle, ziel);
  // Stil als Text festschreiben: der Browser schreibt Farben sonst als rgb(), Outlook versteht Hex am sichersten.
  for (const el of ziel.querySelectorAll<HTMLElement>("[style]")) el.setAttribute("style", stilText(el));
  return ziel.innerHTML;
}

function stilText(el: HTMLElement) {
  const teile: string[] = [];
  for (const p of [...STILE, "text-decoration"]) {
    let v = el.style.getPropertyValue(p);
    if (!v) continue;
    if (p === "color" || p === "background-color") v = hex(v);
    teile.push(`${p}: ${v}`);
  }
  return teile.join("; ");
}

/** Fertige Mail: Grundschrift auf body und Hülle, damit Outlook und andere Programme sie übernehmen. */
export function mailHtml(inhalt: string, schrift: string, groesse: number | string) {
  const s = grundCss(schrift, groesse);
  return `<!DOCTYPE html>\r\n<html><head><meta charset="utf-8"></head><body style="${s}"><div style="${s}">${inhalt}</div></body></html>`;
}
