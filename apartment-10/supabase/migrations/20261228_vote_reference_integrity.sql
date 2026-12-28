-- Vote reference-integrity hardening.
-- This file is intentionally not executed by the application or by this audit.
-- Apply only after reviewing the preflight query and expected table locks.

begin;

-- Preflight: stop instead of modifying data if an existing vote does not point
-- to one internally consistent recommendation and measurement tuple.
do $$
begin
  if exists (
    select 1
    from apartment_data.item_votes vote
    left join apartment_data.item_recommendations recommendation
      on recommendation.id = vote.recommendation_id
    left join apartment_data.question_measurements measurement
      on measurement.id = vote.measurement_id
    where recommendation.id is null
       or measurement.id is null
       or recommendation.measurement_id <> vote.measurement_id
       or recommendation.question_id <> vote.question_id
       or measurement.question_id <> vote.question_id
       or measurement.week_start <> vote.week_start
  ) then
    raise exception 'item_votes contains inconsistent recommendation references';
  end if;
end $$;

-- PostgreSQL requires a unique referenced key for a composite foreign key.
-- These keys are intentionally scoped to the recommendation/measurement
-- identity and do not change any existing row or vote uniqueness policy.
alter table apartment_data.item_recommendations
  add constraint recommendation_id_measurement_question_unique
  unique (id, measurement_id, question_id);

alter table apartment_data.question_measurements
  add constraint measurement_id_question_week_unique
  unique (id, question_id, week_start);

alter table apartment_data.item_votes
  add constraint item_votes_recommendation_measurement_question_fk
  foreign key (recommendation_id, measurement_id, question_id)
  references apartment_data.item_recommendations(id, measurement_id, question_id);

alter table apartment_data.item_votes
  add constraint item_votes_measurement_question_week_fk
  foreign key (measurement_id, question_id, week_start)
  references apartment_data.question_measurements(id, question_id, week_start);

commit;

-- Manual post-apply validation:
-- select count(*) from apartment_data.item_votes vote
-- join apartment_data.item_recommendations recommendation
--   on recommendation.id = vote.recommendation_id
--  and recommendation.measurement_id = vote.measurement_id
--  and recommendation.question_id = vote.question_id
-- join apartment_data.question_measurements measurement
--   on measurement.id = vote.measurement_id
--  and measurement.question_id = vote.question_id
--  and measurement.week_start = vote.week_start;

-- Manual rollback (run only if this migration was applied and rollback is approved):
-- begin;
-- alter table apartment_data.item_votes drop constraint item_votes_measurement_question_week_fk;
-- alter table apartment_data.item_votes drop constraint item_votes_recommendation_measurement_question_fk;
-- alter table apartment_data.question_measurements drop constraint measurement_id_question_week_unique;
-- alter table apartment_data.item_recommendations drop constraint recommendation_id_measurement_question_unique;
-- commit;
