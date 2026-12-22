-- =====================================================================
-- FIND A STUDY CENTRE — the website's /find-centre.html
--
-- A visitor types a centre code (e.g. COCA-ARA-001) and sees whether it is
-- a genuine, active Career Optics centre, with where it is and how to reach
-- it. A name, city, district or a word of the address (3+ letters) lists
-- up to 12 centres instead.
--
-- Only what a centre already shows on its own public site leaves the
-- database: no owner's documents, wallet, or staff.
--
-- Supabase Dashboard -> SQL Editor: paste and run. Safe to re-run.
-- Until it runs, the page still finds a centre by code through
-- public_branch_site() (branch-sites.sql), as long as its site link is the
-- one made from its code.
-- =====================================================================

create or replace function public.public_find_centre(p_query text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_q     text := trim(coalesce(p_query, ''));
  v_rows  jsonb;
begin
  if length(v_q) < 3 then return '[]'::jsonb; end if;

  with hits as (
    select b.*, (upper(b."code") = upper(v_q)) as exact
      from public.branches b
     where b."deletedAt" is null
       and coalesce(b."isActive", true)
       and (
         upper(b."code") = upper(v_q)
         or b."name" ilike '%' || v_q || '%'
         or exists (select 1 from public.branch_addresses a
                     where a."branchId" = b."id"
                       and (a."pincode" = v_q
                            -- Whole words anywhere: "Ara" finds "BHOJPUR (ARA)"
                            -- but not "Arrah" or "Paras".
                            or concat_ws(' ', a."city", a."district", a."block", a."streetAddress")
                               ~* ('(^|[^a-z])' || regexp_replace(v_q, '([^a-zA-Z0-9 ])', '\\\1', 'g') || '([^a-z]|$)')
                            or a."city" ilike v_q || '%'
                            or a."district" ilike v_q || '%'))
       )
     order by (upper(b."code") = upper(v_q)) desc, b."name"
     limit 12
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'name', h."name",
           'code', h."code",
           'exact', h.exact,
           'phone', coalesce(nullif(s."phone", ''), nullif(h."phone", '')),
           'whatsapp', coalesce(nullif(s."whatsapp", ''), nullif(h."whatsappNumber", ''), nullif(h."phone", '')),
           'email', coalesce(nullif(s."email", ''), nullif(h."email", '')),
           'director', (select d."name" from public.branch_directors d where d."branchId" = h."id" limit 1),
           'establishedYear', h."establishedYear",
           'slug', case when coalesce(s."siteEnabled", true) then s."slug" end,
           'address', (select jsonb_build_object(
                          'street', a."streetAddress", 'city', a."city", 'district', a."district",
                          'state', a."state", 'pincode', a."pincode", 'mapLink', a."mapLink")
                         from public.branch_addresses a where a."branchId" = h."id" limit 1)
         ) order by h.exact desc, h."name"), '[]'::jsonb)
    into v_rows
    from hits h
    left join public.branch_settings s on s."branchId" = h."id";

  return v_rows;
end;
$$;

revoke all on function public.public_find_centre(text) from public;
grant execute on function public.public_find_centre(text) to anon, authenticated;
