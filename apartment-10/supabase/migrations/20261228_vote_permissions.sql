-- Give the vote server only the read columns needed to validate published
-- recommendations. The existing read role remains unchanged.
grant select on apartment_data.item_recommendations to apartment_vote_writer;
grant select (id, floor, item_id, active, question_id)
  on apartment_data.item_question_mappings to apartment_vote_writer;
grant select (id, slug) on apartment_data.questions to apartment_vote_writer;
grant select (id, question_id, sync_run_id, week_start)
  on apartment_data.question_measurements to apartment_vote_writer;
grant select (id, status) on apartment_data.sync_runs to apartment_vote_writer;

drop policy if exists mappings_read on apartment_data.item_question_mappings;
create policy mappings_read on apartment_data.item_question_mappings
  for select to apartment_reader, apartment_vote_writer using (active);

drop policy if exists recommendations_read on apartment_data.item_recommendations;
create policy recommendations_read on apartment_data.item_recommendations
  for select to apartment_reader, apartment_vote_writer using (
    exists (
      select 1
      from apartment_data.question_measurements measurement
      join apartment_data.sync_runs run
        on run.id = measurement.sync_run_id and run.status = 'published'
      where measurement.id = apartment_data.item_recommendations.measurement_id
    )
  );

drop policy if exists measurements_read on apartment_data.question_measurements;
create policy measurements_read on apartment_data.question_measurements
  for select to apartment_reader, apartment_vote_writer using (
    exists (select 1 from apartment_data.sync_runs run
            where run.id = apartment_data.question_measurements.sync_run_id and run.status = 'published')
  );

drop policy if exists questions_read on apartment_data.questions;
create policy questions_read on apartment_data.questions
  for select to apartment_reader, apartment_vote_writer using (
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

drop policy if exists runs_read on apartment_data.sync_runs;
create policy runs_read on apartment_data.sync_runs
  for select to apartment_reader, apartment_vote_writer using (status = 'published');
