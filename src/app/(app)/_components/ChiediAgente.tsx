"use client";

import { useState, useTransition } from "react";
import { chiediAgente } from "./agente-actions";

/** "Chiedi all'agente di completare": al prossimo giro (lunedì) cerca le informazioni mancanti. */
export function ChiediAgente({ tabella, id, chiesto }: { tabella: "sponsor" | "locations"; id: string; chiesto: boolean }) {
  const [si, setSi] = useState(chiesto);
  const [pending, start] = useTransition();
  const cambia = (v: boolean) =>
    start(async () => {
      const r = await chiediAgente(tabella, id, v);
      if (r.ok) setSi(v);
    });
  return si ? (
    <div className="flex items-center gap-3 rounded-2xl bg-neutral-100 px-4 py-3 mb-5 text-sm text-neutral-800">
      <span>🔎 L&apos;agente cercherà le informazioni mancanti al prossimo giro (lunedì).</span>
      <button type="button" disabled={pending} onClick={() => cambia(false)} className="ml-auto underline hover:text-neutral-900">
        Annulla
      </button>
    </div>
  ) : (
    <button
      type="button"
      disabled={pending}
      onClick={() => cambia(true)}
      className="mb-5 w-full px-4 py-2.5 rounded-2xl border border-dashed border-neutral-400 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
    >
      🔎 Chiedi all&apos;agente di completare le informazioni
    </button>
  );
}
