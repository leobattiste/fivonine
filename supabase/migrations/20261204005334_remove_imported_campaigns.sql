begin;
-- Remove only the four listings introduced by the cancelled import.
delete from public.external_campaigns
where curator_slug='yonkoutmen' and (id,slug) in (
 ('eee00000-0000-4000-8000-000000000001'::uuid,'external-haiti-family-support'),
 ('eee00000-0000-4000-8000-000000000002'::uuid,'external-haitian-family-stability'),
 ('eee00000-0000-4000-8000-000000000003'::uuid,'external-haitian-documentation-support'),
 ('eee00000-0000-4000-8000-000000000004'::uuid,'external-konbit-haiti-christmas-camp')
);
delete from public.curator_profiles
where slug='yonkoutmen' and not exists (
 select 1 from public.external_campaigns where curator_slug='yonkoutmen'
);
commit;
