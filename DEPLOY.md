# Deploying TrapScan to Render

## What's in this folder

```
trapscan/
  server.js          ← Express backend — calls Anthropic, serves the frontend
  package.json
  render.yaml        ← Render deploy config (auto-detected)
  .gitignore
  .env.example       ← Copy to .env for local dev
  public/
    index.html       ← The TrapScan frontend
```

---

## Step 1 — Test locally first (optional but recommended)

```bash
cd trapscan
cp .env.example .env
# Open .env and paste your Anthropic API key
npm install
node server.js
# Visit http://localhost:3000
```

---

## Step 2 — Push to GitHub

1. Create a new repo at https://github.com/new (name it `trapscan`, make it private or public)
2. In your terminal, inside the `trapscan` folder:

```bash
git init
git add .
git commit -m "Initial TrapScan deploy"
git remote add origin https://github.com/YOUR_USERNAME/trapscan.git
git push -u origin main
```

---

## Step 3 — Deploy on Render

1. Go to https://render.com and sign in (or create a free account)
2. Click **New → Web Service**
3. Connect your GitHub account and select the `trapscan` repo
4. Render will auto-detect `render.yaml` — confirm the settings:
   - **Build command:** `npm install`
   - **Start command:** `npm start`
   - **Instance type:** Free
5. Click **Advanced** → **Add Environment Variable**:
   - Key: `ANTHROPIC_API_KEY`
   - Value: your key from https://console.anthropic.com/settings/keys
6. Click **Create Web Service**

Render will build and deploy. In ~2 minutes your site is live at:
`https://trapscan.onrender.com` (or similar — Render shows the URL in the dashboard)

---

## Step 4 — Every future update

```bash
git add .
git commit -m "your change"
git push
```

Render auto-deploys on every push to `main`.

---

## Notes

- **Free tier caveat:** Render's free web services spin down after 15 minutes of inactivity. The first request after idle takes ~30 seconds to wake up. Upgrade to the $7/month "Starter" plan to stay always-on.
- **API costs:** Each scan uses claude-sonnet-4-6. Typical contract (~2,000 words) costs ~$0.01–0.03. Monitor usage at https://console.anthropic.com/usage
- **No data stored:** The server never writes contract text to disk — it streams straight to Anthropic and returns the result.
