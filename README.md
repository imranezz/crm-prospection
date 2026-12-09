# CRM Prospection

Mini CRM pour suivre la prospection de créatrices : messages, relances, réponses, appels, signatures et refus.
Sans compte ni login, données partagées en temps réel entre tous les postes.

- **Espace prospection (user)** : *Aujourd'hui* (compteur X / 30, relances du jour et en retard, ajout rapide) et *Pipeline* (recherche, filtres, changement d'étape en 1 clic, fiche créatrice).
- **Espace direction (admin)** : récap du jour, semaine en cours vs précédente (totaux + taux), graphique par jour, verdict, motifs d'arrêt, dernières actions en direct.

Stack : Vite + React + TypeScript + Tailwind CSS v4 + supabase-js (Postgres + Realtime). Hébergement : Vercel.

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

> Le Realtime est activé par le SQL (tables ajoutées à la publication `supabase_realtime`).
> Vérifiable dans **Database → Publications → supabase_realtime**.

### 2. Lancer en local (facultatif)

```bash
cp .env.example .env.local   # puis coller l'URL et la clé
npm install
npm run dev                  # http://localhost:5173
```

### 3. Déployer sur Vercel

**Option A — en ligne de commande (le plus rapide)**

```bash
npx vercel login                                   # connexion par le navigateur
npx vercel link --yes                              # crée le projet Vercel
npx vercel env add VITE_SUPABASE_URL production    # coller l'URL
npx vercel env add VITE_SUPABASE_ANON_KEY production   # coller la clé
npx vercel deploy --prod
```

**Option B — depuis le site Vercel**

1. Pousser ce dossier sur un dépôt GitHub.
2. <https://vercel.com/new> → importer le dépôt (preset **Vite** détecté automatiquement).
3. **Environment Variables** : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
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

**Verdict** : « La stratégie fonctionne » si toutes les étapes sont au-dessus de l'objectif, sinon « À ajuster : <étape la plus faible> » avec une piste d'action. Il est complété par la tendance vs la semaine précédente, le rythme d'envoi, le motif d'arrêt n°1, et une mise en garde si l'échantillon est faible.

## Saisie rapide

- `N` : ajouter une créatrice (focus automatique, `Entrée` valide, la modale reste ouverte pour enchaîner).
- Coller un lien de profil (Instagram, TikTok, X/Twitter, Reddit) remplit pseudo + plateforme + lien.
- Abonnés : `48200`, `48 200`, `48k`, `48,2k` ou `1,2M`.
- `/` : recherche dans le pipeline. `1`–`6` : choix du motif d'arrêt.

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
src/pages/               Accueil · Aujourdhui · Pipeline · Direction
src/components/          AjoutDialog · FicheCreatrice · RefusDialog · EtapeControl · GraphiqueJours · ui
```

## Sécurité

Pas d'authentification, à la demande : la clé publique permet de lire et d'écrire les deux tables (policies RLS ouvertes au rôle `anon`).
Pour un usage réel, il faudrait ajouter Supabase Auth et restreindre les policies aux utilisateurs connectés.
