# Prompts utilisés

Journal des principaux prompts donnés à Claude Code (Opus 5.5) pour construire le CRM.

---

## 1. Cahier des charges initial — 9 déc. 2026

> Tu vas m'aider à construire un mini CRM de prospection pour une agence OFM. C'est pour un test de recrutement : il doit être en ligne aujourd'hui, utilisable tout de suite et propre. Interface 100 % en français.
>
> **Contexte** — Une personne envoie ~30 messages par jour à des créatrices déjà installées pour leur proposer qu'on gère leur compte. Le CRM suit tout : messages, réponses, appels, signatures ou refus. Deux utilisateurs : la personne qui prospecte, et la direction qui veut un récap sans rien demander.
>
> **Contraintes obligatoires**
> - Vraie petite application web.
> - Hébergée gratuitement (Vercel). On clique sur le lien et ça s'ouvre, SANS création de compte ni login (2 boutons sur la page d'accueil, admin or user).
> - Tout se fait dans l'app : ajouter, changer un statut, noter.
> - Les données restent après rechargement ET sont partagées entre 2 ordinateurs → base Supabase, avec mise à jour en temps réel (Supabase Realtime).
> - Stack : Vite + React + TypeScript + Tailwind + supabase-js. Simple, pas de sur-ingénierie.
>
> **Modèle de données**
> Table `creators` : id, nom, pseudo, plateforme (Instagram / TikTok / Twitter / Reddit), lien du profil, nb d'abonnés, étape, date du 1er contact, date de dernière action, date de prochaine relance, nb de relances, motif d'arrêt, notes, created_at.
> Étapes : contactée → a répondu → appel prévu → signée / refusée.
> Motifs d'arrêt (liste fixe + champ libre) : pas de réponse, déjà en agence, commission trop élevée, pas intéressée, pas le bon moment, autre.
> Table `events` : id, creator_id, type (message_envoyé, relance, réponse, appel_prévu, signée, refusée), date. Chaque action crée un event : c'est ce qui alimente les récaps.
> Règle de relance : contactée sans réponse depuis 2 jours → à relancer. Après 2 relances sans réponse → proposer de passer en refusée, motif « pas de réponse ». Relance en retard = date de relance dépassée.
>
> **Écrans**
> 1. « Aujourd'hui » (écran d'accueil, pour la prospectrice) : bouton « + Ajouter une créatrice » → formulaire court (nom, pseudo, plateforme, lien, abonnés), ajout en moins de 30 s, touche Entrée validée, focus auto. Bloc « À relancer aujourd'hui » + relances en retard en rouge, avec un bouton « Relancé » en 1 clic. Compteur du jour : X / 30 messages envoyés.
> 2. « Pipeline » : liste ou kanban de toutes les créatrices, recherche + filtre par étape. Changer d'étape en 1 clic (boutons ou select). Passer en refusée ouvre le choix du motif d'arrêt.
> 3. « Direction » : récap du jour (messages envoyés, relances, réponses, appels, signatures, relances en retard). Vue semaine (7 derniers jours vs 7 précédents) : totaux ET taux — taux de réponse = réponses / messages, taux d'appel = appels / réponses, taux de signature = signatures / appels, conversion globale = signatures / messages. Un petit graphique par jour et un verdict lisible (« la stratégie fonctionne / à ajuster ») basé sur les taux. Répartition des motifs d'arrêt.
>
> Fiche créatrice (clic sur une ligne) : historique des events, notes, motif d'arrêt.
>
> **Données de démo** — Script de seed : 30 créatrices inventées (noms et pseudos crédibles, fictifs) étalées sur les 14 derniers jours, avec un entonnoir réaliste : ~30 % de réponses, ~40 % de ces réponses en appel, ~40 % des appels signés, le reste refusé avec des motifs variés, et quelques relances en retard aujourd'hui. Les events correspondants aussi, pour que les récaps soient remplis.
>
> **Design** — https://github.com/emilkowalski/skills
>
> **Méthode**
> - Commence par me proposer en 10 lignes l'arborescence et le schéma SQL, puis enchaîne sans attendre.
> - Donne-moi le SQL complet à coller dans Supabase (tables, accès lecture/écriture pour la clé anon puisqu'il n'y a pas de login, activation du realtime).
> - Guide-moi pas à pas pour ce que je dois faire à la main : créer le projet Supabase, récupérer l'URL et la clé anon, déployer sur Vercel avec les variables d'environnement.
> - À la fin, vérifie : ajout < 30 s, changement d'étape en 1 clic, données conservées au rechargement, sync entre 2 onglets.
> - Tiens un fichier PROMPTS.md où tu notes mes principaux prompts (je dois les rendre).

---

## 2. Vérification et mise en ligne — 9 déc. 2026

> sql et seed passé, co a vercel, cles dans env local, lance les 4 verifs puis deploy

---

## 3. Versionnage — 9 déc. 2026

> commit avec tag v1
