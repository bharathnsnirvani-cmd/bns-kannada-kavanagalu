# Production Readiness & Launch Checklist — BNS Kannada Kavanagalu

This project is configured to run on **free-tier services** (Firebase Spark plan + static SPA hosting) with no paid APIs or paid billing required.

## 1. Environment Variables (When Deploying Externally)

Set these **public Firebase Web App** client variables in your hosting provider (never add Firebase Admin SDK service account keys or private credentials):

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=bns-kannada-kavanagalu.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=bns-kannada-kavanagalu
VITE_FIREBASE_STORAGE_BUCKET=bns-kannada-kavanagalu.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_DATABASE_ID=(default)
VITE_ADMIN_EMAIL=bharathnsnirvani@gmail.com
VITE_ADMIN_UID=faSR19hN7qR7LzOyIC4sK5dIHm43
```

## 2. Firebase Console Pre-Launch Verification

1. **Authorized Domains:** Open *Firebase Console → Authentication → Settings → Authorized domains* and add your final production domain (e.g., `bns-kannada-kavanagalu.web.app` or your custom domain).
2. **Email Verification:** Confirm `bharathnsnirvani@gmail.com` shows as verified in *Authentication → Users*.
3. **Firestore Security Rules:** Confirm your deployed Firestore Security Rules enforce:
   - Public read access on published poems only (`published == true`).
   - Private drafts blocked from unauthenticated reads.
   - Admin write access restricted strictly to your verified administrator UID (`faSR19hN7qR7LzOyIC4sK5dIHm43`) and email (`bharathnsnirvani@gmail.com`).
   - Client writes to `adminProfiles` remain locked down so visitors can never assign themselves the admin role.
4. **Spark Plan (Free Tier):** Keep billing on the free Spark plan—no upgrade is required for Authentication, Cloud Firestore, or Firebase Hosting within free-tier quotas.

## 3. Build & Free-Tier Hosting Commands (When You Are Ready to Deploy)

Run locally before publishing:

```bash
npm run lint
npm run build
```

The production static bundle is generated in `dist/` and works with:
- **Firebase Hosting (Free Spark Tier):** `firebase.json` is already configured with SPA fallback rewrites (`** -> /index.html`), security headers, and immutable asset caching.
- **Vercel / Netlify / Cloudflare Pages:** Build command `npm run build`, output directory `dist`, SPA rewrite `/* -> /index.html`.

## 4. Ongoing Data Protection Routine

- Use **Author Dashboard → Backup & Export** regularly to download both JSON and CSV backups of your poems and categories.
- Store periodic JSON backups in GitHub or Google Drive so your lifelong Kannada literary archive always has offline copies in addition to Cloud Firestore.
- When restoring a JSON backup, keep the default **Skip duplicates (safe default)** option selected unless you intentionally want to overwrite existing poems.
