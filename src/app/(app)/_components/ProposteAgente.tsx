"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ExternalLink, Mail, Plus, ThumbsUp, X } from "lucide-react";
import type { Proposta } from "@/lib/agente";
import { formatDateIT, formatMoney } from "@/lib/format";
import { aggiungiProposta, mettiMiPiace, salvaBozza, scartaProposta } from "./agente-actions";

const DOSSIER = "https://drive.google.com/file/d/1D0mrPOkiZQX9sb6qV8K2K4KFJtljrrQy/view";

function scadenzaVicina(d: string | null): boolean {
  if (!d) return false;
  const giorni = (new Date(d).getTime() - Date.now()) / 86400000;
  return giorni >= 0 && giorni <= 42;
}

function righe(t: string | null): string[] {
  return (t ?? "").split(/\s*\n\s*/).map((x) => x.trim()).filter(Boolean);
}

export function ProposteAgente({ proposte, meId }: { proposte: Proposta[]; meId: string }) {
  const [dettaglio, setDettaglio] = useState<Proposta | null>(null);
  const [email, setEmail] = useState<Proposta | null>(null);
  if (proposte.length === 0) return null;
  return (
    <section className="space-y-3">
      <div className="flex items-baseline gap-2">
        <h3 className="text-xl font-semibold text-neutral-900">Trovati dall&apos;agente</h3>
        <span className="text-base text-neutral-600">({proposte.length})</span>
        <span className="text-sm text-neutral-600 ml-auto hidden sm:inline">scorri di lato →</span>
      </div>
      <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-3 -mx-1 px-1">
        {proposte.map((p) => (
          <Scheda key={p.id} p={p} meId={meId} onDettaglio={() => setDettaglio(p)} onEmail={() => setEmail(p)} />
        ))}
      </div>
      <Dettaglio p={dettaglio} onClose={() => setDettaglio(null)} />
      <Email p={email} onClose={() => setEmail(null)} />
    </section>
  );
}

function Scheda({ p, meId, onDettaglio, onEmail }: { p: Proposta; meId: string; onDettaglio: () => void; onEmail: () => void }) {
  const [pending, start] = useTransition();
  const [errore, setErrore] = useState<string | null>(null);
  const miPiace = p.mipiace.some((m) => m.id === meId);
  const esegui = (f: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setErrore(null);
      const r = await f();
      if (!r.ok) setErrore(r.error ?? "Errore");
    });
  const vicina = scadenzaVicina(p.scadenza);
  const sotto = [p.tipo_ente, [p.citta, p.paese].filter(Boolean).join(", ")].filter(Boolean).join(" · ");

  return (
    <article className="snap-start shrink-0 w-[19rem] sm:w-[21rem] rounded-3xl bg-white border border-amber-200 p-5 flex flex-col gap-3 shadow-sm">
      <div className="flex items-center gap-2 flex-wrap">
        {p.categoria && (
          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-neutral-900 text-white">{p.categoria}</span>
        )}
        {vicina && <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Scade presto</span>}
        {p.punteggio != null && (
          <span className="ml-auto text-sm text-amber-700" title={`Affinità ${p.punteggio} su 5`}>
            {"★".repeat(p.punteggio)}<span className="text-neutral-300">{"★".repeat(5 - p.punteggio)}</span>
          </span>
        )}
      </div>

      <button type="button" onClick={onDettaglio} className="text-left">
        <h4 className="text-base font-semibold text-neutral-900 leading-snug hover:underline">{p.nome}</h4>
        {sotto && <p className="text-xs text-neutral-700 mt-0.5">{sotto}</p>}
      </button>

      {p.descrizione && <p className="text-sm text-neutral-800">{p.descrizione}</p>}

      <dl className="grid grid-cols-2 gap-2 text-sm">
        {p.tipo === "sponsor" ? (
          <>
            <Dato label="Fino a" valore={p.importo_max != null ? formatMoney(Number(p.importo_max)) : p.importo_nota} />
            <Dato label="Scadenza" valore={p.scadenza ? formatDateIT(p.scadenza) : p.scadenza_nota} rosso={vicina} />
          </>
        ) : (
          <>
            <Dato label="Capienza" valore={p.capienza != null ? `circa ${p.capienza}` : null} />
            <Dato label="Tipo" valore={p.tipo_ente} />
          </>
        )}
      </dl>

      {p.perche && <p className="text-xs text-neutral-700"><b>Perché:</b> {p.perche}</p>}

      <div className="mt-auto flex items-center gap-2 flex-wrap pt-1">
        <button
          type="button"
          disabled={pending}
          onClick={() => esegui(() => mettiMiPiace(p.id))}
          title={p.mipiace.length ? `Piace a: ${p.mipiace.map((m) => m.nome).join(", ")}` : "Mi piace"}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-medium ${
            miPiace ? "bg-amber-100 border-amber-300 text-amber-900" : "bg-white border-neutral-300 text-neutral-800 hover:bg-neutral-100"
          }`}
        >
          <ThumbsUp className="w-4 h-4" /> {p.mipiace.length || ""}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => esegui(() => aggiungiProposta(p.id))}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-900 text-white text-sm font-medium hover:bg-neutral-800"
        >
          <Plus className="w-4 h-4" /> Aggiungi
        </button>
        {p.email_testo && (
          <button
            type="button"
            onClick={onEmail}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-neutral-300 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
          >
            <Mail className="w-4 h-4" /> Email
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            const motivo = window.prompt("Perché la scarti? (facoltativo: aiuta l'agente a non riproporre cose simili)");
            if (motivo === null) return;
            esegui(() => scartaProposta(p.id, motivo));
          }}
          className="ml-auto text-sm text-neutral-600 hover:text-red-700 hover:underline"
        >
          Scarta
        </button>
      </div>
      {p.mipiace.length > 0 && (
        <p className="text-xs text-neutral-700 -mt-1">Piace a {p.mipiace.map((m) => m.nome).join(", ")}</p>
      )}
      {errore && <p className="text-xs text-red-700">{errore}</p>}
    </article>
  );
}

function Dato({ label, valore, rosso }: { label: string; valore: string | null; rosso?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-neutral-600">{label}</dt>
      <dd className={`font-medium ${rosso ? "text-red-700" : "text-neutral-900"}`}>{valore || "—"}</dd>
    </div>
  );
}

function useDialog(aperto: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (aperto && !d.open) d.showModal();
    if (!aperto && d.open) d.close();
  }, [aperto]);
  return ref;
}

const DIALOG =
  "fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 md:left-[calc(50%+7.5rem)] m-0 rounded-3xl p-0 backdrop:bg-black/40 w-[calc(100vw-2rem)] max-w-xl max-h-[90vh]";

function Testa({ titolo, onClose }: { titolo: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-base font-semibold text-neutral-900">{titolo}</h2>
      <button type="button" onClick={onClose} aria-label="Chiudi" className="w-8 h-8 inline-flex items-center justify-center rounded-full text-neutral-600 hover:bg-neutral-100">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

function Dettaglio({ p, onClose }: { p: Proposta | null; onClose: () => void }) {
  const ref = useDialog(!!p);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} className={DIALOG}>
      {p && (
        <div className="bg-white rounded-3xl p-6 max-h-[90vh] overflow-y-auto space-y-4">
          <Testa titolo={p.nome} onClose={onClose} />
          {p.link && (
            <a href={p.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-900 text-white text-sm font-medium">
              {p.categoria === "Bando" ? "Apri il bando" : "Apri il sito"} <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          {p.descrizione && <p className="text-sm text-neutral-900">{p.descrizione}</p>}
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Dato label="Tipo" valore={p.tipo_ente} />
            <Dato label="Dove" valore={[p.citta, p.paese].filter(Boolean).join(", ") || null} />
            {p.tipo === "sponsor" ? (
              <>
                <Dato label="Fino a" valore={p.importo_max != null ? formatMoney(Number(p.importo_max)) + (p.importo_nota ? ` · ${p.importo_nota}` : "") : p.importo_nota} />
                <Dato label="Scadenza" valore={p.scadenza ? formatDateIT(p.scadenza) + (p.scadenza_nota ? ` · ${p.scadenza_nota}` : "") : p.scadenza_nota} rosso={scadenzaVicina(p.scadenza)} />
                <Dato label="Come si fa" valore={p.categoria} />
                <Dato label="Per l'evento" valore={p.per_evento} />
              </>
            ) : (
              <Dato label="Capienza" valore={p.capienza != null ? `circa ${p.capienza} persone` : null} />
            )}
            <Dato label="Contatto" valore={p.contatto} />
            <Dato label="Email" valore={p.email} />
          </dl>
          <Blocco titolo="Perché fa per noi" testo={p.perche} />
          <Blocco titolo="La sua storia" testo={p.storia} />
          <Blocco titolo="Requisiti" testo={p.requisiti} />
          <Blocco titolo="Criteri pratici" testo={p.criteri} />
          <Blocco titolo="Prossimo passo" testo={p.prossimo_passo} />
          <Link titolo="Foto" testo={p.foto} />
          <Link titolo="Fonti" testo={p.fonti} />
          {p.mappa && <Link titolo="Mappa" testo={p.mappa} />}
        </div>
      )}
    </dialog>
  );
}

function Blocco({ titolo, testo }: { titolo: string; testo: string | null }) {
  if (!testo) return null;
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-neutral-600">{titolo}</p>
      <p className="text-sm text-neutral-800 whitespace-pre-line">{testo}</p>
    </div>
  );
}

function Link({ titolo, testo }: { titolo: string; testo: string | null }) {
  const l = righe(testo).filter((x) => /^https:\/\//.test(x));
  if (!l.length) return null;
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-neutral-600">{titolo}</p>
      <ul className="text-sm space-y-0.5">
        {l.map((u) => (
          <li key={u} className="truncate">
            <a href={u} target="_blank" rel="noopener noreferrer" className="text-amber-700 hover:underline">{u}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}

const INPUT = "w-full px-3 py-2 border border-neutral-300 rounded-lg text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500";

function Email({ p, onClose }: { p: Proposta | null; onClose: () => void }) {
  const ref = useDialog(!!p);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} className={DIALOG}>
      {p && <EmailForm key={p.id} p={p} onClose={onClose} />}
    </dialog>
  );
}

function EmailForm({ p, onClose }: { p: Proposta; onClose: () => void }) {
  const [a, setA] = useState(p.email_a ?? "");
  const [oggetto, setOggetto] = useState(p.email_oggetto ?? "");
  const [testo, setTesto] = useState(p.email_testo ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const corpo = testo.replace(/\r?\n/g, "\r\n");
  const haDossier = testo.includes(DOSSIER);
  const salva = () => salvaBozza(p.id, a, oggetto, testo);
  return (
      <div className="bg-white rounded-3xl p-6 max-h-[90vh] overflow-y-auto space-y-3">
        <Testa titolo={`Email a ${p.nome}`} onClose={onClose} />
        <p className="text-sm text-neutral-700">
          Bozza preparata dall&apos;agente: correggila se serve. Si apre nella tua posta: lì scegli l&apos;indirizzo di Matazz come mittente e premi invia.
        </p>
        {!haDossier && <p className="text-sm text-red-700">⚠️ Nel testo manca il link al dossier.</p>}
        <label className="block text-sm font-medium text-neutral-800">A
          <input className={INPUT} value={a} onChange={(e) => setA(e.target.value)} type="email" />
        </label>
        <label className="block text-sm font-medium text-neutral-800">Oggetto
          <input className={INPUT} value={oggetto} onChange={(e) => setOggetto(e.target.value)} />
        </label>
        <label className="block text-sm font-medium text-neutral-800">Testo
          <textarea className={INPUT} rows={12} value={testo} onChange={(e) => setTesto(e.target.value)} />
        </label>
        <div className="flex flex-wrap gap-2 pt-1">
          <a
            href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(a)}&su=${encodeURIComponent(oggetto)}&body=${encodeURIComponent(corpo)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => start(async () => { await salva(); })}
            className="px-3 py-2 rounded-full border border-neutral-300 text-sm font-medium hover:bg-neutral-100"
          >
            Apri in Gmail
          </a>
          <a
            href={`mailto:${encodeURIComponent(a)}?subject=${encodeURIComponent(oggetto)}&body=${encodeURIComponent(corpo)}`}
            onClick={() => start(async () => { await salva(); })}
            className="px-3 py-2 rounded-full border border-neutral-300 text-sm font-medium hover:bg-neutral-100"
          >
            Apri in Mail
          </a>
          <button
            type="button"
            onClick={async () => {
              try { await navigator.clipboard.writeText(`${oggetto}\n\n${testo}`); setMsg("Testo copiato ✓"); } catch { setMsg("Non riesco a copiare: seleziona il testo a mano."); }
            }}
            className="px-3 py-2 rounded-full border border-neutral-300 text-sm font-medium hover:bg-neutral-100"
          >
            Copia il testo
          </button>
        </div>
        <div className="border-t border-neutral-200 pt-3 flex items-center gap-3 flex-wrap">
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const s = await salva();
                if (!s.ok) return setMsg(s.error);
                const r = await aggiungiProposta(p.id, true);
                if (!r.ok) return setMsg(r.error);
                onClose();
              })
            }
            className="px-4 py-2 rounded-full bg-neutral-900 text-white text-sm font-medium hover:bg-neutral-800 disabled:opacity-50"
          >
            ✓ L&apos;ho inviata
          </button>
          <span className="text-xs text-neutral-700">Entra in rubrica tra i &quot;Contattati&quot;, con data e nome.</span>
        </div>
        {msg && <p className="text-sm text-neutral-800">{msg}</p>}
      </div>
  );
}
