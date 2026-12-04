/**
 * Alles, was der Kanzlei-Helfer auf die Platte schreibt, liegt in einem Ordner
 * (%APPDATA%\Kanzlei-Helfer): Einstellungen, Vorlagen, Gruppen (nur Mandantennummern), Ansicht,
 * Protokoll (Zeit, Mandantennr., Name, Empfänger, Betreff, Anhangnamen), festgelegte Standard-Adressen
 * (Mandantennr. → E-Mail-Adressen), eigene Signaturen und .eml-Ausgang.
 * Die DATEV-Stammdaten selbst leben nur im Arbeitsspeicher. Deinstallieren löscht den Ordner.
 */
const fs = require("node:fs");
const path = require("node:path");
const { FELDER } = require("./pruefung.cjs");
const { DATEV_STANDARD } = require("./netz.cjs");

const STANDARD = {
  datevconnect: DATEV_STANDARD,
  versand: "eml", // "eml" (rein lokal) | "outlook" (Entwurf im Postfach, wird mit Exchange/M365 abgeglichen) | "smtp" (direkter Versand, einzige Ausnahme vom Netz-Grundsatz)
  smtpHost: "smtp.hostinger.com",
  smtpPort: "465",
  smtpBenutzer: "",
  smtpAbsender: "",
  smtpName: "",
  smtpBcc: "", // Kopie jeder Mail an die eigene Adresse (SMTP legt nichts in „Gesendet“ ab)
  emlOrdner: "", // Zielordner für .eml-Dateien; leer = Unterordner „ausgang“ im Datenordner
  signatur: "Ihr Team der Steuerkanzlei", // Kanzlei-Signatur: Text (bis 1.4) oder formatiert (HTML)
  signaturStandard: "kanzlei", // "kanzlei" | "keine" | id einer eigenen Signatur (signaturen.json)
  schrift: "Aptos", // Grundschrift der Mails – nur ein Name, die Schrift kommt vom PC (nichts wird geladen)
  groesse: "11", // Grundgröße in pt
  nurAktive: true,
  demo: false,
  design: "system", // "system" | "hell" | "dunkel"
  regeln: {}, // Prüfregel → false heißt abgeschaltet; fehlt = an
};
const SPALTEN = ["Zeit", "Modus", "Vorlage", "Mandantennr", "Mandant", "An", "Betreff", "Ergebnis", "Anhaenge"];

// Excel führt Zellen, die mit = + - @ (oder Tab/CR) beginnen, als Formel aus (z. B. =HYPERLINK(...) mit Mandantendaten).
// Solche Werte bekommen ein ' vorangestellt – Excel zeigt sie dann als Text.
const FORMEL = /^[=+\-@\t\r\uFF1D\uFF0B\uFF0D\uFF20]/;
const entschaerfe = (w) => (FORMEL.test(w) ? "'" + w : w);
function csvZeile(werte) {
  return werte.map((w) => '"' + entschaerfe(String(w ?? "").replace(/[\r\n]+/g, " ")).replace(/"/g, '""') + '"').join(";");
}

/** Liest Zeilen, die csvZeile geschrieben hat (Felder in "", ; als Trenner). */
function csvLesen(text) {
  const zeilen = [];
  for (const roh of text.replace(/^﻿/, "").split(/\r?\n/).slice(1)) {
    if (!roh.trim()) continue;
    const felder = [];
    let f = "", inQ = false;
    for (let i = 0; i < roh.length; i++) {
      const c = roh[i];
      if (inQ) {
        if (c === '"' && roh[i + 1] === '"') { f += '"'; i++; }
        else if (c === '"') inQ = false;
        else f += c;
      } else if (c === '"') inQ = true;
      else if (c === ";") { felder.push(f); f = ""; }
      else f += c;
    }
    felder.push(f);
    zeilen.push(Object.fromEntries(SPALTEN.map((s, i) => [s, (felder[i] ?? "").replace(/^'(?=[=+\-@\t\r\uFF1D\uFF0B\uFF0D\uFF20])/, "")])));
  }
  return zeilen;
}

const istObjekt = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const text = (x, max) => String(x ?? "").slice(0, max);
/** Formatierter Text inkl. eingebetteter Bilder (data:) – großzügig, aber begrenzt. */
const MAX_HTML = 20 * 1024 * 1024;
/** Farben als #RRGGBB speichern: Chromium liefert rgb(…), Outlook versteht Hex am sichersten. */
const hexFarben = (h) => String(h ?? "").replace(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*[\d.]+\s*)?\)/gi,
  (_g, r, g, b) => "#" + [r, g, b].map((x) => Math.min(255, Number(x)).toString(16).padStart(2, "0")).join("").toUpperCase());
const html = (x) => hexFarben(text(x, MAX_HTML));

function saubereEinstellungen(roh) {
  const r = istObjekt(roh) ? roh : {};
  const e = { ...STANDARD };
  for (const k of Object.keys(STANDARD)) {
    if (!(k in r)) continue;
    if (k === "regeln") e.regeln = Object.fromEntries(Object.entries(istObjekt(r.regeln) ? r.regeln : {}).filter(([n, v]) => FELDER.includes(n) && typeof v === "boolean"));
    else if (k === "signatur") e.signatur = html(r.signatur);
    else e[k] = typeof STANDARD[k] === "boolean" ? r[k] === true : text(r[k], 2000);
  }
  // Schriftname landet im style-Attribut der Mail: keine Zeichen, die CSS oder HTML aufbrechen
  e.schrift = e.schrift.replace(/[^\p{L}\p{N} \-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 60) || STANDARD.schrift;
  const pt = Number(String(e.groesse).replace(",", "."));
  e.groesse = Number.isFinite(pt) && pt >= 6 && pt <= 72 ? String(Math.round(pt * 2) / 2) : STANDARD.groesse;
  e.signaturStandard = e.signaturStandard.slice(0, 100) || STANDARD.signaturStandard;
  e.emlOrdner = e.emlOrdner.trim();
  if (e.emlOrdner && !path.isAbsolute(e.emlOrdner)) e.emlOrdner = "";
  if (!["outlook", "eml", "smtp"].includes(e.versand)) e.versand = STANDARD.versand;
  if (!["system", "hell", "dunkel"].includes(e.design)) e.design = STANDARD.design;
  return e;
}
const saubereVorlagen = (liste) => liste.filter(istObjekt).slice(0, 500)
  .map((v) => ({ id: text(v.id, 100), name: text(v.name, 200), betreff: text(v.betreff, 1000), text: text(v.text, 100000),
    // formatierte Fassung (Farben, eingebettete Bilder als data:) – nur wenn vorhanden
    ...(typeof v.html === "string" && v.html ? { html: html(v.html) } : {}) }));
/** Eigene Signaturen; mitKanzlei: die Kanzlei-Signatur steht darunter. */
const saubereSignaturen = (liste) => liste.filter(istObjekt).slice(0, 200).map((s) => ({
  id: text(s.id, 100), name: text(s.name, 80).trim() || "Signatur", html: html(s.html), mitKanzlei: s.mitKanzlei !== false,
}));
const saubereGruppen = (liste) => liste.filter(istObjekt).slice(0, 500).map((g) => ({
  id: text(g.id, 100), name: text(g.name, 80).trim() || "Gruppe",
  mitglieder: [...new Set((Array.isArray(g.mitglieder) ? g.mitglieder : []).map(Number).filter(Number.isInteger))],
}));
/** Festgelegte Standard-Adressen: { Mandantennummer: [Adresse, …] } – nur in der App, DATEV bleibt unverändert. */
function saubereStandardAdressen(roh) {
  const r = {};
  if (!istObjekt(roh)) return r;
  for (const [k, v] of Object.entries(roh).slice(0, 50000)) {
    const nr = Number(k);
    if (!Number.isInteger(nr) || !Array.isArray(v)) continue;
    const liste = [...new Set(v.filter((a) => typeof a === "string" && a.trim() && a.length <= 320).map((a) => a.trim()))].slice(0, 50);
    if (liste.length) r[nr] = liste;
  }
  return r;
}
function saubereAnsicht(a) {
  if (!istObjekt(a)) return {};
  const sauber = {};
  if (Array.isArray(a.spalten)) sauber.spalten = a.spalten.filter((x) => typeof x === "string").slice(0, 100).map((x) => x.slice(0, 50));
  if (typeof a.gruppe === "string" || a.gruppe === null) sauber.gruppe = a.gruppe === null ? null : a.gruppe.slice(0, 50);
  if (typeof a.filterzeile === "boolean") sauber.filterzeile = a.filterzeile;
  if (istObjekt(a.sort) && typeof a.sort.id === "string" && typeof a.sort.ab === "boolean") sauber.sort = { id: a.sort.id.slice(0, 50), ab: a.sort.ab };
  // Spaltenbreiten (Pixel) je Spalte, vom Benutzer gezogen
  if (istObjekt(a.breiten)) {
    sauber.breiten = Object.fromEntries(Object.entries(a.breiten).filter(([k, v]) => k.length <= 50 && Number.isFinite(v))
      .slice(0, 100).map(([k, v]) => [k, Math.round(Math.min(2000, Math.max(48, v)))]));
  }
  return sauber;
}

function oeffneAblage(ordner) {
  fs.mkdirSync(ordner, { recursive: true });
  const datei = (n) => path.join(ordner, n);
  const liesJson = (n, sonst) => {
    try { return JSON.parse(fs.readFileSync(datei(n), "utf8")); } catch { return sonst; }
  };
  const schreibJson = (n, wert) => fs.writeFileSync(datei(n), JSON.stringify(wert, null, 2), "utf8");

  return {
    ordner,
    /** Zielordner der .eml-Dateien: gewählter Ordner oder Standard im Datenordner. */
    get ausgang() {
      const o = String(this.einstellungen().emlOrdner || "").trim();
      return o && path.isAbsolute(o) ? o : datei("ausgang");
    },
    tmp: datei("tmp"),

    /** SMTP-Passwort: nur verschlüsselt (Windows-Konto, Electron safeStorage), nie im Klartext und nie in der Oberfläche. */
    smtpPasswort(safeStorage) {
      try { return safeStorage.decryptString(fs.readFileSync(datei("smtp.bin"))); } catch { return ""; }
    },
    speichereSmtpPasswort(safeStorage, pw) {
      if (!pw) { fs.rmSync(datei("smtp.bin"), { force: true }); return false; }
      if (!safeStorage.isEncryptionAvailable()) throw new Error("Passwort kann auf diesem PC nicht sicher gespeichert werden");
      fs.writeFileSync(datei("smtp.bin"), safeStorage.encryptString(String(pw).slice(0, 500)));
      return true;
    },
    hatSmtpPasswort() { return fs.existsSync(datei("smtp.bin")); },

    einstellungen() {
      return saubereEinstellungen(liesJson("einstellungen.json", {}));
    },
    speichereEinstellungen(neu) {
      const e = saubereEinstellungen({ ...this.einstellungen(), ...(neu && typeof neu === "object" ? neu : {}) });
      schreibJson("einstellungen.json", e);
      return e;
    },

    // Beim Lesen wie beim Speichern geprüft: Eine kaputte oder fremde Datei darf die App nicht lahmlegen.
    vorlagen() {
      const v = liesJson("vorlagen.json", null);
      return Array.isArray(v) ? saubereVorlagen(v) : JSON.parse(fs.readFileSync(path.join(__dirname, "standard-vorlagen.json"), "utf8"));
    },
    speichereVorlagen(liste) {
      if (!Array.isArray(liste)) throw new Error("Vorlagen: Liste erwartet");
      const sauber = saubereVorlagen(liste);
      schreibJson("vorlagen.json", sauber);
      return sauber;
    },

    /** Eigene Signaturen (die allgemeine der Kanzlei steht in den Einstellungen). */
    signaturen() {
      const s = liesJson("signaturen.json", []);
      return Array.isArray(s) ? saubereSignaturen(s) : [];
    },
    speichereSignaturen(liste) {
      if (!Array.isArray(liste)) throw new Error("Signaturen: Liste erwartet");
      const sauber = saubereSignaturen(liste);
      schreibJson("signaturen.json", sauber);
      return sauber;
    },

    /** Eigene Mandantengruppen, nur in der App (DATEV bleibt unverändert). */
    gruppen() {
      const g = liesJson("gruppen.json", []);
      return Array.isArray(g) ? saubereGruppen(g) : [];
    },
    speichereGruppen(liste) {
      if (!Array.isArray(liste)) throw new Error("Gruppen: Liste erwartet");
      const sauber = saubereGruppen(liste);
      schreibJson("gruppen.json", sauber);
      return sauber;
    },

    /** Tabellenansicht (sichtbare Spalten, Gruppierung, Filterzeile) überdauert den Neustart. */
    ansicht() {
      return saubereAnsicht(liesJson("ansicht.json", {}));
    },
    speichereAnsicht(a) {
      const sauber = saubereAnsicht(a);
      schreibJson("ansicht.json", sauber);
      return sauber;
    },

    /** Pro Mandant festgelegte Standard-Adressen für Mails (überstimmen die Standard-Adresse aus DATEV). */
    standardAdressen() {
      return saubereStandardAdressen(liesJson("standard-adressen.json", {}));
    },
    /** liste leer oder null → Festlegung aufheben (wieder DATEV-Standard). */
    setzeStandardAdressen(nummer, liste) {
      if (!Number.isInteger(nummer)) throw new Error("Mandantennummer fehlt");
      const alle = this.standardAdressen();
      if (Array.isArray(liste) && liste.length) alle[nummer] = liste; else delete alle[nummer];
      const sauber = saubereStandardAdressen(alle);
      schreibJson("standard-adressen.json", sauber);
      return sauber;
    },

    /** Zwischendateien für Outlook (Adressen, Texte) – beim Start und Beenden weg. */
    raeumeTmp() {
      try { fs.rmSync(datei("tmp"), { recursive: true, force: true }); } catch { /* nächstes Mal */ }
    },

    protokoll() {
      try { return csvLesen(fs.readFileSync(datei("protokoll.csv"), "utf8")); } catch { return []; }
    },
    protokolliere(eintraege) {
      const f = datei("protokoll.csv");
      // BOM, damit Excel die Umlaute richtig zeigt
      if (!fs.existsSync(f)) fs.writeFileSync(f, "﻿" + csvZeile(SPALTEN) + "\r\n", "utf8");
      fs.appendFileSync(f, eintraege.map((e) => csvZeile(SPALTEN.map((s) => e[s])) + "\r\n").join(""), "utf8");
    },
  };
}

module.exports = { oeffneAblage, csvZeile, csvLesen, hexFarben, STANDARD };
