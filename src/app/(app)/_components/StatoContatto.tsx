"use client";

import { useState, useTransition } from "react";
import { Check, Undo2 } from "lucide-react";
import { ESITI, type ContattoInfo, type FaseContatto } from "@/lib/contatto";
import { formatDateIT } from "@/lib/format";
import { cambiaFaseContatto } from "./contatto-actions";

type Tabella = "sponsor" | "locations";

function useCambia(tabella: Tabella, id: string) {
  const [pending, start] = useTransition();
  const [errore, setErrore] = useState<string | null>(null);
  const cambia = (fase: FaseContatto) =>
    start(async () => {
      setErrore(null);
      const r = await cambiaFaseContatto(tabella, id, fase);
      if (!r.ok) setErrore(r.error);
    });
  return { pending, errore, cambia };
}

/** Tasto nella lista "da contattare": un clic e passa tra i contattati. */
export function TastoContattato({ tabella, id }: { tabella: Tabella; id: string }) {
  const { pending, errore, cambia } = useCambia(tabella, id);
  return (
    <span onClick={(e) => e.stopPropagation()} className="inline-flex flex-col items-start">
      <button
        type="button"
        disabled={pending}
        onClick={() => cambia("in_sospeso")}
        className="inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 rounded-full border border-neutral-300 bg-white text-neutral-800 text-xs font-medium hover:bg-neutral-900 hover:text-white hover:border-neutral-900 disabled:opacity-50"
      >
        <Check className="w-3.5 h-3.5" />
        {pending ? "Salvo…" : "Contattato"}
      </button>
      {errore && <span className="text-xs text-red-700 mt-1">{errore}</span>}
    </span>
  );
}

/** Nella lista dei contattati: esito (In sospeso / Accettato / Rifiutato) + torna indietro. */
export function EsitoContatto({
  tabella,
  id,
  info,
}: {
  tabella: Tabella;
  id: string;
  info: ContattoInfo;
}) {
  const { pending, errore, cambia } = useCambia(tabella, id);
  return (
    <span onClick={(e) => e.stopPropagation()} className="inline-flex flex-col items-start gap-1">
      <span className="inline-flex items-center gap-1 flex-wrap">
        {ESITI.map((e) => {
          const attivo = info.fase_contatto === e.fase;
          return (
            <button
              key={e.fase}
              type="button"
              disabled={pending || attivo}
              onClick={() => cambia(e.fase)}
              className={`px-2.5 py-1 rounded-full border text-xs font-medium whitespace-nowrap ${
                attivo
                  ? e.attivo
                  : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100"
              } disabled:cursor-default`}
            >
              {e.label}
            </button>
          );
        })}
        <button
          type="button"
          disabled={pending}
          onClick={() => cambia("da_contattare")}
          title="Rimetti tra i da contattare"
          aria-label="Rimetti tra i da contattare"
          className="p-1 rounded-full text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
      </span>
      {(info.contattato_il || info.contattatoDaNome) && (
        <span className="text-xs text-neutral-600">
          Contattato
          {info.contattato_il ? ` il ${formatDateIT(info.contattato_il)}` : ""}
          {info.contattatoDaNome ? ` da ${info.contattatoDaNome}` : ""}
        </span>
      )}
      {errore && <span className="text-xs text-red-700">{errore}</span>}
    </span>
  );
}

/** Filtri della sezione "Contattati". */
export function FiltroEsiti({
  valore,
  onChange,
  conteggi,
}: {
  valore: string;
  onChange: (v: string) => void;
  conteggi: Record<string, number>;
}) {
  const voci = [{ fase: "tutti", label: "Tutti" }, ...ESITI];
  return (
    <div className="flex flex-wrap gap-2">
      {voci.map((v) => {
        const attivo = valore === v.fase;
        return (
          <button
            key={v.fase}
            type="button"
            onClick={() => onChange(v.fase)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
              attivo
                ? "bg-neutral-900 text-white"
                : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
            }`}
          >
            {v.label} <span className="tabular-nums opacity-70">{conteggi[v.fase] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}
