-- Five-table store for 10 floors / six active item slots per floor.
-- Schema preparation is separate from data publication. No automatic pruning is installed.
create schema if not exists apartment_data;

create table apartment_data.questions (
  id bigint generated always as identity primary key,
  slug text not null,
  original_text text not null,
  language text not null,
  region text not null,
  original_url text not null,
  constraint questions_identity_unique unique (slug, language, region),
  constraint questions_url_https check (original_url like 'https://%')
);

create table apartment_data.item_question_mappings (
  id bigint generated always as identity primary key,
  floor smallint not null,
  slot smallint not null,
  item_id text not null,
  question_id bigint not null,
  active boolean not null default true,
  constraint mappings_floor_range check (floor between 1 and 10),
  constraint mappings_slot_range check (slot between 1 and 6),
  constraint mappings_question_fk foreign key (question_id) references apartment_data.questions(id),
  constraint mappings_floor_item_question_unique unique (floor, item_id, question_id),
  constraint mappings_id_question_unique unique (id, question_id)
);
create unique index one_active_question_per_item
  on apartment_data.item_question_mappings (floor, item_id) where active;
create unique index one_active_item_per_slot
  on apartment_data.item_question_mappings (floor, slot) where active;

create table apartment_data.sync_runs (
  id bigint generated always as identity primary key,
  source text not null,
  language text not null,
  region text not null,
  week_start date not null,
  status text not null,
  expected_item_count smallint not null,
  completed_item_count smallint not null default 0,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  published_at timestamptz,
  quota_remaining integer,
  error_summary text,
  constraint sync_source_valid check (source in ('local_backfill', 'genrank_api')),
  constraint sync_status_valid check (status in ('staging', 'published', 'failed')),
  constraint sync_counts_valid check (
    expected_item_count between 1 and 60
    and completed_item_count between 0 and expected_item_count
  ),
  constraint sync_published_complete check (
    status <> 'published' or (completed_item_count = expected_item_count and published_at is not null)
  ),
  constraint sync_run_id_week_unique unique (id, week_start)
);
create unique index one_published_run_per_scope_week
  on apartment_data.sync_runs (language, region, week_start) where status = 'published';
create index sync_runs_latest_published
  on apartment_data.sync_runs (language, region, published_at desc, id desc)
  where status = 'published';
comment on table apartment_data.sync_runs is
  'Target retention: four measured weeks per scope. Never prune the latest published run. No automatic deletion is installed.';

create table apartment_data.question_measurements (
  id bigint generated always as identity primary key,
  sync_run_id bigint not null,
  question_id bigint not null,
  week_start date not null,
  period_start date not null,
  period_end date not null,
  methodology_version text,
  valid_response_count smallint not null,
  ai_responses jsonb not null,
  models jsonb not null,
  entities jsonb not null,
  cells_4w jsonb not null,
  display_meta jsonb not null,
  constraint measurement_run_week_fk foreign key (sync_run_id, week_start)
    references apartment_data.sync_runs(id, week_start),
  constraint measurement_question_fk foreign key (question_id)
    references apartment_data.questions(id),
  constraint measurement_run_question_unique unique (sync_run_id, question_id),
  constraint measurement_id_question_unique unique (id, question_id),
  constraint measurement_period_valid check (period_start <= period_end),
  constraint measurement_response_count check (valid_response_count >= 0),
  constraint measurement_json_required check (
    jsonb_typeof(ai_responses) = 'array'
    and jsonb_typeof(models) = 'array'
    and jsonb_typeof(entities) = 'array'
    and jsonb_typeof(cells_4w) = 'object'
    and cells_4w ?& array['from_week', 'to_week', 'cells']
    and jsonb_typeof(cells_4w->'cells') = 'array'
    and jsonb_typeof(display_meta) = 'object'
    and display_meta ?& array[
      'sourceLabel', 'weeklyRecommendations', 'aiServiceResults', 'citations', 'aggregationNote'
    ]
    and jsonb_typeof(display_meta->'weeklyRecommendations') = 'array'
    and jsonb_typeof(display_meta->'aiServiceResults') = 'array'
    and jsonb_typeof(display_meta->'citations') = 'array'
  )
);
create index question_measurements_by_question_week
  on apartment_data.question_measurements (question_id, week_start desc);

create table apartment_data.item_recommendations (
  id bigint generated always as identity primary key,
  mapping_id bigint not null,
  measurement_id bigint not null,
  question_id bigint not null,
  rank smallint not null,
  entity_id text not null,
  mentions_4w integer not null,
  mentions_this_week integer not null,
  aggregation_version text not null,
  display jsonb not null,
  constraint recommendation_mapping_question_fk foreign key (mapping_id, question_id)
    references apartment_data.item_question_mappings(id, question_id),
  constraint recommendation_measurement_question_fk foreign key (measurement_id, question_id)
    references apartment_data.question_measurements(id, question_id),
  constraint recommendation_rank_range check (rank between 1 and 3),
  constraint recommendation_counts_valid check (mentions_4w > 0 and mentions_this_week >= 0),
  constraint recommendation_display_required check (
    jsonb_typeof(display) = 'object'
    and display ?& array['name', 'kind', 'note', 'aiServices', 'citations', 'relatedLink']
    and jsonb_typeof(display->'aiServices') = 'array'
    and jsonb_typeof(display->'citations') = 'array'
    and jsonb_typeof(display->'relatedLink') = 'object'
    and (display->'relatedLink') ?& array[
      'url', 'title', 'type', 'matchLevel', 'reason', 'sourceWeekStart', 'isFallback'
    ]
    and jsonb_typeof(display->'relatedLink'->'isFallback') = 'boolean'
  ),
  constraint recommendation_mapping_measurement_rank_unique unique (mapping_id, measurement_id, rank),
  constraint recommendation_mapping_measurement_entity_unique unique (mapping_id, measurement_id, entity_id)
);
create index item_recommendations_by_measurement
  on apartment_data.item_recommendations (measurement_id, mapping_id, rank);

-- Provision a password for apartment_reader_login out of band before setting DATABASE_READ_URL.
-- No password, service secret, or API key belongs in this migration.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'apartment_reader') then
    create role apartment_reader nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'apartment_writer') then
    create role apartment_writer nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'apartment_reader_login') then
    create role apartment_reader_login login noinherit;
  end if;
  if exists (
    select 1 from pg_roles where rolname = 'apartment_reader_login' and (rolbypassrls or rolsuper)
  ) then
    raise exception 'apartment_reader_login must not bypass RLS or be a superuser';
  end if;
end $$;

revoke all on schema apartment_data from public, anon, authenticated, service_role;
revoke all on all tables in schema apartment_data from public, anon, authenticated, service_role;
revoke all on all sequences in schema apartment_data from public, anon, authenticated, service_role;
-- Per-schema default REVOKE does not override global defaults. Review grants on every future migration.
grant usage on schema apartment_data to apartment_reader, apartment_writer;
grant select on apartment_data.questions, apartment_data.item_question_mappings,
  apartment_data.sync_runs, apartment_data.question_measurements,
  apartment_data.item_recommendations to apartment_reader;
grant select, insert, update on apartment_data.questions, apartment_data.item_question_mappings,
  apartment_data.sync_runs, apartment_data.question_measurements,
  apartment_data.item_recommendations to apartment_writer;
grant usage, select on all sequences in schema apartment_data to apartment_writer;
grant apartment_reader to apartment_reader_login;
grant apartment_reader, apartment_writer to current_user;

alter table apartment_data.questions enable row level security;
alter table apartment_data.item_question_mappings enable row level security;
alter table apartment_data.sync_runs enable row level security;
alter table apartment_data.question_measurements enable row level security;
alter table apartment_data.item_recommendations enable row level security;
alter table apartment_data.questions force row level security;
alter table apartment_data.item_question_mappings force row level security;
alter table apartment_data.sync_runs force row level security;
alter table apartment_data.question_measurements force row level security;
alter table apartment_data.item_recommendations force row level security;

create policy questions_read on apartment_data.questions
  for select to apartment_reader using (
    exists (
      select 1
      from apartment_data.item_question_mappings mapping
      join apartment_data.question_measurements measurement
        on measurement.question_id = mapping.question_id
      join apartment_data.sync_runs run
        on run.id = measurement.sync_run_id and run.status = 'published'
      where mapping.question_id = apartment_data.questions.id and mapping.active
    )
  );
create policy mappings_read on apartment_data.item_question_mappings
  for select to apartment_reader using (active);
create policy runs_read on apartment_data.sync_runs
  for select to apartment_reader using (status = 'published');
create policy measurements_read on apartment_data.question_measurements
  for select to apartment_reader using (
    exists (select 1 from apartment_data.sync_runs run
            where run.id = apartment_data.question_measurements.sync_run_id and run.status = 'published')
  );
create policy recommendations_read on apartment_data.item_recommendations
  for select to apartment_reader using (
    exists (
      select 1
      from apartment_data.question_measurements measurement
      join apartment_data.sync_runs run
        on run.id = measurement.sync_run_id and run.status = 'published'
      where measurement.id = apartment_data.item_recommendations.measurement_id
    )
  );

create policy questions_write on apartment_data.questions
  for all to apartment_writer using (true) with check (true);
create policy mappings_write on apartment_data.item_question_mappings
  for all to apartment_writer using (true) with check (true);
create policy runs_write on apartment_data.sync_runs
  for all to apartment_writer using (true) with check (true);
create policy measurements_write on apartment_data.question_measurements
  for all to apartment_writer using (true) with check (true);
create policy recommendations_write on apartment_data.item_recommendations
  for all to apartment_writer using (true) with check (true);
