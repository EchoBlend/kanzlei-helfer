// Formatierte Mails und verstellbare Bereiche: echte App mit Demodaten.
// Farbe + Bild in der Serienmail → .eml mit HTML (Farbe) und eingebettetem Bild (cid); Vorlage mit Farbe bleibt gespeichert;
// Schriftart, Größe, Markierung und Grundschrift landen in der Mail (Farben als Hex, nie rgb);
// eigene Signatur mit Kanzlei-Signatur darunter, Standard, „Keine Signatur“;
// Spaltenbreite und Breite der Empfängerspalte lassen sich ziehen und bleiben nach Neustart.
// Start: npm run pruefe:editor   (läuft auch im Release-Workflow)
import { _electron as electron } from "playwright-core";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const WURZEL = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let fehler = 0;
const pruefe = (ok, text) => { console.log(`${ok ? "OK  " : "FAIL"} ${text}`); if (!ok) fehler++; };

const daten = fs.mkdtempSync(path.join(os.tmpdir(), "kh-editor-"));
fs.writeFileSync(path.join(daten, "einstellungen.json"), JSON.stringify({ demo: true, versand: "eml", design: "hell", schrift: "Verdana", groesse: "12" }));
const bild = path.join(daten, "logo.png");
fs.writeFileSync(bild, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR42mNk+M/AwMDAxMDAwMDAAAAOAgEB0MBiOgAAAABJRU5ErkJggg==", "base64"));
const args = [WURZEL];
if (process.platform === "linux" && process.getuid?.() === 0) args.unshift("--no-sandbox");
const starte = async () => {
  const app = await electron.launch({ args, cwd: WURZEL, env: { ...process.env, KH_DATEN: daten, KH_TEST: "1", KH_OHNE_MICA: "1" } });
  const seite = await app.firstWindow();
  await seite.setViewportSize({ width: 1440, height: 900 });
  await seite.waitForSelector('tr[data-nummer="10006"]', { timeout: 30000 });
  // Dateiauswahl für „Bild einfügen“ ohne Fenster: liefert das Testbild
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, bild);
  return { app, seite };
};
const breite = (seite, sel) => seite.$eval(sel, (e) => Math.round(e.getBoundingClientRect().width));
const zieheUm = async (seite, sel, dx) => {
  // Offene Auswahllisten/Paletten sperren Mausereignisse auf der Seite (body pointer-events: none) – erst zu sein lassen
  await seite.keyboard.press("Escape");
  await seite.waitForFunction(() => getComputedStyle(document.body).pointerEvents !== "none" && !document.querySelector("[data-radix-popper-content-wrapper]"), null, { timeout: 5000 }).catch(() => {});
  const b = await seite.locator(sel).boundingBox();
  await seite.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await seite.mouse.down();
  await seite.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2, { steps: 5 });
  await seite.mouse.up();
};

// Testschrift „nachträglich installieren“ (pro Benutzer, wie Rechtsklick → Installieren) und wieder entfernen
const TESTSCHRIFT = path.join(WURZEL, "tests", "schrift", "KH-Testschrift.ttf");
const SCHRIFT_REG = "HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Fonts";
const schriftZiel = process.platform === "win32"
  ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "Microsoft", "Windows", "Fonts", "KH-Testschrift-Editortest.ttf")
  : path.join(os.homedir(), ".local", "share", "fonts", "KH-Testschrift-Editortest.ttf");
const schriftInstallieren = () => {
  fs.mkdirSync(path.dirname(schriftZiel), { recursive: true });
  fs.copyFileSync(TESTSCHRIFT, schriftZiel);
  if (process.platform === "win32") execFileSync("reg", ["add", SCHRIFT_REG, "/v", "KH Testschrift (TrueType)", "/t", "REG_SZ", "/d", schriftZiel, "/f"]);
};
const schriftEntfernen = () => {
  fs.rmSync(schriftZiel, { force: true });
  if (process.platform === "win32") try { execFileSync("reg", ["delete", SCHRIFT_REG, "/v", "KH Testschrift (TrueType)", "/f"], { stdio: "ignore" }); } catch { /* war nicht da */ }
};
schriftEntfernen();

let { app, seite } = await starte();
try {
  // 1. Spaltenbreite ziehen
  const vorher = await breite(seite, "th[data-spalte=name]");
  await zieheUm(seite, "[data-spaltengriff=name]", 120);
  const nachher = await breite(seite, "th[data-spalte=name]");
  pruefe(nachher - vorher >= 100, `Spalte „Mandant“ breiter gezogen (${vorher} → ${nachher})`);

  // 2. Serienmail: Text färben, Bild einfügen
  await seite.click('tr[data-nummer="10006"] button[role=checkbox]');
  await seite.click("[data-knopf=anschreiben]");
  await seite.waitForSelector("[data-empfaenger]");
  await seite.click("#vorlage");
  await seite.click("[role=option]:has-text('Unterlagen Einkommensteuer')");
  const editor = seite.locator("#text");
  await editor.click();
  await seite.keyboard.press("Control+End");
  await seite.keyboard.press("Enter");
  await seite.keyboard.type("Wichtig");
  await seite.keyboard.down("Shift");
  for (let i = 0; i < "Wichtig".length; i++) await seite.keyboard.press("ArrowLeft");
  await seite.keyboard.up("Shift");
  await seite.click("[data-knopf=schriftfarbe]");
  await seite.click('[data-farbe="#FF0000"]');
  await seite.keyboard.press("End");
  // Schriftart, Größe und Markierung für ein zweites Wort
  await seite.keyboard.press("Enter");
  await seite.keyboard.type("Groß");
  await seite.keyboard.down("Shift");
  for (let i = 0; i < "Groß".length; i++) await seite.keyboard.press("ArrowLeft");
  await seite.keyboard.up("Shift");
  await seite.click("[data-feld=schriftart]");
  // Alle installierten Schriften wie in Outlook (Windows: z. B. Consolas, Courier New), nicht nur die Grundliste
  const GRUND = ["Aptos", "Calibri", "Arial", "Segoe UI", "Verdana", "Tahoma", "Cambria", "Georgia", "Times New Roman"];
  const mehr = await seite.waitForFunction((grund) => {
    const n = [...document.querySelectorAll("[role=option][data-schrift]")].map((o) => o.dataset.schrift);
    return n.some((x) => !grund.includes(x)) ? n : null;
  }, GRUND, { timeout: 30000 }).then((h) => h.jsonValue()).catch(() => []);
  const erwartet = process.platform === "win32" ? ["Consolas", "Courier New"] : [];
  pruefe(mehr.length > GRUND.length && erwartet.every((x) => mehr.includes(x)), `Schriftliste mit allen installierten Schriften (${mehr.length}: ${mehr.slice(0, 8).join(", ")} …)`);
  await seite.click('[role=option][data-schrift="Arial"]');
  await seite.click("[data-feld=schriftgroesse]");
  await seite.click('[role=option][data-groesse="14"]');
  await seite.click("[data-knopf=markieren]");
  await seite.click('[data-palette=markieren] [data-farbe="#FFFF00"]');
  await seite.keyboard.press("End");
  pruefe(await seite.locator('#text span[style*="font-family"]', { hasText: "Groß" }).count() === 1, "Schriftart Arial im Editor");
  await seite.click("[data-knopf=bild]");
  await seite.waitForSelector('#text img[src^="data:image/png"]');
  pruefe(await seite.locator('#text span[style*="color"]', { hasText: "Wichtig" }).count() === 1, "Text im Editor rot gefärbt");
  pruefe(await seite.locator('[data-vorschau] img[src^="data:image/png"]').count() === 1, "Vorschau zeigt das Bild");

  // 3. Rechte Spalte breiter ziehen
  const asideVorher = await breite(seite, "aside");
  await zieheUm(seite, '[data-teiler="Breite von Empfänger und Vorschau"]', -150);
  const asideNachher = await breite(seite, "aside");
  pruefe(asideNachher - asideVorher >= 120, `Empfänger/Vorschau breiter gezogen (${asideVorher} → ${asideNachher})`);

  // 4. .eml: HTML mit Farbe, eingebettetes Bild, Klartext
  await seite.click("[data-knopf=erstellen]");
  await seite.waitForSelector("text=als .eml-Datei gespeichert", { timeout: 15000 });
  const datei = fs.readdirSync(path.join(daten, "ausgang"))[0];
  const eml = fs.readFileSync(path.join(daten, "ausgang", datei), "utf8");
  const teil = (typ) => Buffer.from((new RegExp(`Content-Type: ${typ}; charset=utf-8\\r\\nContent-Transfer-Encoding: base64\\r\\n\\r\\n([A-Za-z0-9+/=\\r\\n]+?)\\r\\n--`).exec(eml)?.[1] ?? "").replace(/\r\n/g, ""), "base64").toString("utf8");
  const html = teil("text/html"), text = teil("text/plain");
  const cid = /Content-ID: <([^>]+)>/.exec(eml)?.[1];
  pruefe(/multipart\/alternative/.test(eml) && /multipart\/related/.test(eml), "Mail mit Klartext und formatierter Fassung");
  pruefe(/<span style="color: #FF0000;?">Wichtig<\/span>/i.test(html), `HTML enthält die rote Schrift als Hex (${(/<span[^>]*>Wichtig/.exec(html) || [""])[0]})`);
  pruefe(!!cid && html.includes(`cid:${cid}`) && !html.includes("data:image"), "Bild eingebettet (cid), nicht als data:");
  pruefe(text.includes("Wichtig") && !/</.test(text), "Klartext ohne HTML");
  const gross = (/<span[^>]*>(?:<[^>]+>)*Groß/.exec(html) || [""])[0];
  pruefe(/font-family: Arial/.test(gross) && /font-size: 14pt/.test(gross) && /background-color: #FFFF00/i.test(gross), `Schriftart, Größe und Markierung in der Mail (${gross})`);
  pruefe(/<body style="font-family:Verdana,Arial,sans-serif;font-size:12pt/.test(html), "Grundschrift aus den Einstellungen (Verdana 12 pt)");
  pruefe(!/rgba?\(/i.test(html), "Farben in der Mail nur als Hex, kein rgb()");
  pruefe(html.includes("Ihr Team der Steuerkanzlei"), "Kanzlei-Signatur in der Mail");
  await app.close();

  // 5. Neustart: Breiten bleiben; Vorlage mit Farbe speichern und wieder öffnen
  ({ app, seite } = await starte());
  pruefe(Math.abs((await breite(seite, "th[data-spalte=name]")) - nachher) <= 2, "Spaltenbreite nach Neustart gleich");
  await seite.click("text=Vorlagen");
  await seite.click("[data-knopf=neue-vorlage]");
  await seite.fill("#v-name", "Farbtest");
  await seite.locator("#v-text").click();
  await seite.keyboard.type("Grün");
  await seite.keyboard.press("Control+A");
  await seite.click("[data-knopf=schriftfarbe]");
  await seite.click('[data-farbe="#00B050"]');
  await seite.click("[data-knopf=vorlage-speichern]");
  await seite.waitForSelector("text=Vorlage gespeichert");
  const vorlagen = JSON.parse(fs.readFileSync(path.join(daten, "vorlagen.json"), "utf8"));
  const v = vorlagen.find((x) => x.name === "Farbtest");
  pruefe(!!v && /color: #00B050/i.test(v.html ?? "") && !/rgb/i.test(v.html ?? "") && v.text.trim() === "Grün", `Vorlage speichert Farbe als Hex und Klartext (${v?.html})`);
  await seite.click('[data-vorlage="Unterlagen Einkommensteuer anfordern"]');
  await seite.click('[data-vorlage="Farbtest"]');
  await seite.waitForFunction(() => document.querySelector("#v-text")?.textContent?.includes("Grün"), null, { timeout: 5000 }).catch(() => {});
  pruefe(await seite.locator('#v-text span[style*="color"]', { hasText: "Grün" }).count() === 1, `Vorlage öffnet mit Farbe (${await seite.locator("#v-text").innerHTML()})`);

  // 6. Eigene Signatur: anlegen (wird Standard), in der Serienmail mit Kanzlei-Signatur darunter, umschaltbar
  await seite.click("[data-ansicht=signaturen]");
  await seite.click("[data-knopf=neue-signatur]");
  await seite.fill("#s-name", "Test: Lohn");
  await seite.locator("#s-text").click();
  await seite.keyboard.type("Timo Bergmann – Lohnbuchhaltung");
  await seite.keyboard.press("Control+A");
  await seite.click("[data-knopf=schriftfarbe]");
  await seite.click('[data-palette=schriftfarbe] [data-farbe="#0070C0"]');
  await seite.waitForSelector("[data-signatur-vorschau] >> text=Ihr Team der Steuerkanzlei");
  await seite.click("[data-knopf=signatur-speichern]");
  await seite.waitForSelector("text=Signatur gespeichert");
  await seite.waitForTimeout(300);
  const sig = JSON.parse(fs.readFileSync(path.join(daten, "signaturen.json"), "utf8"));
  const ein = JSON.parse(fs.readFileSync(path.join(daten, "einstellungen.json"), "utf8"));
  pruefe(sig.length === 1 && sig[0].mitKanzlei && /color: #0070C0/i.test(sig[0].html) && ein.signaturStandard === sig[0].id, `Eigene Signatur gespeichert, Hex-Farbe, wird Standard (${sig[0]?.html})`);
  await seite.click("[data-ansicht=mandanten]");
  await seite.click('tr[data-nummer="10006"] button[role=checkbox]');
  await seite.click("[data-knopf=anschreiben]");
  await seite.waitForSelector("[data-vorschau-text]");
  const vorschau = () => seite.locator("[data-vorschau-text]").innerText();
  pruefe((await vorschau()).includes("Timo Bergmann – Lohnbuchhaltung") && (await vorschau()).includes("Ihr Team der Steuerkanzlei"), "Vorschau: eigene Signatur, Kanzlei darunter");
  await seite.click("[data-feld=signatur]");
  await seite.click('[role=option][data-signatur="keine"]');
  await seite.waitForFunction(() => !document.querySelector("[data-vorschau-text]")?.textContent?.includes("Steuerkanzlei"), null, { timeout: 5000 }).catch(() => {});
  pruefe(!(await vorschau()).includes("Steuerkanzlei") && !(await vorschau()).includes("Timo Bergmann"), "„Keine Signatur“ wirkt");
  await seite.click("[data-feld=signatur]");
  await seite.click('[role=option][data-signatur="Test: Lohn"]');
  const vorher6 = new Set(fs.readdirSync(path.join(daten, "ausgang")));
  await seite.click("[data-knopf=erstellen]");
  await seite.waitForSelector("text=als .eml-Datei gespeichert", { timeout: 15000 });
  const neu6 = fs.readdirSync(path.join(daten, "ausgang")).find((f) => !vorher6.has(f));
  const eml6 = fs.readFileSync(path.join(daten, "ausgang", neu6), "utf8");
  const teil6 = (typ) => Buffer.from((new RegExp(`Content-Type: ${typ}; charset=utf-8\\r\\nContent-Transfer-Encoding: base64\\r\\n\\r\\n([A-Za-z0-9+/=\\r\\n]+?)\\r\\n--`).exec(eml6)?.[1] ?? "").replace(/\r\n/g, ""), "base64").toString("utf8");
  const html6 = teil6("text/html"), text6 = teil6("text/plain");
  pruefe(/color: #0070C0/i.test(html6) && html6.includes("Timo Bergmann") && html6.indexOf("Timo Bergmann") < html6.indexOf("Ihr Team der Steuerkanzlei") && !/rgba?\(/i.test(html6),
    "Mail: eigene Signatur (blau, Hex), Kanzlei-Signatur darunter");
  pruefe(text6.includes("Timo Bergmann – Lohnbuchhaltung") && text6.includes("Ihr Team der Steuerkanzlei") && !/</.test(text6), "Klartext mit beiden Signaturen");

  // 7. Schrift nachträglich installieren, während die App läuft: erscheint in der Liste (Fenster wieder vorne / Ansicht neu)
  await seite.click("[data-ansicht=einstellungen]");
  const vorher7 = await seite.evaluate(() => window.kh.schriften());
  pruefe(!vorher7.includes("KH Testschrift"), "Testschrift vor der Installation nicht in der Liste");
  schriftInstallieren();
  await seite.click("[data-ansicht=vorlagen]");
  await seite.click("[data-ansicht=einstellungen]");
  await seite.click("[data-feld=schrift]");
  const da7 = await seite.waitForSelector('[role=option][data-schrift="KH Testschrift"]', { timeout: 15000 }).then(() => true).catch(() => false);
  pruefe(da7, "nachträglich (pro Benutzer) installierte Schrift erscheint ohne Neustart in der Liste");
  await seite.keyboard.press("Escape");
  // Nur zur Info: Kann Chromium die neue Schrift schon zeichnen? (sonst nach Neustart der App)
  const zeichnet = await seite.evaluate(() => { const c = document.createElement("canvas").getContext("2d"); c.font = "40px monospace"; const a = c.measureText("abc").width; c.font = "40px 'KH Testschrift', monospace"; return c.measureText("abc").width !== a; });
  console.log(`INFO Testschrift wird ${zeichnet ? "sofort" : "nicht sofort"} gezeichnet`);
  await app.close();
  ({ app, seite } = await starte());
  const nachNeustart = await seite.evaluate(() => { const c = document.createElement("canvas").getContext("2d"); c.font = "40px monospace"; const a = c.measureText("abc").width; c.font = "40px 'KH Testschrift', monospace"; return c.measureText("abc").width !== a; });
  console.log(`INFO Testschrift nach Neustart ${nachNeustart ? "gezeichnet" : "nicht gezeichnet"}`);
} finally {
  await app.close();
  schriftEntfernen();
}
fs.rmSync(daten, { recursive: true, force: true });
console.log(fehler ? `\n${fehler} Prüfung(en) fehlgeschlagen` : "\nEditor und Größen: alles gut");
process.exit(fehler ? 1 : 0);
