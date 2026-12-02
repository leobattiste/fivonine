begin;
alter table public.campaigns drop constraint campaigns_gallery_check;
alter table public.campaigns add constraint campaigns_gallery_check check (cardinality(gallery) <= 10);
commit;
