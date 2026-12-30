import { createServerClient } from "@/lib/supabase/server";
import { requireCurrentIdentity } from "@/lib/auth/identity";
import { caricaIndicazioni, caricaProposte, ultimoGiro } from "@/lib/agente";
import { IndicazioniAgente } from "../_components/IndicazioniAgente";
import { ProposteAgente } from "../_components/ProposteAgente";
import { ScoutingSponsorClient } from "./_components/ScoutingSponsorClient";
import type { SponsorRow } from "./_components/ScoutingSponsorClient";

export default async function SponsorPage() {
  const sb = createServerClient();
  const [me, proposte, indicazioni, giro] = await Promise.all([
    requireCurrentIdentity(),
    caricaProposte("sponsor"),
    caricaIndicazioni("sponsor"),
    ultimoGiro("sponsor"),
  ]);
  // Il riquadro compare solo quando l'agente ha già fatto almeno un giro
  const agenteAttivo = proposte.length > 0 || giro.giro !== null || indicazioni.length > 0;
  const { data, error } = await sb
    .from("sponsor")
    .select(
      `id, nome, tipo, contatto, indirizzo, telefono, sito_web, note,
       email, descrizione, importo_max, importo_nota, scadenza, scadenza_nota,
       come_si_fa, requisiti, link_info, info_aggiornate_il, chiedi_agente, importanza,
       fase_contatto, contattato_il, contattato_da:team_matazz!contattato_da_id(nome)`,
    )
    .order("nome");

  type DbRow = Omit<SponsorRow, "contattatoDaNome"> & {
    contattato_da: { nome: string } | null;
  };
  const rows: SponsorRow[] = ((data ?? []) as unknown as DbRow[]).map(
    ({ contattato_da, ...r }) => ({
      ...r,
      contattatoDaNome: contattato_da?.nome ?? null,
    }),
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-4xl font-semibold tracking-tight text-neutral-900">
          Scouting Sponsor
        </h2>
        <p className="text-sm text-neutral-600 mt-1">
          Qui a tempo perso cerchiamo sponsor che potrebbero sostenere i
          nostri eventi. Rubrica condivisa: aggiungete qualsiasi realtà vi
          venga in mente, anche senza un evento specifico già pianificato.
        </p>
      </div>

      {error && (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          Errore: {error.message}
        </p>
      )}

      <ProposteAgente proposte={proposte} meId={me.id} />
      {agenteAttivo && <IndicazioniAgente tipo="sponsor" indicazioni={indicazioni} />}

      <ScoutingSponsorClient rows={rows} />
    </div>
  );
}
