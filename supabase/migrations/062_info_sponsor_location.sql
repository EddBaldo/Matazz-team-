-- Più informazioni per sponsor e location (rubrica Scouting).
-- Aggiunge solo colonne nuove: non cambia né cancella i dati esistenti. Si può rilanciare.

alter table sponsor
  add column if not exists descrizione text,          -- una frase: cos'è e cosa sostiene
  add column if not exists importo_max numeric,        -- cifra massima (CHF)
  add column if not exists importo_nota text,          -- es. "max 35% dei costi", "non pubblicato"
  add column if not exists scadenza date,              -- prossima scadenza
  add column if not exists scadenza_nota text,         -- es. "4 volte l'anno", "in ogni momento"
  add column if not exists come_si_fa text,            -- Bando / Diretto / Relazione personale
  add column if not exists requisiti text,
  add column if not exists link_info text,             -- pagina del bando / come candidarsi
  add column if not exists info_aggiornate_il date;

alter table locations
  add column if not exists descrizione text,           -- una frase: cos'è e perché ci interessa
  add column if not exists tipo_luogo text,            -- es. ex fabbrica, castello, all'aperto
  add column if not exists info_aggiornate_il date;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'sponsor_come_si_fa_check') then
    alter table sponsor add constraint sponsor_come_si_fa_check
      check (come_si_fa is null or come_si_fa in ('Bando', 'Diretto', 'Relazione personale'));
  end if;
end $$;

-- Tipi di sponsor: aggiungo "Ente pubblico" e "Azienda" a quelli esistenti
alter table sponsor drop constraint if exists sponsor_tipo_check;
alter table sponsor add constraint sponsor_tipo_check check (tipo in (
  'Fondazione', 'Ente pubblico', 'Banca', 'Azienda', 'Food & Beverage', 'Privato', 'Altro'
));

select 'ok' as fatto, (select count(*) from sponsor) as sponsor, (select count(*) from locations) as location;
