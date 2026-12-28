-- Anonymous recommendation votes. This migration is separate from the read-only
-- recommendation schema and does not grant write access to apartment_reader.
create table if not exists apartment_data.item_votes (
  id bigint generated always as identity primary key,
  recommendation_id bigint not null references apartment_data.item_recommendations(id),
  measurement_id bigint not null,
  question_id bigint not null references apartment_data.questions(id),
  week_start date not null,
  anonymous_id uuid not null,
  vote_type text not null check (vote_type in ('up', 'down')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (measurement_id, question_id)
    references apartment_data.question_measurements(id, question_id),
  unique (anonymous_id, recommendation_id, week_start)
);

create index if not exists item_votes_recommendation_type_idx
  on apartment_data.item_votes (recommendation_id, vote_type);
create index if not exists item_votes_question_week_idx
  on apartment_data.item_votes (question_id, week_start);

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'apartment_vote_writer') then
    create role apartment_vote_writer nologin nosuperuser nocreatedb nocreaterole noreplication;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'apartment_vote_login') then
    create role apartment_vote_login login noinherit nosuperuser nocreatedb nocreaterole noreplication;
  end if;
end $$;

grant usage on schema apartment_data to apartment_vote_writer;
grant select, insert, update, delete on apartment_data.item_votes to apartment_vote_writer;
grant usage, select on sequence apartment_data.item_votes_id_seq to apartment_vote_writer;
grant apartment_vote_writer to apartment_vote_login;
revoke all on apartment_data.item_votes from public, anon, authenticated, service_role;

alter table apartment_data.item_votes enable row level security;
alter table apartment_data.item_votes force row level security;
drop policy if exists item_votes_writer_policy on apartment_data.item_votes;
create policy item_votes_writer_policy on apartment_data.item_votes
  for all to apartment_vote_writer
  using (true)
  with check (true);

comment on table apartment_data.item_votes is
  '익명 브라우저의 측정 주차별 추천/비추천. apartment_vote_login을 서버에서만 사용한다.';
