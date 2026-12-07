-- =====================================================================
-- Give every admin login its organisation claim
-- =====================================================================
-- Row-level security reads the organisation from the login's token
-- (app_metadata.organizationId, via jwt_org_id()). scripts/create-admin.mjs
-- set it only when the account already carried one, so an admin made that
-- way has the SUPER_ADMIN role but no organisation in the token, and every
-- write checked as "organizationId = jwt_org_id()" is refused -- Create
-- Branch fails with "new row violates row-level security policy for table
-- branches".
--
-- This fills the claim for admin logins that lack it: from their users row,
-- or, when the institute has a single organisation, that one. Nothing else
-- in the token changes. Each admin signs out and back in afterwards so the
-- new token carries it.
--
-- Safe to re-run.
-- =====================================================================

with only_org as (
  select case when count(*) = 1 then min(id) end as id from public.organizations
),
wanted as (
  select a.id,
         coalesce(nullif(u."organizationId", ''), nullif(a.raw_user_meta_data ->> 'organizationId', ''), (select id from only_org)) as org
    from auth.users a
    left join public.users u on u.id = a.id::text
   where upper(coalesce(a.raw_app_meta_data ->> 'role', '')) in ('SUPER_ADMIN', 'ORGANIZATION_ADMIN')
     and coalesce(a.raw_app_meta_data ->> 'organizationId', '') = ''
)
update auth.users a
   set raw_app_meta_data = coalesce(a.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('organizationId', w.org),
       raw_user_meta_data = coalesce(a.raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('organizationId', w.org)
  from wanted w
 where a.id = w.id and w.org is not null;

-- The users row the app lists, kept in step.
update public.users u
   set "organizationId" = a.raw_app_meta_data ->> 'organizationId'
  from auth.users a
 where u.id = a.id::text
   and upper(coalesce(a.raw_app_meta_data ->> 'role', '')) in ('SUPER_ADMIN', 'ORGANIZATION_ADMIN')
   and coalesce(u."organizationId", '') = ''
   and coalesce(a.raw_app_meta_data ->> 'organizationId', '') <> '';

-- Check: every admin login and the organisation its token will carry.
select a.email,
       a.raw_app_meta_data ->> 'role' as role,
       a.raw_app_meta_data ->> 'organizationId' as organisation_claim
  from auth.users a
 where upper(coalesce(a.raw_app_meta_data ->> 'role', '')) in ('SUPER_ADMIN', 'ORGANIZATION_ADMIN')
 order by a.email;
