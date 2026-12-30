-- Agente Scouting (sponsor e location).
-- L'agente NON entra nel sito e NON vede i vostri dati: con un suo "pass" può solo
--   · leggere i NOMI (e i siti) che avete già, per non riproporli;
--   · lasciare PROPOSTE, che sul sito compaiono in "Trovati dall'agente";
--   · COMPLETARE i campi vuoti di sponsor e location (mai sovrascrive quello che avete scritto);
--   · lasciare il riassunto del giro.
-- Non cancella niente. Si può lanciare più volte.

begin;

-- 1. Le proposte dell'agente
create table if not exists agente_proposte (
  id              uuid primary key default gen_random_uuid(),
  tipo            text not null check (tipo in ('sponsor', 'location')),
  stato           text not null default 'nuova' check (stato in ('nuova', 'aggiunta', 'scartata')),
  nome            text not null,
  tipo_ente       text,        -- sponsor: Fondazione / Ente pubblico / ... · location: tipo di luogo
  citta           text,
  paese           text,
  descrizione     text,        -- una frase: cos'è
  perche          text,        -- perché fa per Matazz
  categoria       text check (categoria is null or categoria in ('Bando', 'Diretto', 'Relazione personale')),
  importo_max     numeric,
  importo_nota    text,
  scadenza        date,
  scadenza_nota   text,
  per_evento      text,        -- es. "estate 2027"
  requisiti       text,
  storia          text,        -- location: la sua storia
  criteri         text,        -- location: capienza, accesso, servizi, vincoli...
  capienza        integer,
  foto            text,        -- location: link alle foto (uno per riga)
  mappa           text,
  contatto        text,        -- contatto pubblico (ufficio, segreteria)
  email           text,
  link            text,
  fonti           text,        -- link alle fonti (uno per riga)
  punteggio       smallint check (punteggio is null or punteggio between 1 and 5),
  prossimo_passo  text,
  email_a         text,
  email_oggetto   text,
  email_testo     text,
  chiave          text not null unique,   -- per non proporre due volte la stessa cosa
  creato_il       timestamptz not null default now(),
  gestita_il      timestamptz,
  gestita_da_id   uuid references team_matazz(id) on delete set null,
  scarto_motivo   text,
  aggiunta_id     uuid,
  email_inviata_il   timestamptz,
  email_inviata_da_id uuid references team_matazz(id) on delete set null
);
alter table agente_proposte enable row level security;

-- 2. I "mi piace" del team sulle proposte
create table if not exists agente_mipiace (
  proposta_id uuid not null references agente_proposte(id) on delete cascade,
  persona_id  uuid not null references team_matazz(id) on delete cascade,
  creato_il   timestamptz not null default now(),
  primary key (proposta_id, persona_id)
);
alter table agente_mipiace enable row level security;

-- 3. Il riassunto di ogni giro (la frase sulla pagina Scouting)
create table if not exists agente_giri (
  id        uuid primary key default gen_random_uuid(),
  tipo      text not null check (tipo in ('sponsor', 'location')),
  testo     text not null,
  quanti    integer,
  domande   text,
  creato_il timestamptz not null default now()
);
alter table agente_giri enable row level security;

-- 4. "Chiedi all'agente di completare" su sponsor e location
alter table sponsor   add column if not exists chiedi_agente timestamptz;
alter table locations add column if not exists chiedi_agente timestamptz;

-- 4b. Importanza per Matazz (3 alta, 2 media, 1 bassa): la lista sponsor è ordinata così
alter table sponsor add column if not exists importanza smallint check (importanza is null or importanza between 1 and 3);

-- 5. Il pass dell'agente: si salva solo la sua impronta, mai il pass vero
create table if not exists agente_chiave (
  id        smallint primary key default 1 check (id = 1),
  impronta  text not null,
  creata_il timestamptz not null default now()
);
alter table agente_chiave enable row level security;
revoke all on agente_chiave from anon, authenticated;

-- Crea (o rinnova) il pass. Si lancia SOLO dallo SQL Editor:  select agente_nuova_chiave();
create or replace function agente_nuova_chiave()
returns text language plpgsql security definer set search_path = public as $$
declare k text := 'mz_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
begin
  insert into agente_chiave (id, impronta) values (1, encode(sha256(convert_to(k, 'UTF8')), 'hex'))
  on conflict (id) do update set impronta = excluded.impronta, creata_il = now();
  return k;
end $$;
revoke all on function agente_nuova_chiave() from public, anon, authenticated;

create or replace function agente_chiave_ok(k text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from agente_chiave where impronta = encode(sha256(convert_to(coalesce(k, ''), 'UTF8')), 'hex'));
$$;
revoke all on function agente_chiave_ok(text) from public, anon, authenticated;

create or replace function agente_ha_iban(t text)
returns boolean language sql immutable as $$
  select exists (select 1 from regexp_matches(upper(coalesce(t, '')), '\m[A-Z]{2}[0-9]{2}(?: ?[0-9A-Z]{4}){3,7}(?: ?[0-9A-Z]{1,3})?\M', 'g') m
                 where length(regexp_replace(m[1], '[^0-9]', '', 'g')) >= 10);
$$;

-- Nomi e siti che avete già (rubrica + proposte, anche quelle scartate) per non riproporli
create or replace function agente_nomi(chiave text)
returns table (tipo text, nome text, sito text, stato text) language plpgsql stable security definer set search_path = public as $$
begin
  if not agente_chiave_ok(chiave) then raise exception 'pass non valido'; end if;
  return query
    select 'sponsor'::text, s.nome, coalesce(s.link_info, s.sito_web), 'in rubrica'::text from sponsor s
    union all select 'location', l.nome, l.link, 'in rubrica' from locations l
    union all select p.tipo, p.nome, p.link, p.stato || coalesce(' (' || p.scarto_motivo || ')', '') from agente_proposte p;
end $$;
revoke all on function agente_nomi(text) from public;
grant execute on function agente_nomi(text) to anon;

-- Lasciare proposte (massimo 15 per volta e 40 al giorno)
create or replace function agente_proponi(chiave text, proposte jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare
  p jsonb; n integer := 0;
  email_ok constant text := '^[^@\s<>"'',;]+@[^@\s<>"'',;]+\.[A-Za-z]{2,}$';
begin
  if not agente_chiave_ok(chiave) then raise exception 'pass non valido'; end if;
  if jsonb_typeof(proposte) <> 'array' then raise exception 'proposte deve essere una lista'; end if;
  if jsonb_array_length(proposte) > 15 then raise exception 'massimo 15 proposte per volta'; end if;
  if (select count(*) from agente_proposte where creato_il > now() - interval '1 day') + jsonb_array_length(proposte) > 40 then
    raise exception 'troppe proposte oggi';
  end if;
  for p in select * from jsonb_array_elements(proposte) loop
    if coalesce(p->>'tipo', '') not in ('sponsor', 'location') then raise exception 'tipo deve essere sponsor o location'; end if;
    if coalesce(trim(p->>'nome'), '') = '' then raise exception 'manca il nome'; end if;
    if coalesce(p->>'link', '') <> '' and p->>'link' !~ '^https://' then raise exception 'link non valido (serve https): %', p->>'link'; end if;
    if coalesce(p->>'email', '') <> '' and p->>'email' !~ email_ok then raise exception 'email non valida: %', p->>'email'; end if;
    if coalesce(p->>'email_a', '') <> '' and p->>'email_a' !~ email_ok then raise exception 'destinatario non valido: %', p->>'email_a'; end if;
    if coalesce(p->>'email_testo', '') <> '' and coalesce(p->>'email_a', '') = '' then raise exception 'manca il destinatario della email'; end if;
    if agente_ha_iban(p::text) then raise exception 'sembra esserci un IBAN: non si salva'; end if;
    insert into agente_proposte (tipo, nome, tipo_ente, citta, paese, descrizione, perche, categoria,
      importo_max, importo_nota, scadenza, scadenza_nota, per_evento, requisiti, storia, criteri, capienza,
      foto, mappa, contatto, email, link, fonti, punteggio, prossimo_passo, email_a, email_oggetto, email_testo, chiave)
    values (
      p->>'tipo', left(trim(p->>'nome'), 200), left(nullif(trim(p->>'tipo_ente'), ''), 100),
      left(nullif(trim(p->>'citta'), ''), 100), left(nullif(trim(p->>'paese'), ''), 100),
      left(nullif(trim(p->>'descrizione'), ''), 400), left(nullif(trim(p->>'perche'), ''), 800),
      case when p->>'categoria' in ('Bando', 'Diretto', 'Relazione personale') then p->>'categoria' end,
      case when p->>'importo_max' ~ '^\d+(\.\d+)?$' then (p->>'importo_max')::numeric end,
      left(nullif(trim(p->>'importo_nota'), ''), 200),
      case when p->>'scadenza' ~ '^\d{4}-\d{2}-\d{2}$' then (p->>'scadenza')::date end,
      left(nullif(trim(p->>'scadenza_nota'), ''), 200), left(nullif(trim(p->>'per_evento'), ''), 100),
      left(nullif(trim(p->>'requisiti'), ''), 1200), left(nullif(trim(p->>'storia'), ''), 1200),
      left(nullif(trim(p->>'criteri'), ''), 1500),
      case when p->>'capienza' ~ '^\d{1,6}$' then (p->>'capienza')::int end,
      left(nullif(trim(p->>'foto'), ''), 1500), left(nullif(trim(p->>'mappa'), ''), 500),
      left(nullif(trim(p->>'contatto'), ''), 300), left(nullif(trim(p->>'email'), ''), 200),
      left(nullif(trim(p->>'link'), ''), 500), left(nullif(trim(p->>'fonti'), ''), 2000),
      case when p->>'punteggio' ~ '^[1-5]$' then (p->>'punteggio')::smallint end,
      left(nullif(trim(p->>'prossimo_passo'), ''), 400),
      left(nullif(trim(p->>'email_a'), ''), 200), left(nullif(trim(p->>'email_oggetto'), ''), 200),
      left(nullif(trim(p->>'email_testo'), ''), 5000),
      p->>'tipo' || ':' || lower(regexp_replace(p->>'nome', '[^[:alnum:]]+', '', 'g'))
    )
    on conflict on constraint agente_proposte_chiave_key do nothing;
    if found then n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke all on function agente_proponi(text, jsonb) from public;
grant execute on function agente_proponi(text, jsonb) to anon;

-- Il riassunto del giro
create or replace function agente_riassunto(chiave text, tipo text, testo text, quanti integer, domande text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not agente_chiave_ok(chiave) then raise exception 'pass non valido'; end if;
  if tipo not in ('sponsor', 'location') then raise exception 'tipo deve essere sponsor o location'; end if;
  if coalesce(trim(testo), '') = '' then raise exception 'manca il testo'; end if;
  if (select count(*) from agente_giri where creato_il > now() - interval '1 day') >= 10 then raise exception 'troppi riassunti oggi'; end if;
  if agente_ha_iban(concat_ws(' ', testo, domande)) then raise exception 'sembra esserci un IBAN: non si salva'; end if;
  insert into agente_giri (tipo, testo, quanti, domande)
  values (tipo, left(trim(testo), 400), quanti, left(nullif(trim(domande), ''), 1500));
end $$;
revoke all on function agente_riassunto(text, text, text, integer, text) from public;
grant execute on function agente_riassunto(text, text, text, integer, text) to anon;

-- Cosa completare: prima quelli segnati dal team, poi quelli senza la frase breve (massimo 10)
create or replace function agente_da_completare(chiave text)
returns setof jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not agente_chiave_ok(chiave) then raise exception 'pass non valido'; end if;
  return query
    select x.j from (
      select jsonb_build_object('tipo', 'sponsor', 'id', s.id, 'nome', s.nome, 'tipo_ente', s.tipo,
               'citta', s.indirizzo, 'sito', coalesce(s.link_info, s.sito_web), 'chiesto', s.chiedi_agente is not null) j,
             s.chiedi_agente is null as dopo, s.nome as n
        from sponsor s where s.chiedi_agente is not null or s.descrizione is null
      union all
      select jsonb_build_object('tipo', 'location', 'id', l.id, 'nome', l.nome, 'tipo_ente', l.tipo_luogo,
               'citta', l.citta, 'sito', l.link, 'chiesto', l.chiedi_agente is not null),
             l.chiedi_agente is null, l.nome
        from locations l where l.chiedi_agente is not null or l.descrizione is null
    ) x order by x.dopo, x.n limit 10;
end $$;
revoke all on function agente_da_completare(text) from public;
grant execute on function agente_da_completare(text) to anon;

-- Completare: riempie SOLO i campi vuoti, aggiunge una nota firmata e toglie la richiesta
create or replace function agente_completa(chiave text, tipo text, id uuid, info jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  email_ok constant text := '^[^@\s<>"'',;]+@[^@\s<>"'',;]+\.[A-Za-z]{2,}$';
  nota text := nullif(trim(info->>'nota'), '');
  intestazione text := '🔎 Info agente (' || to_char(now() at time zone 'Europe/Zurich', 'DD.MM.YYYY') || ')';
begin
  if not agente_chiave_ok(chiave) then raise exception 'pass non valido'; end if;
  if jsonb_typeof(info) <> 'object' then raise exception 'info deve essere un oggetto'; end if;
  if agente_ha_iban(info::text) then raise exception 'sembra esserci un IBAN: non si salva'; end if;
  if coalesce(info->>'link', '') <> '' and info->>'link' !~ '^https://' then raise exception 'link non valido (serve https)'; end if;
  if coalesce(info->>'email', '') <> '' and info->>'email' !~ email_ok then raise exception 'email non valida'; end if;
  if tipo = 'sponsor' then
    if not exists (select 1 from sponsor s where s.id = agente_completa.id) then raise exception 'sponsor non trovato'; end if;
    update sponsor s set
      descrizione   = coalesce(s.descrizione,   left(nullif(trim(info->>'descrizione'), ''), 400)),
      importo_max   = coalesce(s.importo_max,   case when info->>'importo_max' ~ '^\d+(\.\d+)?$' then (info->>'importo_max')::numeric end),
      importo_nota  = coalesce(s.importo_nota,  left(nullif(trim(info->>'importo_nota'), ''), 200)),
      scadenza      = coalesce(s.scadenza,      case when info->>'scadenza' ~ '^\d{4}-\d{2}-\d{2}$' then (info->>'scadenza')::date end),
      scadenza_nota = coalesce(s.scadenza_nota, left(nullif(trim(info->>'scadenza_nota'), ''), 200)),
      come_si_fa    = coalesce(s.come_si_fa,    case when info->>'categoria' in ('Bando', 'Diretto', 'Relazione personale') then info->>'categoria' end),
      requisiti     = coalesce(s.requisiti,     left(nullif(trim(info->>'requisiti'), ''), 1200)),
      link_info     = coalesce(s.link_info,     left(nullif(trim(info->>'link'), ''), 500)),
      email         = coalesce(s.email,         left(nullif(trim(info->>'email'), ''), 200)),
      note          = case when nota is null then s.note
                           else concat_ws(E'\n\n', s.note, intestazione || E'\n' || left(nota, 2000)) end,
      info_aggiornate_il = current_date,
      chiedi_agente = null
    where s.id = agente_completa.id;
  elsif tipo = 'location' then
    if not exists (select 1 from locations l where l.id = agente_completa.id) then raise exception 'location non trovata'; end if;
    update locations l set
      descrizione = coalesce(l.descrizione, left(nullif(trim(info->>'descrizione'), ''), 400)),
      tipo_luogo  = coalesce(l.tipo_luogo,  left(nullif(trim(info->>'tipo_ente'), ''), 100)),
      capienza    = coalesce(l.capienza,    case when info->>'capienza' ~ '^\d{1,6}$' then (info->>'capienza')::int end),
      link        = coalesce(l.link,        left(nullif(trim(info->>'link'), ''), 500)),
      email       = coalesce(l.email,       left(nullif(trim(info->>'email'), ''), 200)),
      note        = case when nota is null then l.note
                         else concat_ws(E'\n\n', l.note, intestazione || E'\n' || left(nota, 2000)) end,
      info_aggiornate_il = current_date,
      chiedi_agente = null
    where l.id = agente_completa.id;
  else
    raise exception 'tipo deve essere sponsor o location';
  end if;
end $$;
revoke all on function agente_completa(text, text, uuid, jsonb) from public;
grant execute on function agente_completa(text, text, uuid, jsonb) to anon;

commit;

select 'Agente pronto. Ora crea il pass con: select agente_nuova_chiave();' as risultato;
