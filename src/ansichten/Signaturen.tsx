import { useEffect, useState } from "react";
import { BuildingIcon, CopyIcon, PlusIcon, Trash2Icon, UserRoundIcon } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Texteditor } from "@/components/Texteditor";
import { Kopf } from "@/App";
import { KANZLEI, KEINE, type Einstellungen, type Signatur, type Status } from "@/lib/kh";
import { alsHtml, bereinigen, grundstil, htmlZuText } from "@/lib/text";
import { cn } from "@/lib/utils";

interface Props {
  signaturen: Signatur[]; speichern: (s: Signatur[]) => Promise<boolean>; status: Status | null;
  speichereEinstellung: (teil: Partial<Einstellungen>) => Promise<boolean>;
}
const LEER: Signatur = { id: "", name: "", html: "", mitKanzlei: true };

/**
 * Allgemeine Signatur der Kanzlei (in den Einstellungen gespeichert) und eigene Signaturen.
 * Eine eigene kann die Kanzlei-Signatur darunter anhängen: oben Name und Durchwahl, unten die Kanzlei.
 */
export function Signaturen({ signaturen, speichern, status, speichereEinstellung }: Props) {
  const e = status?.einstellungen;
  const kanzlei = alsHtml(e?.signatur ?? "");
  const [id, setId] = useState<string | null>(KANZLEI);
  const [form, setForm] = useState<Signatur>(LEER);
  const istKanzlei = id === KANZLEI, neu = id === null;
  const aktuell = istKanzlei ? { ...LEER, id: KANZLEI, name: "Kanzlei (allgemein)", html: kanzlei } : signaturen.find((s) => s.id === id) ?? null;
  const geaendert = neu ? !!(form.name || htmlZuText(form.html).trim())
    : !!aktuell && (aktuell.name !== form.name || aktuell.html !== form.html || aktuell.mitKanzlei !== form.mitKanzlei);
  const schrift = e?.schrift ?? "Calibri", pt = Number(e?.groesse ?? 11);
  const standard = e?.signaturStandard ?? KANZLEI;

  // Auswahl gewechselt oder neu gespeichert → Formular neu füllen
  useEffect(() => { if (aktuell) setForm(aktuell); }, [id, signaturen, kanzlei]);

  const sichern = async () => {
    const html = bereinigen(form.html);
    if (istKanzlei) {
      if (await speichereEinstellung({ signatur: html })) { setForm((f) => ({ ...f, html })); toast.success("Kanzlei-Signatur gespeichert"); }
      return;
    }
    if (!form.name.trim()) { toast.error("Bitte einen Namen eingeben"); return; }
    const eintrag = { ...form, html, name: form.name.trim(), id: neu ? `s${Date.now()}` : form.id };
    const liste = neu ? [...signaturen, eintrag] : signaturen.map((s) => (s.id === eintrag.id ? eintrag : s));
    if (await speichern(liste)) {
      setId(eintrag.id);
      toast.success("Signatur gespeichert");
      // Die erste eigene Signatur wird gleich Standard – dafür legt man sie meist an.
      if (neu && !signaturen.length && standard === KANZLEI) await speichereEinstellung({ signaturStandard: eintrag.id });
    }
  };
  const loeschen = async () => {
    if (!aktuell || istKanzlei) return;
    if (await speichern(signaturen.filter((s) => s.id !== aktuell.id))) {
      if (standard === aktuell.id) await speichereEinstellung({ signaturStandard: KANZLEI });
      setId(KANZLEI);
      toast.success(`„${aktuell.name}“ gelöscht`);
    }
  };
  const neueSignatur = (vorgabe?: Signatur) => { setId(null); setForm(vorgabe ?? LEER); };
  const eintrag = (sid: string, name: string, unter: string, icon: React.ReactNode) => (
    <li key={sid}>
      <button type="button" onClick={() => setId(sid)} data-signatur-nav={name}
        className={cn("flex w-full items-start gap-2.5 rounded-md px-3 py-2 text-left text-sm hover:bg-surface-2", sid === id && "bg-background font-medium ring-1 ring-line")}>
        <span className="mt-0.5 text-muted-foreground [&_svg]:size-4">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2"><span className="truncate">{name}</span>
            {standard === sid && <span className="shrink-0 rounded-[4px] bg-brand-soft px-1.5 py-px text-xs font-medium text-brand">Standard</span>}</span>
          <span className="block truncate text-xs font-normal text-muted-foreground">{unter}</span>
        </span>
      </button>
    </li>
  );

  return (
    <div className="flex h-svh flex-col">
      <Kopf titel="Signaturen" unter="Für {{Signatur}} in Vorlagen und Serienmail">
        <Label htmlFor="sig-standard" className="text-xs font-normal text-muted-foreground">Standard in der Serienmail</Label>
        <Select value={standard === KEINE || standard === KANZLEI || signaturen.some((s) => s.id === standard) ? standard : KANZLEI}
          onValueChange={async (v) => { if (await speichereEinstellung({ signaturStandard: v })) toast.success("Standard-Signatur geändert"); }}>
          <SelectTrigger id="sig-standard" size="sm" className="w-52" data-feld="signatur-standard"><SelectValue /></SelectTrigger>
          <SelectContent align="end">
            <SelectItem value={KANZLEI}>Kanzlei (allgemein)</SelectItem>
            {signaturen.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            <SelectItem value={KEINE}>Keine Signatur</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => neueSignatur()} data-knopf="neue-signatur"><PlusIcon />Neue Signatur</Button>
      </Kopf>
      <div className="grid min-h-0 flex-1 grid-cols-[18rem_minmax(0,1fr)]">
        <nav className="min-h-0 overflow-auto border-r bg-surface p-3" aria-label="Signaturen">
          <h2 className="px-3 pb-1 text-xs font-semibold text-muted-foreground">Kanzlei</h2>
          <ul className="space-y-0.5">{eintrag(KANZLEI, "Kanzlei (allgemein)", ersteZeile(kanzlei) || "noch leer", <BuildingIcon />)}</ul>
          <h2 className="px-3 pt-5 pb-1 text-xs font-semibold text-muted-foreground">Eigene Signaturen</h2>
          <ul className="space-y-0.5">
            {signaturen.map((s) => eintrag(s.id, s.name, (s.mitKanzlei ? "+ Kanzlei · " : "") + (ersteZeile(s.html) || "leer"), <UserRoundIcon />))}
            {neu && <li><div className="rounded-md bg-background px-3 py-2 text-sm font-medium ring-1 ring-line">{form.name || "Neue Signatur"}</div></li>}
            {!signaturen.length && !neu && <p className="px-3 py-1 text-xs text-muted-foreground">z. B. mit Name, Funktion und Durchwahl. Die Kanzlei-Signatur kann darunter stehen.</p>}
          </ul>
        </nav>
        <section className="min-h-0 overflow-auto px-8 py-6">
          <div className="grid max-w-3xl gap-5">
            {istKanzlei ? (
              <div>
                <h2 className="text-lg font-semibold">Allgemeine Signatur der Kanzlei</h2>
                <p className="mt-1 text-sm text-muted-foreground">Gilt, wenn keine eigene Signatur gewählt ist, und steht unter eigenen Signaturen mit „Kanzlei-Signatur anhängen“.</p>
              </div>
            ) : (
              <div className="grid gap-1.5"><Label htmlFor="s-name">Name der Signatur</Label>
                <Input id="s-name" value={form.name} onChange={(x) => setForm({ ...form, name: x.target.value })} placeholder="z. B. Timo – Lohnbuchhaltung" /></div>
            )}
            <div className="grid gap-1.5"><Label htmlFor="s-text">Signatur</Label>
              <Texteditor id="s-text" wert={form.html} aendern={(html) => setForm((f) => ({ ...f, html }))} schrift={schrift} groesse={pt} className="[&_[role=textbox]]:min-h-40" aria-label="Signatur" />
            </div>
            {!istKanzlei && (
              <>
                <div className="flex items-start justify-between gap-6">
                  <div><Label htmlFor="s-kanzlei">Kanzlei-Signatur darunter anhängen</Label>
                    <p className="mt-0.5 text-xs text-muted-foreground">Oben Ihre Angaben, darunter Anschrift und Angaben der Kanzlei.</p></div>
                  <Switch id="s-kanzlei" checked={form.mitKanzlei} onCheckedChange={(v) => setForm({ ...form, mitKanzlei: v })} />
                </div>
                {form.mitKanzlei && (
                  <div className="grid gap-1.5">
                    <span className="text-xs font-semibold text-muted-foreground">So steht es in der Mail</span>
                    <div className="papier mailtext rounded-lg border px-4 py-3" style={grundstil(schrift, pt)} data-signatur-vorschau
                      dangerouslySetInnerHTML={{ __html: `${bereinigen(form.html)}<div><br></div>${kanzlei}` }} />
                  </div>
                )}
              </>
            )}
            <div className="flex items-center gap-2">
              <Button onClick={sichern} disabled={!geaendert} data-knopf="signatur-speichern">Speichern</Button>
              {!neu && !istKanzlei && <Button variant="outline" onClick={() => neueSignatur({ ...form, id: "", name: `${form.name} (Kopie)` })}><CopyIcon />Duplizieren</Button>}
              {geaendert && <span className="text-xs text-muted-foreground">Nicht gespeichert</span>}
              {!neu && !istKanzlei && (
                <AlertDialog>
                  <AlertDialogTrigger asChild><Button variant="ghost" className="ms-auto text-err hover:text-err" data-knopf="signatur-loeschen"><Trash2Icon />Löschen</Button></AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>„{aktuell?.name}“ löschen?</AlertDialogTitle>
                      <AlertDialogDescription>Die Signatur ist danach weg. Bereits erstellte Mails bleiben unberührt.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Abbrechen</AlertDialogCancel><AlertDialogAction onClick={loeschen}>Löschen</AlertDialogAction></AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

const ersteZeile = (html: string) => htmlZuText(html).split("\n").find((z) => z.trim())?.trim() ?? "";
