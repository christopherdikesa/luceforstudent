# Luce

Dépose ton cours. Luce t'aide à le comprendre et à le retenir.

Luce aide les élèves et étudiants à comprendre leurs cours, s'entraîner et mémoriser.

## Pile technique

Next.js · TypeScript · Tailwind · Supabase (Auth, PostgreSQL, Storage) · TipTap.

## Mise en route

1. Créer un projet Supabase dédié à Luce.
2. Dans l'éditeur SQL de Supabase, exécuter les migrations dans l'ordre.
3. Configurer les URL de redirection Supabase pour localhost et le domaine de production.
4. Copier `.env.example` en `.env.local` et renseigner les variables Supabase et OpenRouter.
5. Installer les dépendances avec `npm install`, puis lancer `npm run dev`.

## Déploiement

Importer le dépôt dans Vercel et ajouter les variables de `.env.example`. Après configuration des variables, redéployer l'application.

## Tuteur IA

Sélectionner un passage dans une page, puis choisir Expliquer, Simplifier, Résumer, Corriger ou créer une carte de révision. La requête passe par `/api/ai` : la clé du fournisseur ne quitte jamais le serveur.

- `src/lib/ai/provider.ts` : interface commune des fournisseurs.
- `src/lib/ai/deepseek.ts` : adaptateur OpenRouter (nom de fichier conservé pour éviter un changement de chemin inutile).
- `src/lib/ai/index.ts` : sélection du fournisseur et estimation des coûts.
- `AI_PROVIDER=openrouter` active OpenRouter.
- `OPENROUTER_MODEL=openrouter/free` laisse OpenRouter sélectionner un modèle gratuit compatible. Un modèle précis peut être configuré avec son identifiant OpenRouter, par exemple une variante terminant par `:free`.

### Limites du gratuit

Le routeur gratuit peut choisir des modèles différents d'un appel à l'autre. La latence, la qualité et la disponibilité varient. Les modèles gratuits sont soumis à des quotas OpenRouter ; le quota peut évoluer. Le quota applicatif Luce reste indépendant et est configuré avec `AI_DAILY_LIMIT_PER_USER`.

Les requêtes HTTP en échec enregistrent maintenant le statut et le corps d'erreur OpenRouter dans les logs serveur (sans journaliser la clé API). Cela permet d'identifier la raison exacte d'un nouveau 400, 401, 402 ou 429.

## Sécurité

- Les clés d'API sont des secrets serveur : ne jamais utiliser de variable `NEXT_PUBLIC_*` pour OpenRouter.
- Les tables personnelles utilisent Row Level Security.
- `SUPABASE_SERVICE_ROLE_KEY` reste exclusivement côté serveur.
- Les extraits de cours transmis au tuteur sont envoyés à OpenRouter et au fournisseur du modèle sélectionné. Informer clairement les utilisateurs dans la politique de confidentialité et éviter d'envoyer des données personnelles inutiles.
