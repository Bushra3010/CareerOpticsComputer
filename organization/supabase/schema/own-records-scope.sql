-- =====================================================================
-- "Only own records": a role whose people see only what they created
-- =====================================================================
-- Head office staff (the "Branch Admin" role) work in the admin panel, but
-- each should see only the franchises they added and the students they
-- admitted -- not every franchise and student of the institute.
--
-- A role gets roles."ownRecordsOnly". For a login with such a role:
--   * branches            -- only those it created
--   * students            -- those it admitted, and the students of the
--                            franchises it created
--   * branch_wallets, branch_transactions, visit_enquiries
--                         -- only for the franchises it created
-- Everyone else is untouched: the checks below are RESTRICTIVE policies
-- that pass for any login whose role does not have the flag, so they only
-- ever narrow, and never open, what the existing policies allow.
--
-- Who created a franchise or admitted a student is stamped on insert
-- ("createdByUserId"), whoever inserts it.
--
-- Safe to re-run.
-- =====================================================================

alter table public.roles    add column if not exists "ownRecordsOnly" boolean not null default false;
alter table public.branches add column if not exists "createdByUserId" text;
alter table public.students add column if not exists "createdByUserId" text;


-- ---------------------------------------------------------------------
-- 1. Stamp the creator.
-- ---------------------------------------------------------------------
create or replace function public.stamp_created_by_user()
returns trigger
language plpgsql
as $$
begin
  if new."createdByUserId" is null and auth.uid() is not null then
    new."createdByUserId" := auth.uid()::text;
  end if;
  return new;
end;
$$;

drop trigger if exists branches_stamp_creator on public.branches;
create trigger branches_stamp_creator before insert on public.branches
  for each row execute function public.stamp_created_by_user();

drop trigger if exists students_stamp_creator on public.students;
create trigger students_stamp_creator before insert on public.students
  for each row execute function public.stamp_created_by_user();


-- ---------------------------------------------------------------------
-- 2. Whose records the signed-in login is held to: its own id when its
--    role has "ownRecordsOnly", otherwise null (no narrowing at all).
--    Security definer, so reading users/roles/branches here is not itself
--    subject to the policies below.
-- ---------------------------------------------------------------------
create or replace function public.own_scope_user()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select u."id"
    from public.users u
    join public.roles r on r."id" = u."roleId"
   where u."id" = auth.uid()::text
     and coalesce(r."ownRecordsOnly", false)
   limit 1;
$$;

create or replace function public.in_own_scope_branch(p_branch_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.own_scope_user() is null
      or exists (select 1 from public.branches b
                  where b."id" = p_branch_id and b."createdByUserId" = public.own_scope_user());
$$;

grant execute on function public.own_scope_user() to authenticated;
grant execute on function public.in_own_scope_branch(text) to authenticated;


-- ---------------------------------------------------------------------
-- 3. The narrowing itself.
-- ---------------------------------------------------------------------
drop policy if exists "Own records only" on public.branches;
create policy "Own records only" on public.branches
  as restrictive for all to authenticated
  using (public.own_scope_user() is null or "createdByUserId" = public.own_scope_user())
  with check (public.own_scope_user() is null or "createdByUserId" = public.own_scope_user());

drop policy if exists "Own records only" on public.students;
create policy "Own records only" on public.students
  as restrictive for all to authenticated
  using (public.own_scope_user() is null
         or "createdByUserId" = public.own_scope_user()
         or public.in_own_scope_branch("branchId"))
  with check (public.own_scope_user() is null
         or "createdByUserId" = public.own_scope_user()
         or public.in_own_scope_branch("branchId"));

do $$
declare t text;
begin
  foreach t in array array['branch_wallets', 'branch_transactions', 'visit_enquiries'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "Own records only" on public.%I', t);
      execute format(
        'create policy "Own records only" on public.%I as restrictive for all to authenticated
           using (public.in_own_scope_branch("branchId")) with check (public.in_own_scope_branch("branchId"))', t);
    end if;
  end loop;
end $$;


-- ---------------------------------------------------------------------
-- 4. The head office's "Branch Admin" role works this way.
-- ---------------------------------------------------------------------
update public.roles set "ownRecordsOnly" = true
 where "name" = 'Branch Admin' and not coalesce("isSystem", false);

notify pgrst, 'reload schema';

select "name", "baseRole", "ownRecordsOnly" from public.roles order by "name";
