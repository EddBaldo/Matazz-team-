-- Stato del contatto per sponsor e location (rubrica Scouting).
--   da_contattare → (tasto "Contattato") → in_sospeso → accettato / rifiutato
-- Aggiunge anche il campo email (servirà per le email preparate dall'agente).
-- Si può lanciare più volte: non cancella e non cambia i dati esistenti.

alter table sponsor
  add column if not exists email text,
  add column if not exists fase_contatto text not null default 'da_contattare',
  add column if not exists contattato_il date,
  add column if not exists contattato_da_id uuid references team_matazz(id) on delete set null;

alter table locations
  add column if not exists email text,
  add column if not exists fase_contatto text not null default 'da_contattare',
  add column if not exists contattato_il date,
  add column if not exists contattato_da_id uuid references team_matazz(id) on delete set null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'sponsor_fase_contatto_check') then
    alter table sponsor add constraint sponsor_fase_contatto_check
      check (fase_contatto in ('da_contattare', 'in_sospeso', 'accettato', 'rifiutato'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'locations_fase_contatto_check') then
    alter table locations add constraint locations_fase_contatto_check
      check (fase_contatto in ('da_contattare', 'in_sospeso', 'accettato', 'rifiutato'));
  end if;
end $$;

-- controllo finale
select 'sponsor' as tabella, fase_contatto, count(*) from sponsor group by fase_contatto
union all
select 'locations', fase_contatto, count(*) from locations group by fase_contatto;
