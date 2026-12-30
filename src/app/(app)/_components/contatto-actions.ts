"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentIdentity } from "@/lib/auth/identity";
import { createServerClient } from "@/lib/supabase/server";
import { FASI_CONTATTO, type FaseContatto } from "@/lib/contatto";

const TABELLE = { sponsor: "/sponsor", locations: "/locations" } as const;

export async function cambiaFaseContatto(
  tabella: keyof typeof TABELLE,
  id: string,
  fase: FaseContatto,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const me = await requireCurrentIdentity();
  if (!(tabella in TABELLE)) return { ok: false, error: "Tabella non valida." };
  if (!(FASI_CONTATTO as readonly string[]).includes(fase))
    return { ok: false, error: "Stato non valido." };

  const sb = createServerClient();
  const patch: Record<string, unknown> = { fase_contatto: fase };
  if (fase === "da_contattare") {
    patch.contattato_il = null;
    patch.contattato_da_id = null;
  }
  // primo passaggio a "contattato": ricordo quando e chi
  const { data: prima } = await sb.from(tabella).select("fase_contatto").eq("id", id).maybeSingle();
  if (fase !== "da_contattare" && prima?.fase_contatto === "da_contattare") {
    patch.contattato_il = new Date().toISOString().slice(0, 10);
    patch.contattato_da_id = me.id;
  }

  const { error } = await sb.from(tabella).update(patch).eq("id", id);
  if (error) {
    console.error("Errore fase contatto:", error);
    return { ok: false, error: "Non sono riuscito a salvare. Riprova." };
  }
  revalidatePath(TABELLE[tabella]);
  revalidatePath("/scouting");
  return { ok: true };
}
