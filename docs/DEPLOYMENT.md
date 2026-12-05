# Deployment guide: Technoking ERP

This guide takes the ERP live on **Vercel** (website + server API) with a **dedicated Firebase project** for TECHNOKING ENGINEERS PVT. LTD.
It takes about 30 minutes. You need a Google account for Firebase and a Vercel account, which can be linked to GitHub.

---

## 1. Create the Firebase project (the separate database)

1. Go to <https://console.firebase.google.com> → **Add project**. Name it e.g. `technoking-engineers-erp`.
   Use a **new** project. Do not reuse the project of any other company or ERP.
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable.** Leave "Email link" off.
3. **Build → Firestore Database → Create database** → Production mode → location **asia-south1 (Mumbai)**.
4. **Build → Storage → Get started** → same location. Uploads (offer files, signatures, logos) are stored here.
   Storage may ask you to upgrade to the Blaze plan. The free allowance is usually enough for an office of this size.
5. **Project settings (gear) → General → Your apps → Web (`</>`)** → register app `technoking-erp`.
   Copy the six config values (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
6. **Project settings → Service accounts → Generate new private key.** This downloads a JSON file.
   Treat it like a password: don't email it, commit it or share it.

## 2. Fill in the environment variables

```bash
cp .env.example .env
```

| Variable | Where it comes from |
|---|---|
| `VITE_FIREBASE_*` (6 values) | Step 1.5 |
| `VITE_LOGIN_DOMAIN` | Keep `tepl-erp.app`. Never change it after users exist, or their logins will stop matching. |
| `VITE_COMPANY_ID` | Keep `technoking-engineers` |
| `FIREBASE_SERVICE_ACCOUNT` | The JSON from step 1.6, on one line, or base64: `base64 -w0 key.json` (macOS: `base64 -i key.json`) |
| `SETUP_KEY` | Any secret of 12+ characters, e.g. `openssl rand -base64 24`. You type it once on the setup screen. |

## 3. Deploy the security rules

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules,storage --project <your-project-id>
```

The rules make the database read/write only for signed-in, active users according to their role, and block the browser from
creating users or changing document counters. Deploy them again whenever `firestore.rules` changes.

## 4. Try it locally with the API

```bash
npm install
npx vercel dev          # serves the app and /api on http://localhost:3000
```

Open <http://localhost:3000/api/health>. It should return `"ok": true` and `"databaseMatches": true`.
Then open the app and fill in **Set up your ERP**: administrator name, username, password and the `SETUP_KEY`.

## 5. Deploy to Vercel

1. Push the project to a **private** GitHub repository (`.env` and service-account files are already in `.gitignore`).
2. <https://vercel.com/new> → import the repository. Vercel detects Vite. Build command `npm run build`, output `dist`.
3. **Settings → Environment Variables**: add every variable from your `.env` (Production and Preview).
4. Deploy. Visit `https://<your-app>.vercel.app/api/health` to confirm, then open the site and complete setup if you haven't already.
5. In Firebase **Authentication → Settings → Authorized domains**, add your Vercel domain and any custom domain.

To use your own domain (e.g. `erp.technokingengineers.com`), add it in Vercel → Settings → Domains, then add it to the Firebase authorized domains.

## 6. After go-live

1. Sign in as the administrator → **Admin → Company Profile**: address, GSTIN, PAN, bank details, logo, NABL TC no. and document number prefixes.
2. **Admin → User Rights**: review what Manager, Accounts and Employee can see and do.
3. **Admin → User**: create a login for each person and link it to their Employee record.
4. Add customers, operators, equipment and the other masters, then start with Material Inward.
5. Optional: remove `SETUP_KEY` from Vercel. Setup can't run again anyway once it has completed.

## Backups

Firestore → **Backups / Disaster recovery**: turn on daily scheduled backups (needs the Blaze plan), or export on demand:

```bash
gcloud firestore export gs://<your-bucket>/backups/$(date +%F) --project <your-project-id>
```

## Troubleshooting

| Message | Fix |
|---|---|
| "The server API is not running" | Locally, use `npx vercel dev`, not `npm run dev`. On Vercel, check that the `api/` folder was deployed. |
| "Server is not configured: FIREBASE_SERVICE_ACCOUNT …" | Add the service-account JSON to the environment variables and redeploy. |
| "…service account belongs to a different Firebase project" | `FIREBASE_SERVICE_ACCOUNT` and `VITE_FIREBASE_PROJECT_ID` are from different projects. Use the Technoking Engineers project for both. |
| "Wrong database" on the sign-in page | `.env` points at another company's Firebase project. Correct the `VITE_FIREBASE_*` values. |
| "The setup key is incorrect" | Type exactly the `SETUP_KEY` value set in Vercel. Redeploy after changing it. |
| "Missing or insufficient permissions" | Deploy `firestore.rules` (step 3), and check the user's role in Admin → User Rights. |
| A user forgot their password | Admin → User → key icon → set a new password. They are signed out of other devices. |
