import { createServerClient } from "@/lib/supabase/server";
import { requireCurrentIdentity } from "@/lib/auth/identity";
import { caricaIndicazioni, caricaProposte, ultimoGiro } from "@/lib/agente";
import { IndicazioniAgente } from "../_components/IndicazioniAgente";
import { ProposteAgente } from "../_components/ProposteAgente";
import {
  LocationsClient,
  type LocationRow,
} from "./_components/LocationsClient";

type DbRow = {
  id: string;
  nome: string;
  citta: string;
  stato: string | null;
  indirizzo: string | null;
  capienza: number | null;
  contatti_referente: string | null;
  costo_tipico: number | null;
  link: string | null;
  note: string | null;
  email: string | null;
  descrizione: string | null;
  tipo_luogo: string | null;
  info_aggiornate_il: string | null;
  chiedi_agente: string | null;
  creato_da: { nome: string } | null;
  fase_contatto: LocationRow["fase_contatto"];
  contattato_il: string | null;
  contattato_da: { nome: string } | null;
};

export default async function LocationsPage() {
  const sb = createServerClient();
  const [me, proposte, indicazioni, giro] = await Promise.all([
    requireCurrentIdentity(),
    caricaProposte("location"),
    caricaIndicazioni("location"),
    ultimoGiro("location"),
  ]);
  // Il riquadro compare solo quando l'agente ha già fatto almeno un giro
  const agenteAttivo = proposte.length > 0 || giro.giro !== null || indicazioni.length > 0;
  const { data, error } = await sb
    .from("locations")
    .select(
      `id, nome, citta, stato, indirizzo, capienza, contatti_referente, costo_tipico, link, note,
       email, descrizione, tipo_luogo, info_aggiornate_il, chiedi_agente,
       fase_contatto, contattato_il,
       creato_da:team_matazz!creato_da_id(nome),
       contattato_da:team_matazz!contattato_da_id(nome)`,
    )
    .order("nome");

  const dbRows = (data ?? []) as unknown as DbRow[];
  const rows: LocationRow[] = dbRows.map((r) => ({
    id: r.id,
    nome: r.nome,
    citta: r.citta,
    stato: r.stato ?? "Svizzera",
    indirizzo: r.indirizzo,
    capienza: r.capienza,
    contatti_referente: r.contatti_referente,
    costo_tipico: r.costo_tipico,
    link: r.link,
    note: r.note,
    email: r.email,
    descrizione: r.descrizione,
    tipo_luogo: r.tipo_luogo,
    info_aggiornate_il: r.info_aggiornate_il,
    chiedi_agente: r.chiedi_agente,
    creatoDaNome: r.creato_da?.nome ?? null,
    fase_contatto: r.fase_contatto,
    contattato_il: r.contattato_il,
    contattatoDaNome: r.contattato_da?.nome ?? null,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-4xl font-semibold tracking-tight text-neutral-900">
          Scouting Location
        </h2>
        <p className="text-sm text-neutral-600 mt-1">
          Qui a tempo perso cerchiamo location dove poter ospitare un evento.
          Le raggruppiamo per stato — aggiungete qualsiasi posto vi colpisca,
          anche solo per tenerlo a mente.
        </p>
      </div>

      {error && (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          Errore: {error.message}
        </p>
      )}

      <ProposteAgente proposte={proposte} meId={me.id} />
      {agenteAttivo && <IndicazioniAgente tipo="location" indicazioni={indicazioni} />}

      <LocationsClient rows={rows} />
    </div>
  );
}
