-- ============================================================================
--  CRM Prospection — migration v2
--  À coller dans : Supabase > SQL Editor > New query > Run (après schema.sql).
--  Ré-exécutable sans risque : ne supprime aucune donnée existante.
--
--  1. Plateformes et motifs d'arrêt deviennent configurables (Réglages).
--  2. Table `settings` : une seule ligne, lue par l'app et par /api/generate.
--  3. Anti-abus de la génération IA : 20 générations / heure / IP.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Listes configurables : on remplace les listes figées par un contrôle de forme
-- ---------------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select con.conname
    from pg_constraint con
    where con.conrelid = 'public.creators'::regclass
      and con.contype = 'c'
      and (pg_get_constraintdef(con.oid) ilike '%plateforme%in%' or pg_get_constraintdef(con.oid) ilike '%motif_arret%in%'
           or pg_get_constraintdef(con.oid) ilike '%plateforme%any%' or pg_get_constraintdef(con.oid) ilike '%motif_arret%any%')
  loop
    execute format('alter table public.creators drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.creators drop constraint if exists creators_plateforme_format;
alter table public.creators add constraint creators_plateforme_format
  check (char_length(btrim(plateforme)) between 1 and 30);

alter table public.creators drop constraint if exists creators_motif_format;
alter table public.creators add constraint creators_motif_format
  check (motif_arret is null or motif_arret ~ '^[a-z0-9_]{1,40}$');

-- ---------------------------------------------------------------------------
-- 2. Réglages (une seule ligne, id = 1)
-- ---------------------------------------------------------------------------
create table if not exists public.settings (
  id                   smallint primary key default 1 check (id = 1),
  objectif_jour        integer not null default 30 check (objectif_jour between 1 and 500),
  delai_relance_jours  integer not null default 2  check (delai_relance_jours between 1 and 30),
  max_relances         integer not null default 2  check (max_relances between 0 and 10),
  motifs               jsonb   not null default '[
    {"cle": "pas_de_reponse",         "label": "Pas de réponse"},
    {"cle": "deja_en_agence",         "label": "Déjà en agence"},
    {"cle": "commission_trop_elevee", "label": "Commission trop élevée"},
    {"cle": "pas_interessee",         "label": "Pas intéressée"},
    {"cle": "pas_le_bon_moment",      "label": "Pas le bon moment"},
    {"cle": "autre",                  "label": "Autre"}
  ]'::jsonb check (jsonb_typeof(motifs) = 'array' and jsonb_array_length(motifs) between 2 and 30),
  plateformes          jsonb   not null default '["Instagram", "TikTok", "Twitter", "Reddit"]'::jsonb
                       check (jsonb_typeof(plateformes) = 'array' and jsonb_array_length(plateformes) between 1 and 20),
  -- Vide = prompt par défaut de l'application.
  prompt_ia            text    not null default '' check (char_length(prompt_ia) <= 4000),
  updated_at           timestamptz not null default now()
);

insert into public.settings (id) values (1) on conflict (id) do nothing;

create or replace function public.settings_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings
  for each row execute function public.settings_touch();

alter table public.settings enable row level security;

drop policy if exists "reglages_lecture" on public.settings;
create policy "reglages_lecture" on public.settings
  for select to anon, authenticated using (true);

drop policy if exists "reglages_modification" on public.settings;
create policy "reglages_modification" on public.settings
  for update to anon, authenticated using (id = 1) with check (id = 1);

grant select, update on public.settings to anon, authenticated;

-- Temps réel : un changement de réglage est appliqué partout sans recharger.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'settings'
  ) then
    alter publication supabase_realtime add table public.settings;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Anti-abus IA : 20 générations max par heure et par IP
--    L'IP n'est jamais stockée : le serveur envoie une empreinte HMAC.
--    Table sans policy = illisible pour anon ; accès uniquement via ia_quota().
-- ---------------------------------------------------------------------------
create table if not exists public.ia_usage (
  id          bigint generated always as identity primary key,
  empreinte   text not null,
  created_at  timestamptz not null default now()
);

create index if not exists ia_usage_empreinte_date_idx on public.ia_usage (empreinte, created_at desc);

alter table public.ia_usage enable row level security;
revoke all on public.ia_usage from anon, authenticated;

-- Réserve une génération si le quota le permet (atomique, sans course entre requêtes).
create or replace function public.ia_quota(p_empreinte text, p_max integer default 20)
returns table (autorise boolean, restant integer, reessai_secondes integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max     integer := least(greatest(coalesce(p_max, 20), 1), 20);  -- plafond non contournable
  v_n       integer;
  v_premier timestamptz;
begin
  if p_empreinte is null or p_empreinte !~ '^[a-f0-9]{32,64}$' then
    raise exception 'empreinte invalide';
  end if;

  perform pg_advisory_xact_lock(hashtext('ia_quota:' || p_empreinte));
  delete from ia_usage where created_at < now() - interval '2 hours';

  select count(*), min(created_at) into v_n, v_premier
  from ia_usage
  where empreinte = p_empreinte and created_at > now() - interval '1 hour';

  if v_n >= v_max then
    return query select false, 0,
      greatest(1, ceil(extract(epoch from (v_premier + interval '1 hour' - now()))))::integer;
  else
    insert into ia_usage (empreinte) values (p_empreinte);
    return query select true, v_max - v_n - 1, 0;
  end if;
end $$;

-- Rend la génération réservée quand l'appel IA a échoué côté serveur (rien n'a été produit).
create or replace function public.ia_quota_rendre(p_empreinte text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from ia_usage
  where id = (
    select id from ia_usage
    where empreinte = p_empreinte and created_at > now() - interval '2 minutes'
    order by created_at desc
    limit 1
  );
$$;

revoke all on function public.ia_quota(text, integer) from public;
revoke all on function public.ia_quota_rendre(text) from public;
grant execute on function public.ia_quota(text, integer) to anon, authenticated;
grant execute on function public.ia_quota_rendre(text) to anon, authenticated;
