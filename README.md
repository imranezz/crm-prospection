# CRM Prospection

Mini CRM pour suivre la prospection de créatrices : messages, relances, réponses, appels, signatures et refus.
Sans compte ni login, données partagées en temps réel entre tous les postes.

- **Espace prospection (user)** : *Aujourd'hui* (compteur X / 30, relances du jour et en retard, ajout rapide) et *Pipeline* (recherche, filtres, changement d'étape en 1 clic, fiche créatrice).
- **Espace direction (admin)** : récap du jour, semaine en cours vs précédente (totaux + taux), graphique par jour, verdict, motifs d'arrêt, dernières actions en direct.

Stack : Vite + React + TypeScript + Tailwind CSS v4 + supabase-js (Postgres + Realtime). Hébergement : Vercel (+ une fonction serveur pour l'IA).

## v1 / v2

Un sélecteur **v1 / v2** sur la page d'accueil choisit la version (v1 par défaut). Le choix est mémorisé dans le navigateur et partageable par l'URL : `?v=1` ou `?v=2`. Les deux versions utilisent la même base.

- **v1** : l'application exactement comme au tag `v1`. Les nouveautés sont masquées, aucune requête supplémentaire n'est faite.
- **v2** : tout est activé, avec un badge « Nouveautés » qui ouvre la liste des ajouts :
  - **Message IA dans la fiche** : premier contact, relance 1 ou relance 2, rédigé par `claude-haiku-5-5` à partir de la fiche et du prompt des Réglages. Le texte est modifiable, avec « Copier » et « Régénérer ». Limite de 20 générations par heure et par IP.
  - **Réglages partagés** (depuis Direction) : objectif messages/jour, délai avant relance, relances avant abandon, motifs d'arrêt, plateformes, prompt IA avec variables, « Réinitialiser par défaut » et « Tester ». Ils sont appliqués partout en temps réel.
  - **Confort** :
    - mode sombre (suit le système, mémorisé) ;
    - palette de commandes `⌘K` / `Ctrl+K` ;
    - aide des raccourcis avec `?` ;
    - export CSV du pipeline filtré ;
    - états vides et chargements soignés.

---

## Mise en ligne (≈ 10 min)

### 1. Créer la base Supabase

1. Aller sur <https://supabase.com> → **Start your project** (connexion GitHub possible).
2. **New project** : nom `crm-prospection`, mot de passe de base (généré, à garder), région **West EU (Paris)** → **Create new project**. Attendre ~1 min.
3. Menu de gauche **SQL Editor** → **New query** → coller tout le contenu de [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
   Résultat attendu : `Success. No rows returned`.
4. **New query** → coller [`supabase/seed.sql`](supabase/seed.sql) (une ligne : `select public.reset_demo();`) → **Run**.
   → 30 créatrices fictives sur les 14 derniers jours + leurs events.
5. Récupérer les clés : bouton **Connect** en haut de page (ou **Project Settings → API Keys**) :
   - **Project URL** : `https://xxxxxxxx.supabase.co`
   - **Clé publique** : `anon` `public` (onglet *Legacy API keys*) **ou** *Publishable key* (`sb_publishable_…`). Les deux fonctionnent.

6. **v2** : **New query** → coller [`supabase/v2.sql`](supabase/v2.sql) → **Run**.
   Il crée la table `settings` (réglages partagés, une seule ligne), la table `ia_usage` et la fonction `ia_quota()` (limite de 20 générations par heure et par IP). Il assouplit aussi les contraintes `plateforme` / `motif_arret` pour accepter les listes définies dans les Réglages.
   Le script est rejouable sans risque. Sans lui, la v1 fonctionne normalement et la v2 utilise les réglages par défaut, sans IA.

> Le Realtime est activé par le SQL (tables ajoutées à la publication `supabase_realtime`).
> Vérifiable dans **Database → Publications → supabase_realtime**.

### 2. Lancer en local (facultatif)

```bash
cp .env.example .env.local   # puis coller l'URL, la clé Supabase et ANTHROPIC_API_KEY
npm install
npm run dev                  # http://localhost:5173 (sert aussi /api/generate en local)
```

### 3. Déployer sur Vercel

**Option A — en ligne de commande (le plus rapide)**

```bash
npx vercel login                                   # connexion par le navigateur
npx vercel link --yes                              # crée le projet Vercel
npx vercel env add VITE_SUPABASE_URL production    # coller l'URL
npx vercel env add VITE_SUPABASE_ANON_KEY production   # coller la clé
npx vercel env add ANTHROPIC_API_KEY production    # v2 : clé de l'API Anthropic (jamais envoyée au navigateur)
npx vercel deploy --prod
```

**Option B — depuis le site Vercel**

1. Pousser ce dossier sur un dépôt GitHub.
2. <https://vercel.com/new> → importer le dépôt (preset **Vite** détecté automatiquement).
3. **Environment Variables** : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` et `ANTHROPIC_API_KEY` (v2).
4. **Deploy**.

> Partager l'URL **de production** (`https://<projet>.vercel.app`). Les URL de *preview* peuvent demander une connexion Vercel (Deployment Protection).
> Après un changement de variable d'environnement, il faut **redéployer** (Vite les intègre au build).

---

## Règles métier

| Règle | Implémentation |
| --- | --- |
| Ajout d'une créatrice | Étape `contactée`, event `message_envoye`, relance prévue à J+2 |
| À relancer | `contactée` et date de relance atteinte |
| Relance en retard | Date de relance dépassée (affichée en rouge) |
| « Relancé » (1 clic) | `nb_relances + 1`, event `relance`, prochaine relance à J+2 |
| Après 2 relances sans réponse | Proposition « Refusée · pas de réponse » en 1 clic |
| Changement d'étape | 1 event par étape franchie (contactée → appel prévu crée `reponse` + `appel_prevu`), pour garder des taux cohérents |
| Retour en arrière (correction) | Les events des étapes annulées sont retirés |
| Refusée | Choix obligatoire du motif (liste fixe + précision libre), event `refusee` |
| Annuler | Chaque action affiche un toast « Annuler » qui restaure l'état exact d'avant |
| Doublons | Même pseudo sur la même plateforme refusé (contrôle à la saisie + index unique en base) |

**Taux (7 derniers jours vs 7 précédents, calculés sur les events datés de la période)**

- Taux de réponse = réponses / messages (objectif 25 %)
- Taux d'appel = appels / réponses (objectif 35 %)
- Taux de signature = signatures / appels (objectif 35 %)
- Conversion globale = signatures / messages (objectif 3 %)

En v2, l'objectif de messages par jour, le délai avant relance (J+2) et le nombre de relances avant abandon (2) se règlent dans **Réglages**. En v1, ce sont les valeurs fixes ci-dessus.

**Verdict** : « La stratégie fonctionne » si toutes les étapes sont au-dessus de l'objectif, sinon « À ajuster : <étape la plus faible> » avec une piste d'action. Il est complété par la tendance vs la semaine précédente, le rythme d'envoi, le motif d'arrêt n°1, et une mise en garde si l'échantillon est faible.

## Saisie rapide

- `N` : ajouter une créatrice (focus automatique, `Entrée` valide, la modale reste ouverte pour enchaîner).
- Coller un lien de profil (Instagram, TikTok, X/Twitter, Reddit) remplit pseudo + plateforme + lien.
- Abonnés : `48200`, `48 200`, `48k`, `48,2k` ou `1,2M`.
- `/` : recherche dans le pipeline. `1`–`6` : choix du motif d'arrêt (`1`–`9` en v2).
- v2 : `⌘K` / `Ctrl+K` ouvre la palette de commandes (créatrices, pages, ajout, export CSV, thème). `?` affiche tous les raccourcis.

## Génération IA (v2)

```
Fiche → POST /api/generate { creatorId, type }   (ou { demo: true, type } pour « Tester »)
          │  fonction Vercel (api/generate.ts) : la clé ANTHROPIC_API_KEY reste côté serveur
          ├─ ia_quota(empreinte de l'IP, 20)    → « Limite atteinte… Réessaie dans N min. »
          ├─ lit la fiche + settings.prompt_ia   (Supabase)
          └─ claude-haiku-5-5                    → message court, contrôlé, renvoyé à la fiche
```

- **Prompt modifiable** (Réglages) : variables `{pseudo}`, `{plateforme}`, `{abonnés}`, `{étape}`, `{notes}`, `{relances}`. Vide, c'est le prompt par défaut.
- **Règles fixes du serveur**, placées dans le prompt système : le prompt modifiable ne peut pas les écraser.
  - Message court : 2 à 4 phrases, 350 caractères au maximum.
  - En français, ton de message privé naturel, 1 emoji au maximum.
  - Aucune promesse chiffrée.
  - Rien d'inventé hors de la fiche.
  - Ton professionnel.
- **Contrôle de la réponse** : un message trop long, vide ou contenant un chiffre de gain (%, €, « x2 »…) est régénéré une fois.
- **Anti-abus** : 20 générations par heure et par IP. L'IP n'est jamais stockée, seulement une empreinte HMAC. Une génération en échec n'est pas décomptée.

## Données de démo

`public.reset_demo()` vide les tables et recrée 30 créatrices fictives sur 14 jours, **avec des dates relatives au jour d'exécution** : la démo reste à jour quel que soit le jour où on l'ouvre.

Entonnoir : 30 messages → 9 réponses (30 %) → 4 appels (44 %) → 2 signées, le reste refusé avec des motifs variés, et 5 relances en retard le jour J.

Relancer la démo : `select public.reset_demo();` dans Supabase, ou le lien « Recharger les données de démo » en bas de l'écran Direction.

## Structure

```
supabase/schema.sql      tables, accès anon (RLS), Realtime, fonction reset_demo()
supabase/seed.sql        select public.reset_demo();
src/lib/rules.ts         étapes, motifs, relances, changement d'étape → events, saisie rapide
src/lib/stats.ts         compteurs par jour, semaine, taux, verdict, motifs
src/store.ts             état (zustand), chargement, Realtime, actions optimistes + annulation
src/pages/               Accueil · Aujourdhui · Pipeline · Direction · Reglages (v2)
src/components/          AjoutDialog · FicheCreatrice · RefusDialog · EtapeControl · GraphiqueJours · ui
                         v2 : GenerateurMessage · Palette · Aides (raccourcis, nouveautés)
src/lib/reglages.ts      v2 : réglages partagés (valeurs v1 par défaut, validation)
src/lib/partage.ts       v2 : partagé client / serveur (types de message, prompt par défaut, règles fixes)
src/lib/preferences.ts   v2 : version v1/v2, thème, mémorisation
src/lib/csv.ts           v2 : export CSV (séparateur « ; », UTF-8 avec BOM pour Excel)
api/generate.ts          v2 : fonction serveur Vercel → API Anthropic
supabase/v2.sql          v2 : tables settings + ia_usage, fonction ia_quota()
```

## Sécurité

Pas d'authentification, à la demande : la clé publique permet de lire et d'écrire les deux tables (policies RLS ouvertes au rôle `anon`).
Pour un usage réel, il faudrait ajouter Supabase Auth et restreindre les policies aux utilisateurs connectés.

En v2 :
- les réglages (`settings`) suivent la même règle : ils sont lisibles et modifiables avec la clé publique ;
- la clé Anthropic n'existe que côté serveur (variable Vercel, jamais préfixée `VITE_`) ;
- la table `ia_usage` n'est pas accessible avec la clé publique, seulement via les fonctions `ia_quota` / `ia_quota_rendre` ;
- la fonction serveur refuse les appels venant d'un autre site.
