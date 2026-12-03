begin;
create table public.curator_profiles (
 slug text primary key check(slug ~ '^[a-z0-9-]{3,60}$'),
 name text not null check(length(name) between 2 and 120),
 bio jsonb not null check(jsonb_typeof(bio)='object' and length(coalesce(bio->>'en','')) between 1 and 2000),
 updated_at timestamptz not null default now()
);
create table public.external_campaigns (
 id uuid primary key default gen_random_uuid(),
 slug text unique not null check(slug ~ '^external-[a-z0-9-]{3,100}$'),
 curator_slug text not null references public.curator_profiles(slug),
 title jsonb not null check(jsonb_typeof(title)='object' and length(coalesce(title->>'en','')) between 4 and 160),
 summary jsonb not null check(jsonb_typeof(summary)='object' and length(coalesce(summary->>'en','')) between 20 and 3000),
 source_url text unique not null check(source_url ~ '^https://(gofundme\.com/f/|givebutter\.com/)[a-zA-Z0-9][a-zA-Z0-9/_-]*$'),
 organizer text not null check(length(organizer) between 2 and 160),
 category text not null references public.categories(slug),
 country_code text not null check(country_code ~ '^[A-Z]{2}$'),
 location text not null check(length(location) between 2 and 160),
 status text not null default 'draft' check(status in ('draft','published','archived')),
 source_checked_at timestamptz not null default now(), source_published_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index external_campaigns_status_created on public.external_campaigns(status,created_at desc);
alter table public.curator_profiles enable row level security;
alter table public.external_campaigns enable row level security;
revoke all on public.curator_profiles,public.external_campaigns from public,anon,authenticated;
grant select on public.curator_profiles,public.external_campaigns to anon,authenticated;
grant insert,update,delete on public.curator_profiles,public.external_campaigns to authenticated;
create policy curator_public on public.curator_profiles for select to anon,authenticated using(true);
create policy curator_admin on public.curator_profiles for all to authenticated using((select private.is_admin())) with check((select private.is_admin()));
create policy external_public on public.external_campaigns for select to anon,authenticated using(status='published');
create policy external_admin on public.external_campaigns for all to authenticated using((select private.is_admin())) with check((select private.is_admin()));

-- Invoker functions preserve RLS and record changes atomically in the existing private audit trail.
create function public.save_external_campaign(payload jsonb) returns uuid language plpgsql security invoker set search_path='' as $$
declare campaign_id uuid; me uuid := (select auth.uid());
begin
 if not coalesce(private.is_admin(),false) then raise exception 'Admin access required' using errcode='42501'; end if;
 if payload->>'id' is null then
  insert into public.external_campaigns(slug,curator_slug,title,summary,source_url,organizer,category,country_code,location,status,source_published_at)
  values(payload->>'slug','yonkoutmen',payload->'title',payload->'summary',payload->>'source_url',payload->>'organizer',payload->>'category',payload->>'country_code',payload->>'location',payload->>'status',nullif(payload->>'source_published_at','')::timestamptz) returning id into campaign_id;
 else
  update public.external_campaigns set title=payload->'title',summary=payload->'summary',source_url=payload->>'source_url',organizer=payload->>'organizer',category=payload->>'category',country_code=payload->>'country_code',location=payload->>'location',status=payload->>'status',source_published_at=nullif(payload->>'source_published_at','')::timestamptz,source_checked_at=now(),updated_at=now()
  where id=(payload->>'id')::uuid returning id into campaign_id;
  if campaign_id is null then raise exception 'Unknown external campaign'; end if;
 end if;
 insert into public.audit_log(actor_id,action,target_type,target_id,note) values(me,'external_campaign_saved','external_campaign',campaign_id::text,payload->>'status');
 return campaign_id;
end $$;
create function public.save_curator_profile(profile_name text,profile_bio jsonb) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not coalesce(private.is_admin(),false) then raise exception 'Admin access required' using errcode='42501'; end if;
 update public.curator_profiles set name=profile_name,bio=profile_bio,updated_at=now() where slug='yonkoutmen';
 insert into public.audit_log(actor_id,action,target_type,target_id,note) values((select auth.uid()),'curator_profile_saved','curator_profile','yonkoutmen','Public curator profile updated');
end $$;
revoke all on function public.save_external_campaign(jsonb), public.save_curator_profile(text,jsonb) from public,anon;
grant execute on function public.save_external_campaign(jsonb),public.save_curator_profile(text,jsonb) to authenticated;

-- Original summaries of public campaigns; donations stay on the original platforms.
insert into public.curator_profiles(slug,name,bio) values('yonkoutmen','Yonkoutmen','{"en": "Connecting supporters with public campaigns helping Haitians worldwide. We curate these listings; the original organizers receive donations through their original platforms.", "fr": "Nous relions les donateurs à des campagnes publiques aidant les Haïtiens dans le monde. Les organisateurs d’origine reçoivent les dons sur leurs plateformes.", "ht": "Nou mete moun k ap sipòte yo an kontak ak kanpay piblik ki ede Ayisyen toupatou. Òganizatè orijinal yo resevwa don yo sou platfòm orijinal yo.", "es": "Conectamos a quienes apoyan con campañas públicas para haitianos en todo el mundo. Los organizadores originales reciben las donaciones en sus plataformas."}'::jsonb);
insert into public.external_campaigns(id,slug,curator_slug,title,summary,organizer,category,country_code,location,source_url,status,source_checked_at,source_published_at,created_at) values('eee00000-0000-4000-8000-000000000001','external-haiti-family-support','yonkoutmen','{"en": "Support for Families Affected by Haiti and Crisis"}'::jsonb,'{"en": "Choupa and Kelsey are raising support for relatives affected by violence in Haiti and immigration-related hardship in the United States. The campaign seeks help with their families’ basic needs.", "fr": "Choupa et Kelsey collectent des fonds pour des proches touchés par la violence en Haïti et les difficultés migratoires aux États-Unis, afin de couvrir leurs besoins essentiels.", "ht": "Choupa ak Kelsey ap chèche èd pou fanmi yo ki afekte pa vyolans ann Ayiti ak difikilte imigrasyon Ozetazini. Kanpay la vize ede ak bezwen esansyèl yo.", "es": "Choupa y Kelsey buscan apoyo para familiares afectados por la violencia en Haití y dificultades migratorias en Estados Unidos. La campaña ayuda a cubrir necesidades básicas."}'::jsonb,'Choupa Charlemagne and Kelsey Charlemagne','emergency','HT','Haiti and United States','https://gofundme.com/f/support-for-families-affected-by-haiti-and-crisis','published','2026-12-03T00:00:00Z','2026-08-27T00:00:00Z','2026-12-03T00:00:00Z');
insert into public.external_campaigns(id,slug,curator_slug,title,summary,organizer,category,country_code,location,source_url,status,source_checked_at,source_published_at,created_at) values('eee00000-0000-4000-8000-000000000002','external-haitian-family-stability','yonkoutmen','{"en": "Help a Hard-Working Haitian Family Stay Afloat"}'::jsonb,'{"en": "Dianthia is organizing support for a Haitian family in the United States after a loss of household income. The campaign focuses on everyday family expenses while preserving the beneficiaries’ anonymity.", "fr": "Dianthia organise un soutien pour une famille haïtienne aux États-Unis après une perte de revenus. La campagne vise les dépenses quotidiennes tout en préservant l’anonymat des bénéficiaires.", "ht": "Dianthia ap òganize sipò pou yon fanmi ayisyen Ozetazini apre yon pèt revni. Kanpay la ede ak depans chak jou, pandan idantite moun k ap jwenn èd yo rete prive.", "es": "Dianthia organiza apoyo para una familia haitiana en Estados Unidos tras perder ingresos. La campaña busca cubrir gastos cotidianos y mantiene el anonimato de los beneficiarios."}'::jsonb,'Dianthia Jean-Jacques','family-children','US','United States','https://gofundme.com/f/help-a-hardworking-haitian-family-stay-afloat','published','2026-12-03T00:00:00Z','2026-08-27T00:00:00Z','2026-12-03T00:00:00Z');
insert into public.external_campaigns(id,slug,curator_slug,title,summary,organizer,category,country_code,location,source_url,status,source_checked_at,source_published_at,created_at) values('eee00000-0000-4000-8000-000000000003','external-haitian-documentation-support','yonkoutmen','{"en": "Documentation Support for Haitian Families"}'::jsonb,'{"en": "Edlin is raising funds for passport applications for Haitian households in the Dominican Republic. The campaign describes documentation as a step toward greater stability and access to essential services.", "fr": "Edlin collecte des fonds pour des demandes de passeport de foyers haïtiens en République dominicaine. Ces documents peuvent faciliter la stabilité et l’accès aux services essentiels.", "ht": "Edlin ap ranmase lajan pou demann paspò fanmi ayisyen nan Repiblik Dominikèn. Kanpay la prezante dokiman sa yo kòm yon etap pou plis estabilite ak aksè nan sèvis esansyèl.", "es": "Edlin recauda fondos para solicitudes de pasaporte de hogares haitianos en República Dominicana. La documentación busca facilitar la estabilidad y el acceso a servicios esenciales."}'::jsonb,'Edlin Veras','immigration-relocation','DO','Dominican Republic','https://gofundme.com/f/documentation-support-for-haitian-families','published','2026-12-03T00:00:00Z','2026-10-12T00:00:00Z','2026-12-03T00:00:00Z');
insert into public.external_campaigns(id,slug,curator_slug,title,summary,organizer,category,country_code,location,source_url,status,source_checked_at,source_published_at,created_at) values('eee00000-0000-4000-8000-000000000004','external-konbit-haiti-christmas-camp','yonkoutmen','{"en": "Konbit Haiti Christmas Camp 2026"}'::jsonb,'{"en": "KONBIT HAITI is raising support for its 2026 Christmas camp for children in Haiti. Donations are collected through the organization’s original Givebutter campaign.", "fr": "KONBIT HAITI collecte des fonds pour son camp de Noël 2026 destiné aux enfants en Haïti. Les dons passent par sa campagne Givebutter d’origine.", "ht": "KONBIT HAITI ap chèche sipò pou kan Nwèl 2026 li pou timoun ann Ayiti. Don yo fèt atravè kanpay orijinal òganizasyon an sou Givebutter.", "es": "KONBIT HAITI busca apoyo para su campamento navideño de 2026 para niños en Haití. Las donaciones se realizan en su campaña original de Givebutter."}'::jsonb,'KONBIT HAITI','family-children','HT','Haiti','https://givebutter.com/khcamp','published','2026-12-03T00:00:00Z',null,'2026-12-03T00:00:00Z');
commit;
