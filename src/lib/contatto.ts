export const FASI_CONTATTO = [
  "da_contattare",
  "in_sospeso",
  "accettato",
  "rifiutato",
] as const;

export type FaseContatto = (typeof FASI_CONTATTO)[number];

export const ESITI: { fase: Exclude<FaseContatto, "da_contattare">; label: string; cls: string; attivo: string }[] = [
  { fase: "in_sospeso", label: "In sospeso", cls: "text-amber-800", attivo: "bg-amber-100 text-amber-900 border-amber-300" },
  { fase: "accettato", label: "Accettato", cls: "text-green-800", attivo: "bg-green-100 text-green-900 border-green-300" },
  { fase: "rifiutato", label: "Rifiutato", cls: "text-red-800", attivo: "bg-red-100 text-red-900 border-red-300" },
];

export type ContattoInfo = {
  fase_contatto: FaseContatto;
  contattato_il: string | null;
  contattatoDaNome: string | null;
};
