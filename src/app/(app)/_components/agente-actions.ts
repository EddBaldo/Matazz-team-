"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentIdentity } from "@/lib/auth/identity";
import { createServerClient } from "@/lib/supabase/server";
import { STATI_LOCATION } from "@/lib/locations";
import { TIPI_SPONSOR } from "../sponsor/constants";

type Esito = { ok: true } | { ok: false; error: string };

function rinfresca() {
  revalidatePath("/sponsor");
  revalidatePath("/locations");
  revalidatePath("/scouting");
}

export async function mettiMiPiace(propostaId: string): Promise<Esito> {
  const me = await requireCurrentIdentity();
  const sb = createServerClient();
  const { data } = await sb
    .from("agente_mipiace")
    .select("proposta_id")
    .eq("proposta_id", propostaId)
    .eq("persona_id", me.id)
    .maybeSingle();
  const { error } = data
    ? await sb.from("agente_mipiace").delete().eq("proposta_id", propostaId).eq("persona_id", me.id)
    : await sb.from("agente_mipiace").insert({ proposta_id: propostaId, persona_id: me.id });
  if (error) return { ok: false, error: "Non sono riuscito a salvare. Riprova." };
  rinfresca();
  return { ok: true };
}

export async function scartaProposta(propostaId: string, motivo: string | null): Promise<Esito> {
  const me = await requireCurrentIdentity();
  const sb = createServerClient();
  const { error } = await sb
    .from("agente_proposte")
    .update({
      stato: "scartata",
      scarto_motivo: motivo?.trim() ? motivo.trim().slice(0, 300) : null,
      gestita_il: new Date().toISOString(),
      gestita_da_id: me.id,
    })
    .eq("id", propostaId);
  if (error) return { ok: false, error: "Non sono riuscito a scartarla. Riprova." };
  rinfresca();
  return { ok: true };
}

/** Aggiunge la proposta alla rubrica (sponsor o location). Se "contattato", la segna già come scritta. */
export async function aggiungiProposta(propostaId: string, contattato = false): Promise<Esito> {
  const me = await requireCurrentIdentity();
  const sb = createServerClient();
  const { data: p, error: e1 } = await sb.from("agente_proposte").select("*").eq("id", propostaId).single();
  if (e1 || !p) return { ok: false, error: "Proposta non trovata." };
  if (p.stato === "aggiunta" && !contattato) return { ok: true };

  const oggi = new Date().toISOString().slice(0, 10);
  const fonti = [p.perche ? `Perché fa per noi: ${p.perche}` : null, p.prossimo_passo ? `Prossimo passo: ${p.prossimo_passo}` : null,
    p.contatto ? `Contatto: ${p.contatto}` : null, p.fonti ? `Fonti:\n${p.fonti}` : null]
    .filter(Boolean).join("\n\n");
  const contatto = contattato
    ? { fase_contatto: "in_sospeso", contattato_il: oggi, contattato_da_id: me.id }
    : {};

  let nuovoId: string | null = p.aggiunta_id;
  if (!nuovoId) {
    if (p.tipo === "sponsor") {
      const tipo = (TIPI_SPONSOR as readonly string[]).includes(p.tipo_ente ?? "") ? p.tipo_ente : "Altro";
      const { data, error } = await sb.from("sponsor").insert({
        nome: p.nome, tipo, indirizzo: p.citta, sito_web: p.link, email: p.email ?? p.email_a,
        descrizione: p.descrizione, importo_max: p.importo_max, importo_nota: p.importo_nota,
        scadenza: p.scadenza, scadenza_nota: p.scadenza_nota, come_si_fa: p.categoria,
        requisiti: p.requisiti, link_info: p.link, note: fonti || null,
        info_aggiornate_il: p.creato_il?.slice(0, 10) ?? oggi, creato_da_id: me.id, ...contatto,
      }).select("id").single();
      if (error) {
        if (error.code === "23505") return { ok: false, error: "C'è già uno sponsor con questo nome in rubrica." };
        return { ok: false, error: "Non sono riuscito ad aggiungerlo. Riprova." };
      }
      nuovoId = data.id;
    } else {
      const stato = (STATI_LOCATION as readonly string[]).includes(p.paese ?? "") ? p.paese : (p.paese ? "Altro" : "Svizzera");
      const storia = [p.storia ? `Storia: ${p.storia}` : null, p.criteri ? `Criteri pratici: ${p.criteri}` : null,
        p.foto ? `Foto:\n${p.foto}` : null, p.mappa ? `Mappa: ${p.mappa}` : null].filter(Boolean).join("\n\n");
      const { data, error } = await sb.from("locations").insert({
        nome: p.nome, citta: p.citta ?? "—", stato, capienza: p.capienza, link: p.link,
        email: p.email ?? p.email_a, descrizione: p.descrizione, tipo_luogo: p.tipo_ente,
        contatti_referente: p.contatto, note: [storia, fonti].filter(Boolean).join("\n\n") || null,
        info_aggiornate_il: p.creato_il?.slice(0, 10) ?? oggi, creato_da_id: me.id, ...contatto,
      }).select("id").single();
      if (error) return { ok: false, error: "Non sono riuscito ad aggiungerla. Riprova." };
      nuovoId = data.id;
    }
  } else if (contattato) {
    await sb.from(p.tipo === "sponsor" ? "sponsor" : "locations").update(contatto).eq("id", nuovoId);
  }

  const { error } = await sb.from("agente_proposte").update({
    stato: "aggiunta", aggiunta_id: nuovoId, gestita_il: new Date().toISOString(), gestita_da_id: me.id,
    ...(contattato ? { email_inviata_il: new Date().toISOString(), email_inviata_da_id: me.id } : {}),
  }).eq("id", propostaId);
  if (error) return { ok: false, error: "Aggiunto, ma non sono riuscito ad aggiornare la proposta." };
  rinfresca();
  return { ok: true };
}

/** Salva le correzioni alla bozza dell'email. */
export async function salvaBozza(propostaId: string, a: string, oggetto: string, testo: string): Promise<Esito> {
  await requireCurrentIdentity();
  if (a && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.trim())) return { ok: false, error: "L'indirizzo email non è valido." };
  const sb = createServerClient();
  const { error } = await sb.from("agente_proposte").update({
    email_a: a.trim() || null, email_oggetto: oggetto.trim() || null, email_testo: testo.trim() || null,
  }).eq("id", propostaId);
  if (error) return { ok: false, error: "Non sono riuscito a salvare la bozza." };
  return { ok: true };
}

/** "Chiedi all'agente di completare" su uno sponsor o una location della rubrica. */
export async function chiediAgente(tabella: "sponsor" | "locations", id: string, si: boolean): Promise<Esito> {
  await requireCurrentIdentity();
  const sb = createServerClient();
  const { error } = await sb.from(tabella).update({ chiedi_agente: si ? new Date().toISOString() : null }).eq("id", id);
  if (error) return { ok: false, error: "Non sono riuscito a salvare. Riprova." };
  rinfresca();
  return { ok: true };
}

export async function aggiungiIndicazione(tipo: "sponsor" | "location", testo: string): Promise<Esito> {
  const me = await requireCurrentIdentity();
  const t = testo.trim();
  if (!t) return { ok: false, error: "Scrivi qualcosa." };
  if (t.length > 600) return { ok: false, error: "Massimo 600 caratteri." };
  if (/\b[A-Z]{2}\d{2}(?: ?[0-9A-Z]{4}){3,7}/i.test(t)) return { ok: false, error: "Sembra un IBAN: non si salva." };
  const sb = createServerClient();
  const { error } = await sb.from("agente_indicazioni").insert({ tipo, testo: t, persona_id: me.id });
  if (error) return { ok: false, error: "Non sono riuscito a salvarla. Riprova." };
  rinfresca();
  return { ok: true };
}

export async function togliIndicazione(id: string): Promise<Esito> {
  await requireCurrentIdentity();
  const sb = createServerClient();
  const { error } = await sb.from("agente_indicazioni").update({ tolta_il: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, error: "Non sono riuscito a toglierla. Riprova." };
  rinfresca();
  return { ok: true };
}
