"use client";

import { useState, useTransition } from "react";
import type { Indicazione } from "@/lib/agente";
import { formatDateIT } from "@/lib/format";
import { aggiungiIndicazione, togliIndicazione } from "./agente-actions";

/** "Di' qualcosa all'agente": le indicazioni valgono per tutti i giri finché non le togliete. */
export function IndicazioniAgente({ tipo, indicazioni }: { tipo: "sponsor" | "location"; indicazioni: Indicazione[] }) {
  const [testo, setTesto] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const esempio =
    tipo === "sponsor"
      ? "es. Più fondazioni in Ticino, meno banche. Cerchiamo cifre sopra i 10'000."
      : "es. Cerchiamo spazi all'aperto per l'estate, almeno 300 persone, vicino a Zurigo.";
  return (
    <section className="rounded-3xl bg-white border border-neutral-200 p-5 space-y-3">
      <div>
        <h3 className="text-base font-semibold text-neutral-900">💬 Indicazioni per l&apos;agente</h3>
        <p className="text-sm text-neutral-700">
          Dite all&apos;agente cosa cercare di più o di meno. Le legge al prossimo giro (lunedì) e valgono finché non le togliete.
        </p>
      </div>
      {indicazioni.length > 0 && (
        <ul className="space-y-2">
          {indicazioni.map((i) => (
            <li key={i.id} className="flex items-start gap-3 rounded-2xl bg-amber-50 px-4 py-2.5">
              <div className="flex-1">
                <p className="text-sm text-neutral-900 whitespace-pre-line">{i.testo}</p>
                <p className="text-xs text-neutral-700 mt-0.5">
                  {i.persona?.nome ?? "—"} · {formatDateIT(i.creato_il.slice(0, 10))}
                </p>
              </div>
              <button
                type="button"
                disabled={pending}
                onClick={() => start(async () => { await togliIndicazione(i.id); })}
                className="text-sm text-neutral-700 hover:text-red-700 hover:underline"
              >
                Togli
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            setErrore(null);
            const r = await aggiungiIndicazione(tipo, testo);
            if (r.ok) setTesto("");
            else setErrore(r.error);
          });
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <textarea
          value={testo}
          onChange={(e) => setTesto(e.target.value)}
          rows={2}
          maxLength={600}
          placeholder={esempio}
          className="flex-1 px-3 py-2 border border-neutral-300 rounded-xl text-sm text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
        <button
          type="submit"
          disabled={pending || !testo.trim()}
          className="self-end sm:self-stretch px-4 py-2 rounded-full bg-neutral-900 text-white text-sm font-medium hover:bg-neutral-800 disabled:opacity-40"
        >
          Invia all&apos;agente
        </button>
      </form>
      {errore && <p className="text-sm text-red-700">{errore}</p>}
    </section>
  );
}
