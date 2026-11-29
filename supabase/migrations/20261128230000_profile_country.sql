-- Profile location: country first, then department (Haiti) / state (US) / city.
alter table public.profiles
  add column if not exists country_code text check (country_code ~ '^[A-Z]{2}$');
-- Existing profiles with a Haiti department are in Haiti.
update public.profiles set country_code = 'HT'
 where country_code is null and department is not null and department <> 'Diaspora';
