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
