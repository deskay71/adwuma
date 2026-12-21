-- Lets authenticated users add to (and update) the shared job pool.
create policy "jobs_insert_auth" on public.jobs for insert to authenticated with check (true);
create policy "jobs_update_auth" on public.jobs for update to authenticated using (true) with check (true);
