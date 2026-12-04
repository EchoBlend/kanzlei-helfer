import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { BaselineIcon, BoldIcon, ChevronDownIcon, HighlighterIcon, ItalicIcon, ListIcon, ListOrderedIcon, RemoveFormattingIcon, UnderlineIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { bereinigen, FARBEN, GROESSEN, grundstil, hex, lokaleSchriften, MARKER, OHNE_FARBE, OHNE_MARKER, schriftName, stapel } from "@/lib/text";
import { cn } from "@/lib/utils";

export interface TexteditorGriff {
  /** Fügt Text an der Schreibmarke ein (z. B. einen Platzhalter), mit der Formatierung an dieser Stelle. */
  einfuegen(text: string): void;
}
interface Props {
  id?: string; wert: string; aendern: (html: string) => void;
  /** Grundschrift der Mails (Einstellungen): gilt für allen Text ohne eigene Schrift. */
  schrift: string; groesse: number;
  className?: string; onFocus?: () => void; "aria-label"?: string;
}
interface Stand { schrift: string; groesse: string; fett: boolean; kursiv: boolean; unter: boolean; liste: boolean; nummern: boolean }

/** <font>, wie execCommand sie erzeugt, in <span style> umwandeln; Schreibmarke bleibt, wo sie war. */
function aufraeumen(feld: HTMLElement, pt: number | null) {
  const fonts = feld.querySelectorAll("font");
  const marker = [...feld.querySelectorAll<HTMLElement>("[style*='background']")].filter((e) => hex(e.style.backgroundColor) === OHNE_MARKER);
  if (!fonts.length && !marker.length) return;
  const sel = getSelection();
  const r = sel?.rangeCount ? sel.getRangeAt(0) : null;
  const merk = r && { sc: r.startContainer, so: r.startOffset, ec: r.endContainer, eo: r.endOffset };
  let letzter: HTMLElement | null = null;
  const ohne = (el: Element, eigenschaft: string) => el.querySelectorAll<HTMLElement>("[style]").forEach((k) => k.style.removeProperty(eigenschaft));

  for (const f of fonts) {
    const span = document.createElement("span");
    const face = f.getAttribute("face"), size = f.getAttribute("size"), color = f.getAttribute("color");
    if (face) { span.style.fontFamily = stapel(schriftName(face)); ohne(f, "font-family"); }
    if (size) { span.style.fontSize = size === "7" && pt ? `${pt}pt` : ({ 1: "8pt", 2: "10pt", 3: "12pt", 4: "14pt", 5: "18pt", 6: "24pt", 7: "36pt" } as Record<string, string>)[size] ?? ""; ohne(f, "font-size"); }
    if (color) { ohne(f, "color"); if (hex(color) !== OHNE_FARBE) span.style.color = hex(color); }
    span.append(...f.childNodes);
    f.replaceWith(span);
    letzter = span;
  }
  for (const m of marker) { m.style.removeProperty("background-color"); ohne(m, "background-color"); }
  // leere Hüllen auflösen
  feld.querySelectorAll("span").forEach((s) => { if (!s.getAttribute("style")) { s.removeAttribute("style"); if (!s.attributes.length) s.replaceWith(...s.childNodes); } });

  if (!sel || !merk) return;
  const n = document.createRange();
  if (feld.contains(merk.sc) && feld.contains(merk.ec)) { n.setStart(merk.sc, merk.so); n.setEnd(merk.ec, merk.eo); }
  else if (letzter && feld.contains(letzter)) { n.selectNodeContents(letzter); n.collapse(false); }
  else return;
  sel.removeAllRanges(); sel.addRange(n);
}

/**
 * Editor für Mailtext und Signaturen: Schriftart, Größe, fett/kursiv/unterstrichen, Schrift- und
 * Markierfarbe, Listen. Speichert HTML. Eingefügtes aus Word oder dem Web wird bereinigt.
 * Die Fläche ist immer weiß wie die spätere Mail – so stimmen Farben auch im dunklen Design.
 */
export const Texteditor = forwardRef<TexteditorGriff, Props>(function Texteditor({ id, wert, aendern, schrift, groesse, className, onFocus, ...rest }, ref) {
  const feld = useRef<HTMLDivElement>(null);
  const bereich = useRef<Range | null>(null);
  const pt = useRef<number | null>(null);
  const farbwahl = useRef<HTMLInputElement>(null);
  const [stand, setStand] = useState<Stand>({ schrift: schrift, groesse: String(groesse), fett: false, kursiv: false, unter: false, liste: false, nummern: false });
  const [farbe, setFarbe] = useState(FARBEN[8].wert);
  const [marker, setMarker] = useState(MARKER[0].wert);
  const [offen, setOffen] = useState<"farbe" | "marker" | null>(null);

  // Wert von außen (andere Vorlage gewählt) übernehmen; beim Tippen ist er gleich, die Schreibmarke bleibt.
  useLayoutEffect(() => { const el = feld.current; if (el && el.innerHTML !== wert) el.innerHTML = wert; }, [wert]);

  const lies = useCallback(() => {
    const s = getSelection(), el = feld.current;
    if (!s?.rangeCount || !el || !el.contains(s.anchorNode)) return;
    bereich.current = s.getRangeAt(0).cloneRange();
    const n = s.anchorNode!, e = n.nodeType === Node.ELEMENT_NODE ? (n as Element) : n.parentElement;
    if (!e) return;
    const cs = getComputedStyle(e);
    setStand({
      schrift: schriftName(cs.fontFamily), groesse: String(Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2),
      fett: document.queryCommandState("bold"), kursiv: document.queryCommandState("italic"), unter: document.queryCommandState("underline"),
      liste: document.queryCommandState("insertUnorderedList"), nummern: document.queryCommandState("insertOrderedList"),
    });
  }, []);
  useEffect(() => {
    document.addEventListener("selectionchange", lies);
    return () => document.removeEventListener("selectionchange", lies);
  }, [lies]);

  const melde = () => { if (feld.current) aendern(feld.current.innerHTML); };
  /** Fokus und Markierung zurück in den Editor (nach Klick in ein Menü). */
  const zurueck = () => {
    const el = feld.current!, r = bereich.current;
    el.focus({ preventScroll: true });
    if (r && el.contains(r.startContainer)) { const s = getSelection()!; s.removeAllRanges(); s.addRange(r); }
  };
  const befehl = (cmd: string, wert?: string) => {
    zurueck();
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand(cmd, false, wert);
    aufraeumen(feld.current!, pt.current);
    melde(); lies();
  };
  const setzeGroesse = (g: string) => { pt.current = Number(g); befehl("fontSize", "7"); };
  const setzeFarbe = (f: string) => { if (f !== OHNE_FARBE) setFarbe(f); setOffen(null); befehl("foreColor", f); };
  const setzeMarker = (f: string) => {
    if (f !== OHNE_MARKER) setMarker(f);
    setOffen(null);
    zurueck();
    document.execCommand("styleWithCSS", false, "true");
    document.execCommand("hiliteColor", false, f);
    document.execCommand("styleWithCSS", false, "false");
    aufraeumen(feld.current!, pt.current);
    melde(); lies();
  };

  useImperativeHandle(ref, () => ({
    einfuegen(text: string) { zurueck(); document.execCommand("insertText", false, text); melde(); lies(); },
  }));
  useEffect(() => {
    const i = farbwahl.current; if (!i) return;
    const h = () => setzeFarbe(i.value.toUpperCase());
    i.addEventListener("change", h);
    return () => i.removeEventListener("change", h);
  });

  const einfuegenAusZwischenablage = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const html = e.clipboardData.getData("text/html"), text = e.clipboardData.getData("text/plain");
    if (html) document.execCommand("insertHTML", false, bereinigen(html));
    else document.execCommand("insertText", false, text);
    aufraeumen(feld.current!, pt.current);
    melde();
  };

  // Menüs geben den Fokus sonst an ihren Knopf zurück – hier soll er in den Text.
  // Ist schon das nächste Menü offen (Schriftfarbe → gleich Markierung), bleibt der Fokus dort.
  const offenJetzt = useRef(offen);
  offenJetzt.current = offen;
  const fokusZurueck = (e: Event) => { e.preventDefault(); if (!offenJetzt.current) zurueck(); };
  const knopf = "inline-flex size-8 items-center justify-center rounded-md text-foreground hover:bg-surface-2 data-[an=true]:bg-brand-soft data-[an=true]:text-brand [&_svg]:size-4";
  // Als Funktionen, nicht als Bauteile: sonst baut React sie bei jedem Tastendruck neu auf (offene Menüs gingen zu).
  const knopfE = (titel: string, an: boolean | undefined, tun: () => void, daten: string, children: React.ReactNode) => (
    <Tooltip key={daten}>
      <TooltipTrigger asChild>
        <button type="button" className={knopf} data-an={!!an} aria-pressed={an} aria-label={titel} data-format={daten}
          onMouseDown={(e) => e.preventDefault()} onClick={tun}>{children}</button>
      </TooltipTrigger>
      <TooltipContent>{titel}</TooltipContent>
    </Tooltip>
  );
  const schriften = [...new Set([...(stand.schrift ? [stand.schrift] : []), ...lokaleSchriften()])];
  const groessen = [...new Set([...GROESSEN.map(String), stand.groesse].filter(Boolean))].sort((a, b) => Number(a) - Number(b));

  const palette = (art: "farbe" | "marker") => {
    const liste = art === "farbe" ? FARBEN : MARKER, setze = art === "farbe" ? setzeFarbe : setzeMarker;
    return (
      <PopoverContent align="start" className="w-auto p-2" onCloseAutoFocus={fokusZurueck} data-palette={art}>
        <button type="button" className="mb-1.5 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
          onClick={() => setze(art === "farbe" ? OHNE_FARBE : OHNE_MARKER)} data-farbe="ohne">
          <span className={cn("size-4 rounded-[3px] border", art === "farbe" ? "bg-black" : "bg-white bg-[linear-gradient(135deg,transparent_45%,var(--err)_45%,var(--err)_55%,transparent_55%)]")} />
          {art === "farbe" ? "Automatisch" : "Keine Markierung"}
        </button>
        <div className="grid grid-cols-5 gap-1">
          {liste.map((f) => (
            <button key={f.wert} type="button" title={f.name} aria-label={f.name} data-farbe={f.wert} onClick={() => setze(f.wert)}
              className="size-7 rounded-[4px] border border-black/15 outline-offset-1 hover:outline-2 hover:outline-brand" style={{ background: f.wert }} />
          ))}
        </div>
        {art === "farbe" && (
          <button type="button" className="mt-1.5 w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
            onClick={() => { setOffen(null); requestAnimationFrame(() => farbwahl.current?.click()); }}>Weitere Farben …</button>
        )}
      </PopoverContent>
    );
  };

  return (
    <div className={cn("overflow-hidden rounded-md border border-input focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50", className)} data-texteditor={id}>
      <div className="flex flex-wrap items-center gap-0.5 border-b bg-surface px-1.5 py-1" role="toolbar" aria-label="Textformat">
        <Select value={stand.schrift || undefined} onValueChange={(v) => befehl("fontName", v)}>
          <SelectTrigger size="sm" className="h-8 w-40 border-transparent bg-transparent px-2 shadow-none hover:bg-surface-2" aria-label="Schriftart" data-format="schrift"><SelectValue placeholder="Schriftart" /></SelectTrigger>
          <SelectContent onCloseAutoFocus={fokusZurueck}>
            {schriften.map((s) => <SelectItem key={s} value={s} data-schrift={s}><span style={{ fontFamily: stapel(s) }}>{s}</span></SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={stand.groesse || undefined} onValueChange={setzeGroesse}>
          <SelectTrigger size="sm" className="zahl h-8 w-[4.5rem] border-transparent bg-transparent px-2 shadow-none hover:bg-surface-2" aria-label="Schriftgröße in Punkt" data-format="groesse"><SelectValue placeholder="Größe" /></SelectTrigger>
          <SelectContent onCloseAutoFocus={fokusZurueck}>
            {groessen.map((g) => <SelectItem key={g} value={g} data-groesse={g} className="zahl">{g.replace(".", ",")}</SelectItem>)}
          </SelectContent>
        </Select>
        <span className="mx-1 h-5 w-px bg-line" />
        {knopfE("Fett (Strg+B)", stand.fett, () => befehl("bold"), "fett", <BoldIcon />)}
        {knopfE("Kursiv (Strg+I)", stand.kursiv, () => befehl("italic"), "kursiv", <ItalicIcon />)}
        {knopfE("Unterstrichen (Strg+U)", stand.unter, () => befehl("underline"), "unter", <UnderlineIcon />)}
        <span className="mx-1 h-5 w-px bg-line" />

        {/* Schriftfarbe: Klick färbt mit der zuletzt gewählten Farbe, der Pfeil öffnet die Auswahl */}
        <div className="flex items-center">
          {knopfE("Schriftfarbe", undefined, () => setzeFarbe(farbe), "farbe",
            <span className="relative flex flex-col items-center"><BaselineIcon className="-mb-0.5" /><span className="h-[3px] w-4 rounded-full" style={{ background: farbe }} /></span>)}
          <Popover open={offen === "farbe"} onOpenChange={(o) => setOffen(o ? "farbe" : null)}>
            <PopoverTrigger asChild>
              <button type="button" className="inline-flex h-8 w-4 items-center justify-center rounded-md hover:bg-surface-2" aria-label="Schriftfarbe wählen" data-format="farbwahl"
                onMouseDown={(e) => e.preventDefault()}><ChevronDownIcon className="size-3 text-muted-foreground" /></button>
            </PopoverTrigger>
            {palette("farbe")}
          </Popover>
          <input ref={farbwahl} type="color" className="sr-only" tabIndex={-1} aria-hidden defaultValue={farbe} />
        </div>
        <div className="flex items-center">
          {knopfE("Markieren (Hintergrundfarbe)", undefined, () => setzeMarker(marker), "marker",
            <span className="relative flex flex-col items-center"><HighlighterIcon className="-mb-0.5" /><span className="h-[3px] w-4 rounded-full border border-black/10" style={{ background: marker }} /></span>)}
          <Popover open={offen === "marker"} onOpenChange={(o) => setOffen(o ? "marker" : null)}>
            <PopoverTrigger asChild>
              <button type="button" className="inline-flex h-8 w-4 items-center justify-center rounded-md hover:bg-surface-2" aria-label="Markierfarbe wählen" data-format="markerwahl"
                onMouseDown={(e) => e.preventDefault()}><ChevronDownIcon className="size-3 text-muted-foreground" /></button>
            </PopoverTrigger>
            {palette("marker")}
          </Popover>
        </div>
        <span className="mx-1 h-5 w-px bg-line" />
        {knopfE("Aufzählung", stand.liste, () => befehl("insertUnorderedList"), "liste", <ListIcon />)}
        {knopfE("Nummerierung", stand.nummern, () => befehl("insertOrderedList"), "nummern", <ListOrderedIcon />)}
        {knopfE("Formatierung entfernen", undefined, () => befehl("removeFormat"), "ohne", <RemoveFormattingIcon />)}
      </div>
      <div ref={feld} id={id} role="textbox" aria-multiline contentEditable suppressContentEditableWarning spellCheck lang="de" {...rest}
        className="papier mailtext min-h-72 px-4 py-3 outline-none" style={grundstil(schrift, groesse)}
        onInput={() => { aufraeumen(feld.current!, pt.current); melde(); }} onPaste={einfuegenAusZwischenablage}
        onDrop={(e) => { if (e.dataTransfer.files.length) e.preventDefault(); }} onFocus={onFocus} onKeyUp={lies} onMouseUp={lies} />
    </div>
  );
});
