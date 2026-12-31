-- Review and apply separately. Do not run against production until approved.
-- Existing item_votes remain untouched as the historical source of truth.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

alter table apartment_data.questions
  add column genrank_question_id text;

create table apartment_data.item_entity_votes (
  id bigint generated always as identity primary key,
  floor smallint not null check (floor between 1 and 10),
  item_id text not null check (length(item_id) between 1 and 100),
  entity_id text not null check (length(entity_id) between 1 and 200),
  anonymous_id uuid not null,
  vote_type text not null check (vote_type in ('up', 'down')),
  first_vote_week date not null,
  last_vote_week date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint item_entity_votes_one_per_user_item_entity
    unique (anonymous_id, floor, item_id, entity_id),
  constraint item_entity_votes_week_order check (last_vote_week >= first_vote_week)
);

create index item_entity_votes_item_entity_type_idx
  on apartment_data.item_entity_votes (floor, item_id, entity_id, vote_type);

-- The most recently modified historical vote wins for each stable key.
-- Equal timestamps are resolved by the historical vote id. Keep the oldest
-- created_at/first week for the audit trail and the newest last week/update.
with ranked as (
  select v.*, m.floor, m.item_id, r.entity_id,
    min(v.created_at) over (partition by v.anonymous_id, m.floor, m.item_id, r.entity_id) as first_created_at,
    min(v.week_start) over (partition by v.anonymous_id, m.floor, m.item_id, r.entity_id) as first_week,
    row_number() over (
      partition by v.anonymous_id, m.floor, m.item_id, r.entity_id
      order by v.updated_at desc, v.created_at desc, v.id desc
    ) as position
  from apartment_data.item_votes v
  join apartment_data.item_recommendations r on r.id = v.recommendation_id
  join apartment_data.item_question_mappings m on m.id = r.mapping_id
)
insert into apartment_data.item_entity_votes
  (floor, item_id, entity_id, anonymous_id, vote_type,
   first_vote_week, last_vote_week, created_at, updated_at)
select floor, item_id, entity_id, anonymous_id, vote_type,
       first_week, week_start, first_created_at, updated_at
from ranked where position = 1;

revoke all on apartment_data.item_entity_votes from public, anon, authenticated, service_role;
grant select, insert, update, delete on apartment_data.item_entity_votes to apartment_vote_writer;
grant usage, select on sequence apartment_data.item_entity_votes_id_seq to apartment_vote_writer;
alter table apartment_data.item_entity_votes enable row level security;
alter table apartment_data.item_entity_votes force row level security;
create policy item_entity_votes_writer on apartment_data.item_entity_votes
  for all to apartment_vote_writer using (true) with check (true);

-- Provision a distinct password out of band before using DATABASE_SYNC_URL.
-- This login receives only the existing data-writer role, never admin rights.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'apartment_sync_login') then
    create role apartment_sync_login login noinherit nosuperuser nocreatedb nocreaterole noreplication;
  end if;
end $$;
grant apartment_writer to apartment_sync_login;

commit;

-- Before apply (read-only): compare the migration backfill count with
-- count(distinct (v.anonymous_id,m.floor,m.item_id,r.entity_id)) over the
-- original item_votes/recommendations/mappings join; inspect duplicate groups.
-- After apply (read-only): verify counts, RLS/FORCE RLS, role membership,
-- grants, and that the original item_votes count is unchanged.
-- Manual rollback requires a separate approval and backup review. Never
-- delete the original item_votes or use CASCADE as a rollback shortcut.
