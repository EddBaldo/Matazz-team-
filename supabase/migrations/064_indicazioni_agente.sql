-- Indicazioni del team all'agente ("aggiusta il tiro"), per sponsor e per location.
-- Restano valide finché qualcuno non le toglie. L'agente le legge a ogni giro.
-- Non cancella niente. Si può lanciare più volte.

begin;

create table if not exists agente_indicazioni (
  id         uuid primary key default gen_random_uuid(),
  tipo       text not null check (tipo in ('sponsor', 'location')),
  testo      text not null check (length(trim(testo)) between 1 and 600),
  persona_id uuid references team_matazz(id) on delete set null,
  creato_il  timestamptz not null default now(),
  tolta_il   timestamptz
);
alter table agente_indicazioni enable row level security;

create or replace function agente_indicazioni(chiave text)
returns table (tipo text, testo text, da text, il date) language plpgsql stable security definer set search_path = public as $$
begin
  if not agente_chiave_ok(chiave) then raise exception 'pass non valido'; end if;
  return query
    select i.tipo, i.testo, t.nome, (i.creato_il at time zone 'Europe/Zurich')::date
      from agente_indicazioni i left join team_matazz t on t.id = i.persona_id
     where i.tolta_il is null
     order by i.creato_il desc
     limit 30;
end $$;
revoke all on function agente_indicazioni(text) from public;
grant execute on function agente_indicazioni(text) to anon;

commit;

select 'Indicazioni per l''agente pronte.' as risultato;
