import { createServerClient } from "@/lib/supabase/server";
import { ScoutingSponsorClient } from "./_components/ScoutingSponsorClient";
import type { SponsorRow } from "./_components/ScoutingSponsorClient";

export default async function SponsorPage() {
  const sb = createServerClient();
  const { data, error } = await sb
    .from("sponsor")
    .select(
      `id, nome, tipo, contatto, indirizzo, telefono, sito_web, note,
       email, descrizione, importo_max, importo_nota, scadenza, scadenza_nota,
       come_si_fa, requisiti, link_info, info_aggiornate_il,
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

      <ScoutingSponsorClient rows={rows} />
    </div>
  );
}
