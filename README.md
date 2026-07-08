<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/4fb9f913-8bfd-4509-b805-8e0ff421a118

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Deployment

Quick steps to build and run in production:

- Install dependencies:

   ```bash
   npm install
   ```

- Set environment variables (see `.env.example`). Important: set `NODE_ENV=production` and a secure `JWT_SECRET`.

Important MySQL note:

- The app expects a reachable MySQL database in production. Configure `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` in your environment (see `.env.example`).
- During startup the server will attempt to connect to MySQL. In development the app falls back to a local JSON dataset when the DB is unreachable. In production (`NODE_ENV=production`) the server will fail to start if it cannot reach MySQL — this prevents accidental use of the fallback dataset in a hosted environment.


- Build the client and bundle the server:

   ```bash
   npm run build
   ```

- Start the bundled server:

   ```bash
   npm start
   ```

For platform providers (Heroku / Render), use the provided `Procfile` or configure the build command to run `npm run build` and start with `npm start`.

## Local MySQL with Docker

If you don't have a remote MySQL ready for production testing, you can run a local MySQL with Docker:

1. Create a `.env` file (or set env vars) matching `.env.example` and set `DB_ROOT_PASSWORD`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`.

Note: For local debugging you can allow the app to continue running in `NODE_ENV=production` using the JSON fallback by setting `ALLOW_JSON_FALLBACK=true` in your environment. This is not recommended for real hosting — prefer a reachable MySQL in production.

2. Start MySQL with Docker Compose:

```bash
docker compose up -d db
```

3. Wait for the DB to be healthy, then run migrations and build the app:

```bash
npm run build
npm start
```

This sets up a local MySQL you can use for testing before moving to a managed DB in production.
