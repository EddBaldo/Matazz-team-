export const TIPI_SPONSOR = [
  "Fondazione",
  "Ente pubblico",
  "Banca",
  "Azienda",
  "Food & Beverage",
  "Privato",
  "Altro",
] as const;

export type TipoSponsor = (typeof TIPI_SPONSOR)[number];

export const COME_SI_FA = ["Bando", "Diretto", "Relazione personale"] as const;

export const IMPORTANZA = [
  { value: "3", label: "Alta" },
  { value: "2", label: "Media" },
  { value: "1", label: "Bassa" },
] as const;
