-- ============================================================================
--  CRM Prospection — schéma Supabase
--  À coller dans : Supabase > SQL Editor > New query > Run
--  Ré-exécutable sans risque : ne supprime aucune donnée.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------
create table if not exists public.creators (
  id                  uuid primary key default gen_random_uuid(),
  nom                 text not null default '',
  pseudo              text not null,
  plateforme          text not null
                      check (plateforme in ('Instagram', 'TikTok', 'Twitter', 'Reddit')),
  lien                text,
  abonnes             integer check (abonnes >= 0),
  etape               text not null default 'contactee'
                      check (etape in ('contactee', 'a_repondu', 'appel_prevu', 'signee', 'refusee')),
  premier_contact_at  timestamptz not null default now(),
  derniere_action_at  timestamptz not null default now(),
  prochaine_relance   date,
  nb_relances         integer not null default 0 check (nb_relances >= 0),
  motif_arret         text
                      check (motif_arret in ('pas_de_reponse', 'deja_en_agence', 'commission_trop_elevee',
                                             'pas_interessee', 'pas_le_bon_moment', 'autre')),
  motif_detail        text,
  notes               text not null default '',
  created_at          timestamptz not null default now()
);

-- Une même créatrice ne peut pas être ajoutée deux fois sur la même plateforme.
create unique index if not exists creators_plateforme_pseudo_key
  on public.creators (plateforme, lower(pseudo));

create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  creator_id  uuid not null references public.creators (id) on delete cascade,
  type        text not null
              check (type in ('message_envoye', 'relance', 'reponse', 'appel_prevu', 'signee', 'refusee')),
  date        timestamptz not null default now()
);

create index if not exists events_creator_id_idx on public.events (creator_id);
create index if not exists events_date_idx on public.events (date);

-- ---------------------------------------------------------------------------
-- 2. Accès sans login : lecture + écriture pour la clé anon
-- ---------------------------------------------------------------------------
alter table public.creators enable row level security;
alter table public.events   enable row level security;

drop policy if exists "acces_libre_creators" on public.creators;
create policy "acces_libre_creators" on public.creators
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "acces_libre_events" on public.events;
create policy "acces_libre_events" on public.events
  for all to anon, authenticated using (true) with check (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.creators, public.events to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Temps réel : diffuser les changements des deux tables
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'creators') then
    alter publication supabase_realtime add table public.creators;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'events') then
    alter publication supabase_realtime add table public.events;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Données de démo : public.reset_demo()
--    Vide les tables puis crée 30 créatrices fictives étalées sur les 14 derniers
--    jours, avec tous leurs events. Les dates sont relatives au jour d'exécution
--    (heure de Paris) : la démo reste « fraîche » quel que soit le jour.
--
--    Codage des events (colonne ev) : <code><jours avant aujourd'hui>@<heure>
--      m = message_envoye   r = relance   p = reponse (réponse)
--      a = appel_prevu      s = signee    x = refusee
--    Exemple : 'm13@10:12 p12@19:05' = message il y a 13 jours à 10h12,
--              réponse il y a 12 jours à 19h05.
--    L'étape, le nb de relances, les dates de 1er contact / dernière action et la
--    prochaine relance (dernier contact + 2 jours) sont déduits des events.
-- ---------------------------------------------------------------------------
create or replace function public.reset_demo()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  jour date := (now() at time zone 'Europe/Paris')::date;
begin
  delete from public.events   where id is not null;
  delete from public.creators where id is not null;

  with spec (nom, pseudo, plateforme, abonnes, motif, notes, ev) as (
    values
      -- ---- Ont répondu (9 / 30) ----------------------------------------------
      ('Léa Marchand',    'lea.marchand',   'Instagram',  84300, null::text,
        'Signée. Démarrage de la gestion lundi, veut garder la main sur ses stories.',
        'm13@10:12 p12@19:05 a10@11:30 s8@16:20'),
      ('Inès Bouaziz',    'ines.bzz',       'TikTok',    212000, 'deja_en_agence',
        'Sous contrat avec une autre agence jusqu''en juin. À recontacter à ce moment-là.',
        'm12@11:47 p11@09:20 x11@09:25'),
      ('Manon Lefèvre',   'manon.lfv',      'Instagram',  56900, 'commission_trop_elevee',
        'Trouve 50 % trop élevé, serait ouverte à 35 %.',
        'm11@14:03 p10@20:15 a9@18:00 x7@12:10'),
      ('Chloé Garnier',   'chloegrnr',      'Twitter',    31800, 'pas_interessee',
        'Préfère rester indépendante.',
        'm10@10:31 r8@10:05 p7@21:40 x7@21:45'),
      ('Jade Morel',      'jademorel_',     'Reddit',     47600, null,
        'Très motivée, veut développer Reddit + Twitter en priorité.',
        'm8@15:22 p7@12:48 a5@17:00 s3@11:15'),
      ('Sarah Benali',    'sarahbnl',       'TikTok',    128000, 'commission_trop_elevee',
        'Compare avec deux autres agences, la moins chère est à 30 %.',
        'm6@09:58 p5@13:30 x4@10:05'),
      ('Camille Roux',    'camille.rx',     'Instagram',  73400, null,
        'Appel visio calé. Préparer 2-3 exemples de résultats chiffrés.',
        'm5@11:10 r3@10:40 p2@18:25 a0@09:30'),
      ('Eva Lambert',     'eva.lmbrt',      'Instagram',  39200, 'pas_le_bon_moment',
        'Déménagement en cours, pas avant février.',
        'm3@16:45 p2@10:10 x2@10:20'),
      ('Zoé Perrin',      'zoe.prn',        'TikTok',     96700, null,
        'A répondu « pourquoi pas », demande nos conditions.',
        'm1@14:20 p0@08:50'),
      -- ---- Sans réponse (21 / 30) --------------------------------------------
      ('Anaïs Fontaine',  'anais_ftn',      'Twitter',    22400, 'pas_de_reponse', null,
        'm13@15:40 r11@10:00 r9@10:30 x7@11:00'),
      ('Laura Mercier',   'laura.mrcr',     'Instagram',  61500, 'pas_de_reponse', null,
        'm13@17:05 r11@10:15 r9@10:45 x6@09:40'),
      ('Mélissa Dupuis',  'mel_dps',        'Reddit',     18900, 'pas_de_reponse', null,
        'm12@09:30 r10@09:50 r8@11:20 x6@09:45'),
      ('Clara Fabre',     'clara.fbr',      'TikTok',    143000, 'pas_de_reponse', 'Message vu, aucune réponse.',
        'm12@16:18 r10@14:30 r8@15:05 x5@10:15'),
      ('Océane Vidal',    'oceane.vdl',     'Instagram',  35700, 'pas_de_reponse', null,
        'm11@10:44 r9@09:35 r7@10:10 x5@10:20'),
      ('Margaux Henry',   'margaux_hnr',    'Twitter',    27300, 'pas_de_reponse', null,
        'm10@15:55 r8@11:40 r6@09:20 x4@10:30'),
      ('Julie Caron',     'julie.crn',      'Instagram',  44100, 'pas_de_reponse', null,
        'm9@10:05 r7@09:15 r5@10:40 x3@09:55'),
      ('Lina Haddad',     'lina.hdd',       'TikTok',    187000, null, 'Très active en story, peut-être noyée sous les messages.',
        'm9@14:32 r7@14:00 r5@15:10'),
      ('Alice Moulin',    'alice_mln',      'Reddit',     15800, 'pas_de_reponse', null,
        'm8@11:12 r6@10:25 r4@11:30 x2@09:40'),
      ('Nina Chevalier',  'nina.chvl',      'Instagram',  52800, null, null,
        'm7@10:20 r5@09:30 r3@10:00'),
      ('Emma Robin',      'emmarbn_',       'Twitter',    29600, null, null,
        'm7@16:40 r5@15:20'),
      ('Pauline Giraud',  'pauline.grd',    'Instagram',  68900, null, 'Contenu lifestyle, très bon engagement.',
        'm6@14:15 r4@10:35 r2@11:05'),
      ('Maëlys Blanc',    'maelys.blc',     'TikTok',    239000, null, null,
        'm6@17:30 r4@16:10'),
      ('Romane Gauthier', 'romane.gth',     'Instagram',  41300, null, null,
        'm5@15:02 r3@14:20 r1@10:50'),
      ('Agathe Perret',   'agathe_prt',     'Twitter',    19700, null, null,
        'm4@10:48 r2@09:40'),
      ('Louise Brun',     'louise_brn',     'Reddit',     24500, null, null,
        'm4@16:25 r2@15:30 r0@09:15'),
      ('Justine Roche',   'justine.rch',    'Instagram',  57200, null, null,
        'm3@11:35'),
      ('Charlotte Masson','charlotte.msn',  'TikTok',    112000, null, null,
        'm2@10:02'),
      ('Elisa Barbier',   'elisa.brb',      'Instagram',  33900, null, null,
        'm2@15:48 r0@09:40'),
      ('Mathilde Arnaud', 'mathilde.arnd',  'Instagram',  46800, null, null,
        'm0@09:05'),
      ('Victoria Leroy',  'victoria.lry',   'TikTok',    158000, null, 'Profil repéré via les tendances TikTok.',
        'm0@09:55')
  ),
  toks as (
    select s.pseudo,
           left(t.tok, 1) as code,
           least(
             ((jour - split_part(substr(t.tok, 2), '@', 1)::int) + split_part(t.tok, '@', 2)::time)
               at time zone 'Europe/Paris',
             now() - interval '2 minutes'   -- jamais dans le futur, même tôt le matin
           ) as ts
    from spec s
    cross join lateral regexp_split_to_table(s.ev, '\s+') as t(tok)
  ),
  agg as (
    select pseudo,
           min(ts) filter (where code = 'm')          as premier,
           max(ts)                                     as derniere,
           max(ts) filter (where code in ('m', 'r'))   as dernier_contact,
           count(*) filter (where code = 'r')::int     as nb_r,
           case
             when bool_or(code = 'x') then 'refusee'
             when bool_or(code = 's') then 'signee'
             when bool_or(code = 'a') then 'appel_prevu'
             when bool_or(code = 'p') then 'a_repondu'
             else 'contactee'
           end as etape
    from toks
    group by pseudo
  ),
  ins as (
    insert into public.creators
      (nom, pseudo, plateforme, lien, abonnes, etape, premier_contact_at, derniere_action_at,
       prochaine_relance, nb_relances, motif_arret, notes, created_at)
    select s.nom, s.pseudo, s.plateforme,
           case s.plateforme
             when 'Instagram' then 'https://www.instagram.com/' || s.pseudo
             when 'TikTok'    then 'https://www.tiktok.com/@' || s.pseudo
             when 'Twitter'   then 'https://x.com/' || s.pseudo
             when 'Reddit'    then 'https://www.reddit.com/user/' || s.pseudo
           end,
           s.abonnes, a.etape, a.premier, a.derniere,
           case when a.etape = 'contactee'
                then (a.dernier_contact at time zone 'Europe/Paris')::date + 2 end,
           a.nb_r, s.motif, coalesce(s.notes, ''), a.premier
    from spec s
    join agg a using (pseudo)
    returning id, pseudo
  )
  insert into public.events (creator_id, type, date)
  select ins.id,
         case t.code
           when 'm' then 'message_envoye'
           when 'r' then 'relance'
           when 'p' then 'reponse'
           when 'a' then 'appel_prevu'
           when 's' then 'signee'
           when 'x' then 'refusee'
         end,
         t.ts
  from toks t
  join ins using (pseudo);
end;
$$;

revoke all on function public.reset_demo() from public;
grant execute on function public.reset_demo() to anon, authenticated;
