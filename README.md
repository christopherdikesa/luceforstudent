# Luce

Dépose ton cours. Luce t'aide à le comprendre et à le retenir.

Cette première version contient la fondation : comptes, matières, pages de cours avec éditeur (sauvegarde locale immédiate puis synchronisation), liste de tâches et écran « Aujourd'hui ». Le tuteur IA, l'import de PDF et les flashcards viennent ensuite.

## Pile technique

Next.js 14 (App Router) · TypeScript · Tailwind · Supabase (Auth, PostgreSQL, Storage) · TipTap.
Il n'y a pas de backend séparé : la logique serveur passe par les Server Actions de Next.js.

## Mise en route

1. Créer un projet Supabase dédié à Luce.
2. Dans l'éditeur SQL de Supabase, exécuter dans l'ordre `supabase/migrations/0001_foundation.sql` puis `0002_ai.sql` et `0003_fix_ai.sql` (ou `supabase db push` avec la CLI).
3. Authentication > URL Configuration : mettre l'URL du site (`http://localhost:3000` en local, l'URL Vercel en production) dans « Site URL » et ajouter `<URL>/auth/callback` aux « Redirect URLs ».
4. Copier `.env.example` en `.env.local` et remplir les variables (clés Supabase, `DEEPSEEK_API_KEY`).
5. `npm install` puis `npm run dev`.

## Déploiement

Importer le dépôt dans Vercel, ajouter toutes les variables de `.env.example`, déployer. Mettre ensuite l'URL Vercel dans `NEXT_PUBLIC_SITE_URL` et dans les URL de redirection Supabase.

## Tuteur IA

Sélectionner un passage dans une page, puis choisir Expliquer, Simplifier, Résumer ou Corriger. La requête passe par `/api/ai` : la clé du fournisseur ne quitte jamais le serveur.

- `src/lib/ai/provider.ts` : interface commune. `deepseek.ts` : premier fournisseur. Pour en ajouter un, créer un fichier qui implémente `AIProvider` et un cas dans `src/lib/ai/index.ts` (variable `AI_PROVIDER`).
- Coûts : chaque appel est enregistré dans `ai_usage` (tokens, cache, coût estimé). Les tarifs se règlent par variables d'environnement.
- Limites : `AI_DAILY_LIMIT_PER_USER` demandes réussies par jour et par utilisateur, et `AI_MONTHLY_BUDGET_USD` pour tous les utilisateurs ensemble. Au-delà, le tuteur se met en pause. Une demande qui échoue n'est pas comptée.
- Si les réponses sont vides ou coupées avec un modèle à raisonnement, augmenter `AI_MAX_OUTPUT_TOKENS` ou choisir un modèle sans mode réflexion dans `DEEPSEEK_MODEL`.
- Confidentialité : l'API hébergée par DeepSeek traite les données depuis la Chine. N'envoyer que du texte de cours (jamais nom, email, établissement), le mentionner dans la politique de confidentialité, et prévoir un autre hébergeur du même modèle avant d'ouvrir le service à des mineurs ou à l'Europe.

## Sécurité

- Toutes les tables personnelles ont la Row Level Security : chaque utilisateur ne voit que ses lignes.
- Le bucket `documents` est privé, chaque utilisateur n'accède qu'au dossier `<son id>/`.
- Seules la clé `anon` et l'URL de Supabase sont utilisées côté navigateur. `SUPABASE_SERVICE_ROLE_KEY` sert uniquement au serveur, pour le quota IA. Ne jamais mettre une clé `service_role` ou une clé d'API IA dans une variable `NEXT_PUBLIC_*`.

## Prochaines étapes

1. Import de PDF : extraction du texte, découpage par chapitres, repérage des pages.
2. Tuteur avec citations de pages (recherche dans les documents de l'étudiant).
3. Flashcards et répétition espacée, puis calcul de la maîtrise par notion.
