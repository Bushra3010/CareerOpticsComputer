-- =====================================================================
-- Lead forms for ads, and where every lead came from.
--
--   * Two public forms in the ERP, open without a login:
--       /computercentre/lead/student    -> admission_leads
--       /computercentre/lead/franchise  -> franchise_leads
--     Their links go in Meta (Facebook / Instagram) ads, Google ads, a
--     WhatsApp status, anywhere. A centre's own student link carries
--     ?centre=<branchId>, so the leads from its ads land in its own list.
--
--   * Each lead keeps the campaign it came from: the utm_* tags on the ad's
--     link and the click id Meta (fbclid) or Google (gclid) adds. The lead
--     pages count leads by source and by campaign from these.
--
--   * franchise_leads gains a real `source`, which it never had (the page
--     used the franchise type in its place). Website applications are
--     back-filled as 'Website'.
--
-- The forms reach the database only through the two functions below, like
-- the website's (website-applications.sql): no table is opened to anon.
--
-- Run after admission-leads.sql, franchise-leads.sql and
-- website-applications.sql. Safe to re-run.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Where a lead came from.
-- ---------------------------------------------------------------------
alter table public.admission_leads add column if not exists "utmSource"   text;
alter table public.admission_leads add column if not exists "utmMedium"   text;
alter table public.admission_leads add column if not exists "utmCampaign" text;
alter table public.admission_leads add column if not exists "utmContent"  text;
alter table public.admission_leads add column if not exists "utmTerm"     text;
-- fbclid / gclid: proof the visitor clicked a paid ad, even with no utm tags.
alter table public.admission_leads add column if not exists "adClickId"   text;
-- Which form took it: 'lead-form', 'website', or null for one typed in.
alter table public.admission_leads add column if not exists "captureForm" text;
alter table public.admission_leads add column if not exists "landingPage" text;

alter table public.franchise_leads add column if not exists source        text;
alter table public.franchise_leads add column if not exists "utmSource"   text;
alter table public.franchise_leads add column if not exists "utmMedium"   text;
alter table public.franchise_leads add column if not exists "utmCampaign" text;
alter table public.franchise_leads add column if not exists "utmContent"  text;
alter table public.franchise_leads add column if not exists "utmTerm"     text;
alter table public.franchise_leads add column if not exists "adClickId"   text;
alter table public.franchise_leads add column if not exists "captureForm" text;
alter table public.franchise_leads add column if not exists "landingPage" text;

create index if not exists "admission_leads_utmCampaign_idx" on public.admission_leads ("utmCampaign");
create index if not exists "franchise_leads_utmCampaign_idx" on public.franchise_leads ("utmCampaign");

-- Applications the website already sent.
update public.admission_leads set "captureForm" = 'website'
 where source = 'Website' and "captureForm" is null;
update public.franchise_leads set source = 'Website', "captureForm" = 'website'
 where source is null and remarks like 'Applied on the website%';


-- ---------------------------------------------------------------------
-- 2. The channel, in the words the office uses.
--
--    Ad platforms tag links inconsistently (fb, facebook, FB, meta, ig...),
--    and a breakdown that splits "facebook" from "Facebook" is useless.
-- ---------------------------------------------------------------------
create or replace function public.lead_channel(p_tracking jsonb)
returns text
language sql
immutable
as $$
  select case
    when lower(coalesce(p_tracking ->> 'utm_source', '')) in ('fb', 'facebook', 'meta', 'facebook.com', 'm.facebook.com')
      then 'Facebook Ads'
    when lower(coalesce(p_tracking ->> 'utm_source', '')) in ('ig', 'instagram', 'instagram.com')
      then 'Instagram Ads'
    when lower(coalesce(p_tracking ->> 'utm_source', '')) in ('google', 'gads', 'adwords', 'youtube')
      then 'Google Ads'
    when lower(coalesce(p_tracking ->> 'utm_source', '')) in ('wa', 'whatsapp')
      then 'WhatsApp'
    when public.clean_text(p_tracking ->> 'utm_source', 60) is not null
      then initcap(public.clean_text(p_tracking ->> 'utm_source', 60))
    when public.clean_text(p_tracking ->> 'fbclid', 300) is not null then 'Facebook Ads'
    when public.clean_text(p_tracking ->> 'gclid', 300) is not null then 'Google Ads'
    else 'Lead Form'
  end;
$$;


-- ---------------------------------------------------------------------
-- 3. A student's lead.
--
--    `p_branch_id` is optional: the head office's own link has no centre,
--    and its leads wait in the head office's list to be handed to one.
-- ---------------------------------------------------------------------
create or replace function public.submit_student_lead(
  p_name          text,
  p_phone         text,
  p_course        text  default null,
  p_city          text  default null,
  p_qualification text  default null,
  p_branch_id     text  default null,
  p_message       text  default null,
  p_tracking      jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_t      jsonb := coalesce(p_tracking, '{}'::jsonb);
  v_phone  text  := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  v_name   text  := public.clean_text(p_name, 120);
  v_org    text;
  v_branch text;
  v_centre text;
  v_id     text;
begin
  if v_name is null then
    raise exception 'INVALID: Please enter your name.';
  end if;
  if length(v_phone) <> 10 or v_phone !~ '^[6-9]' then
    raise exception 'INVALID: Please enter a valid 10-digit mobile number.';
  end if;

  if nullif(trim(coalesce(p_branch_id, '')), '') is not null then
    select "id", "organizationId", "name" into v_branch, v_org, v_centre
      from public.branches
     where "id" = p_branch_id and "deletedAt" is null and coalesce("isActive", true);
    -- A stale link to a closed centre still gives a lead, to the head office.
  end if;
  if v_org is null then
    v_org := public.website_organization();
  end if;

  -- The same person a moment ago: the first lead stands.
  select "id" into v_id
    from public.admission_leads
   where "phone" = v_phone
     and "branchId" is not distinct from v_branch
     and "createdAt" > now() - interval '10 minutes'
   order by "createdAt" desc
   limit 1;
  if v_id is not null then
    return jsonb_build_object('id', v_id, 'centre', v_centre, 'duplicate', true);
  end if;

  insert into public.admission_leads (
    "organizationId", "branchId", "studentName", "phone", "whatsapp", "qualification", "city",
    "courseInterested", "source", "status", "remarks",
    "utmSource", "utmMedium", "utmCampaign", "utmContent", "utmTerm", "adClickId",
    "captureForm", "landingPage"
  ) values (
    v_org, v_branch, v_name, v_phone, v_phone, public.clean_text(p_qualification, 120),
    public.clean_text(p_city, 120), public.clean_text(p_course, 160),
    public.lead_channel(v_t), 'New', public.clean_text(p_message, 800),
    public.clean_text(v_t ->> 'utm_source', 100), public.clean_text(v_t ->> 'utm_medium', 100),
    public.clean_text(v_t ->> 'utm_campaign', 160), public.clean_text(v_t ->> 'utm_content', 160),
    public.clean_text(v_t ->> 'utm_term', 160),
    public.clean_text(coalesce(v_t ->> 'fbclid', v_t ->> 'gclid'), 300),
    'lead-form', public.clean_text(v_t ->> 'page', 300)
  )
  returning "id" into v_id;

  insert into public.admission_lead_activities ("leadId", kind, status, note)
  values (v_id, 'Enquiry created', 'New',
          'Lead form' || coalesce(' — campaign: ' || public.clean_text(v_t ->> 'utm_campaign', 160), ''));

  return jsonb_build_object('id', v_id, 'centre', v_centre, 'duplicate', false);
end;
$$;

revoke all on function public.submit_student_lead(text, text, text, text, text, text, text, jsonb) from public;
grant execute on function public.submit_student_lead(text, text, text, text, text, text, text, jsonb) to anon, authenticated;


-- ---------------------------------------------------------------------
-- 4. A franchise lead.
-- ---------------------------------------------------------------------
create or replace function public.submit_franchise_lead(
  p_name       text,
  p_phone      text,
  p_email      text  default null,
  p_state      text  default null,
  p_district   text  default null,
  p_city       text  default null,
  p_investment text  default null,
  p_message    text  default null,
  p_tracking   jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_t     jsonb := coalesce(p_tracking, '{}'::jsonb);
  v_phone text  := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  v_name  text  := public.clean_text(p_name, 120);
  v_org   text  := public.website_organization();
  v_id    text;
  v_no    text;
begin
  if v_name is null then
    raise exception 'INVALID: Please enter your name.';
  end if;
  if length(v_phone) <> 10 or v_phone !~ '^[6-9]' then
    raise exception 'INVALID: Please enter a valid 10-digit mobile number.';
  end if;

  select "id", "leadNo" into v_id, v_no
    from public.franchise_leads
   where "phone" = v_phone and "createdAt" > now() - interval '10 minutes'
   order by "createdAt" desc
   limit 1;
  if v_id is not null then
    return jsonb_build_object('id', v_id, 'leadNo', v_no, 'duplicate', true);
  end if;

  v_no := 'FRL-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(md5(random()::text), 1, 4));
  insert into public.franchise_leads (
    "organizationId", "leadNo", "directorName", "phone", "whatsapp", "email", "state", "district",
    "city", "investmentBudget", "status", "remarks", source,
    "utmSource", "utmMedium", "utmCampaign", "utmContent", "utmTerm", "adClickId",
    "captureForm", "landingPage"
  ) values (
    v_org, v_no, v_name, v_phone, v_phone, public.clean_text(p_email, 120),
    public.clean_text(p_state, 80), public.clean_text(p_district, 80), public.clean_text(p_city, 80),
    public.clean_text(p_investment, 80), 'New Lead', public.clean_text(p_message, 800),
    public.lead_channel(v_t),
    public.clean_text(v_t ->> 'utm_source', 100), public.clean_text(v_t ->> 'utm_medium', 100),
    public.clean_text(v_t ->> 'utm_campaign', 160), public.clean_text(v_t ->> 'utm_content', 160),
    public.clean_text(v_t ->> 'utm_term', 160),
    public.clean_text(coalesce(v_t ->> 'fbclid', v_t ->> 'gclid'), 300),
    'lead-form', public.clean_text(v_t ->> 'page', 300)
  )
  returning "id" into v_id;

  insert into public.franchise_lead_activities ("leadId", kind, status, note)
  values (v_id, 'Lead created', 'New Lead',
          'Lead form' || coalesce(' — campaign: ' || public.clean_text(v_t ->> 'utm_campaign', 160), ''));

  return jsonb_build_object('id', v_id, 'leadNo', v_no, 'duplicate', false);
end;
$$;

revoke all on function public.submit_franchise_lead(text, text, text, text, text, text, text, text, jsonb) from public;
grant execute on function public.submit_franchise_lead(text, text, text, text, text, text, text, text, jsonb) to anon, authenticated;


-- ---------------------------------------------------------------------
-- 5. A Telecaller role for every organisation.
--
--    Head office staff are Organisation-wide logins narrowed under Access
--    Control (see AllUsers), so a telecaller is one too, opening only the two
--    lead pages. Whether a telecaller gets lead access at all is then a
--    switch on User Roles, or the ticks under Access Control.
-- ---------------------------------------------------------------------
insert into public.roles (id, "organizationId", name, description, "baseRole", modules, "isSystem")
select
  o.id || ':TELECALLER',
  o.id,
  'Telecaller',
  'Calls student and franchise leads and records the follow-ups.',
  'ORGANIZATION_ADMIN'::"SystemRole",
  array['/enquiry/admission-leads', '/branch/leads'],
  false
from public.organizations o
where not exists (
  select 1 from public.roles r
   where r."organizationId" = o.id and lower(r.name) = 'telecaller'
)
on conflict (id) do nothing;


notify pgrst, 'reload schema';

-- Check: the columns and functions are there.
select 'admission_leads.utmCampaign' as item,
       exists (select 1 from information_schema.columns
                where table_name = 'admission_leads' and column_name = 'utmCampaign') as ok
union all
select 'franchise_leads.source',
       exists (select 1 from information_schema.columns
                where table_name = 'franchise_leads' and column_name = 'source')
union all
select 'submit_student_lead', to_regprocedure('public.submit_student_lead(text,text,text,text,text,text,text,jsonb)') is not null
union all
select 'submit_franchise_lead', to_regprocedure('public.submit_franchise_lead(text,text,text,text,text,text,text,text,jsonb)') is not null;
