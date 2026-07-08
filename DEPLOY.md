Deploying to Render (recommended for full Node/Express apps)

1) Push to GitHub

- If you don't have a GitHub repo yet, create one and push your local project:

```bash
git init
git add .
git commit -m "Prepare repo for deployment"
git branch -M main
# create repo on GitHub and add remote, then:
git remote add origin https://github.com/<youruser>/eglise-vivante-kabuga.git
git push -u origin main
```

2) Create a Render account and connect your GitHub repo

- Sign up at https://render.com and connect your GitHub account.
- Click "New" → "Web Service" → select the `eglise-vivante-kabuga` repo and branch `main`.
- Set the build command to: `npm run build`
- Set the start command to: `npm start`
- Environment: `Node`
- Add environment variables (in Render dashboard or via `render.yaml`):
  - `NODE_ENV = production`
  - `ALLOW_JSON_FALLBACK = true` (optional for local JSON fallback)

3) Deploy and confirm

- Deploy the service and wait for build to finish.
- You will get a Render service URL like `eglise-vivante-kabuga.onrender.com`.

4) Register `eglisevivantekabuga.rw` (if you don't already own it)

- Use a registrar that supports `.rw` domains (e.g., Rwanda-based registrars or international registrars that sell .rw).
- After purchase, go to the DNS management panel for that domain.

5) Point your domain to Render

- For `www` subdomain (recommended): create a `CNAME` record:
  - Name: `www`
  - Value: `eglise-vivante-kabuga.onrender.com` (replace with your actual Render service URL)

- For the root/apex domain `eglisevivantekabuga.rw`: Render recommends using an `A` record or an ALIAS/ANAME if your registrar supports it. If Render provides static IPs, create `A` records pointing to those IPs. Example (replace with Render's provided IPs):
  - Name: `@`
  - Type: `A`
  - Value: `35.230.XXX.XXX`

- Alternatively, create a redirect from the apex to `www` and use the `www` CNAME.

6) Add custom domain in Render

- In your Render service settings, go to the "Custom Domains" section and add `eglisevivantekabuga.rw` and `www.eglisevivantekabuga.rw`.
- Render will verify DNS records and provision HTTPS automatically.

7) Verify

- After DNS propagation (minutes to a few hours), visit `https://eglisevivantekabuga.rw`.
- Confirm the site loads and SSL is active.

Notes & troubleshooting

- If your app requires MySQL in production, provision a managed MySQL database (Render offers managed DBs) and update `src/server/mysql-db.js` env vars.
- If you prefer a different host (Vercel/Netlify) for static-only deployment, you can deploy the `dist` build as static and host the API separately.

If you want, I can next:
- Create a GitHub repo and push the code (I will need a GitHub token or you can add me as a collaborator), then create the Render service (requires Render API token or account access).
- Or I can walk you through the exact clicks and copy/paste values step-by-step.
