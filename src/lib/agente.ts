import "server-only";
import { createServerClient } from "@/lib/supabase/server";

export type TipoProposta = "sponsor" | "location";

export type Proposta = {
  id: string;
  tipo: TipoProposta;
  nome: string;
  tipo_ente: string | null;
  citta: string | null;
  paese: string | null;
  descrizione: string | null;
  perche: string | null;
  categoria: string | null;
  importo_max: number | null;
  importo_nota: string | null;
  scadenza: string | null;
  scadenza_nota: string | null;
  per_evento: string | null;
  requisiti: string | null;
  storia: string | null;
  criteri: string | null;
  capienza: number | null;
  foto: string | null;
  mappa: string | null;
  contatto: string | null;
  email: string | null;
  link: string | null;
  fonti: string | null;
  punteggio: number | null;
  prossimo_passo: string | null;
  email_a: string | null;
  email_oggetto: string | null;
  email_testo: string | null;
  creato_il: string;
  mipiace: { id: string; nome: string }[];
};

export type Giro = { tipo: TipoProposta; testo: string; quanti: number | null; creato_il: string };

/** Proposte ancora da guardare, con i "mi piace". Se le tabelle dell'agente non esistono ancora, lista vuota. */
export async function caricaProposte(tipo: TipoProposta): Promise<Proposta[]> {
  const sb = createServerClient();
  const { data, error } = await sb
    .from("agente_proposte")
    .select("*, agente_mipiace(persona:team_matazz!persona_id(id, nome))")
    .eq("tipo", tipo)
    .eq("stato", "nuova")
    .order("scadenza", { ascending: true, nullsFirst: false })
    .order("creato_il", { ascending: false });
  if (error) return [];
  type Riga = Omit<Proposta, "mipiace"> & {
    agente_mipiace: { persona: { id: string; nome: string } | null }[];
  };
  return ((data ?? []) as unknown as Riga[]).map(({ agente_mipiace, ...p }) => ({
    ...p,
    mipiace: agente_mipiace.map((m) => m.persona).filter((x): x is { id: string; nome: string } => !!x),
  }));
}

/** L'ultimo riassunto dell'agente per tipo, e quante proposte aspettano. */
export async function ultimoGiro(tipo: TipoProposta): Promise<{ giro: Giro | null; daVedere: number }> {
  const sb = createServerClient();
  const [g, c] = await Promise.all([
    sb.from("agente_giri").select("tipo, testo, quanti, creato_il").eq("tipo", tipo).order("creato_il", { ascending: false }).limit(1),
    sb.from("agente_proposte").select("id", { count: "exact", head: true }).eq("tipo", tipo).eq("stato", "nuova"),
  ]);
  return { giro: (g.data?.[0] as Giro | undefined) ?? null, daVedere: c.count ?? 0 };
}

export type Indicazione = { id: string; testo: string; creato_il: string; persona: { nome: string } | null };

/** Le indicazioni del team ancora valide. Lista vuota se la tabella non esiste ancora. */
export async function caricaIndicazioni(tipo: TipoProposta): Promise<Indicazione[]> {
  const sb = createServerClient();
  const { data, error } = await sb
    .from("agente_indicazioni")
    .select("id, testo, creato_il, persona:team_matazz!persona_id(nome)")
    .eq("tipo", tipo)
    .is("tolta_il", null)
    .order("creato_il", { ascending: false });
  if (error) return [];
  return (data ?? []) as unknown as Indicazione[];
}
