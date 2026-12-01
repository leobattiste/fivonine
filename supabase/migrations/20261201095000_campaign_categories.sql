-- Expanded campaign taxonomy; preserve existing category identifiers.
insert into public.categories (slug,name_en,name_fr,name_ht,name_es,position,active) values
  ('agriculture','Agriculture','Agriculture','Agrikilti','Agricultura',1,true),
  ('arts-culture','Arts & Culture','Arts et culture','Atizay ak kilti','Arte y cultura',2,true),
  ('business','Business & Entrepreneurship','Entrepreneuriat et entreprises','Biznis ak antreprenarya','Negocios y emprendimiento',3,true),
  ('community','Community Development','Développement communautaire','Devlopman kominotè','Desarrollo comunitario',4,true),
  ('disability-accessibility','Disability & Accessibility','Handicap et accessibilité','Andikap ak aksè','Discapacidad y accesibilidad',5,true),
  ('disaster-relief','Disaster Relief','Aide en cas de catastrophe','Sekou pou katastwòf','Ayuda ante desastres',6,true),
  ('education','Education','Éducation','Edikasyon','Educación',7,true),
  ('employment','Employment','Emploi','Travay','Empleo',8,true),
  ('environment','Environment','Environnement','Anviwònman','Medio ambiente',9,true),
  ('family-children','Family & Children','Famille et enfants','Fanmi ak timoun','Familia e infancia',10,true),
  ('food','Food & Nutrition','Alimentation et nutrition','Manje ak nitrisyon','Alimentación y nutrición',11,true),
  ('funeral','Funeral & Memorial','Funérailles et commémoration','Antèman ak komemorasyon','Funerales y homenajes',12,true),
  ('housing','Housing','Logement','Lojman','Vivienda',13,true),
  ('immigration-relocation','Immigration & Relocation','Immigration et relogement','Imigrasyon ak demenajman','Inmigración y reubicación',14,true),
  ('legal-assistance','Legal Assistance','Aide juridique','Asistans legal','Asistencia legal',15,true),
  ('medical','Medical & Health','Médecine et santé','Swen medikal ak sante','Medicina y salud',16,true),
  ('mental-health','Mental Health','Santé mentale','Sante mantal','Salud mental',17,true),
  ('religious-spiritual','Religious & Spiritual','Religion et spiritualité','Relijyon ak espirityalite','Religión y espiritualidad',18,true),
  ('emergency','Safety & Emergency','Sécurité et urgence','Sekirite ak ijans','Seguridad y emergencias',19,true),
  ('sports-recreation','Sports & Recreation','Sports et loisirs','Espò ak lwazi','Deportes y recreación',20,true),
  ('technology','Technology','Technologie','Teknoloji','Tecnología',21,true),
  ('transportation','Transportation','Transport','Transpò','Transporte',22,true),
  ('water-sanitation','Water & Sanitation','Eau et assainissement','Dlo ak asenisman','Agua y saneamiento',23,true),
  ('other','Other','Autre','Lòt','Otros',24,true)
on conflict (slug) do update set name_en=excluded.name_en,name_fr=excluded.name_fr,name_ht=excluded.name_ht,name_es=excluded.name_es,position=excluded.position,active=true;
update public.campaigns set cause='other' where cause='personal';
update public.categories set active=false where slug not in ('agriculture','arts-culture','business','community','disability-accessibility','disaster-relief','education','employment','environment','family-children','food','funeral','housing','immigration-relocation','legal-assistance','medical','mental-health','religious-spiritual','emergency','sports-recreation','technology','transportation','water-sanitation','other');
