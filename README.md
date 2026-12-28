# BeautyBook

Plateforme Next.js de réservation pour salons de beauté.

## Prérequis

- Node.js 20 ou supérieur
- npm

## Installation locale

```bash
npm install
cp .env.example .env
npm run db:migrate
npm run db:seed
npm run dev
```

Ouvrez http://localhost:3000.

## Variables d’environnement

- `DATABASE_URL` : URL SQLite locale ou PostgreSQL en production.
- `SESSION_SECRET` : secret aléatoire utilisé pour signer les cookies de session.
- `GEMINI_API_KEY` : clé API Google AI Studio pour l’assistant BeautyBook.
- `GEMINI_MODEL` : modèle Gemini utilisé, avec `gemini-3.5-flash-lite` par défaut.

Générez un secret avec :

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

## Base de données

```bash
npm run db:migrate       # créer/appliquer une migration en développement
npm run db:migrate:deploy # appliquer les migrations en production
npm run db:seed          # charger les données de démonstration
npm run db:studio        # ouvrir Prisma Studio
```

Les migrations se trouvent dans `prisma/migrations`.

## Vérifications

```bash
npm test
npm run lint
npm run build
```
