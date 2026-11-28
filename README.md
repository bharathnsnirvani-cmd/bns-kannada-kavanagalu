# BNS Kannada Kavanagalu

**ನನ್ನ ಭಾವನೆಗಳು, ನನ್ನ ಪದಗಳು, ನನ್ನ ಕವನಗಳು.**  
*My emotions, my words, my poetry.*

A literary web archive for original Kannada poetry by **BNS (Bharath N S)**, built with React, TypeScript, Tailwind CSS, Framer Motion, Firebase Authentication, and Cloud Firestore.

## Features

- Public Kannada poetry library with individual poem pages, adjustable reading font sizes, favourites, copy, and share.
- Eight curated Kannada poetry categories, search, filtering, and featured highlights.
- Cinematic opening introduction and warm literary typography (`Noto Serif Kannada` and `Cormorant Garamond`).
- Protected Author Dashboard backed by Firebase Authentication (verified administrator email and UID enforcement) and Cloud Firestore.
- Complete poem management (drafts, publishing, editing, deletion with confirmation, featured status, and live preview).
- Offline JSON/CSV backup export and duplicate-safe JSON restore.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` (or `.env.production.local` before production builds) and fill in your Firebase Web App configuration values. Never commit `.env*` files or Firebase service-account JSON keys.
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## Deployment & Maintenance

See `PRODUCTION_CHECKLIST.md` for Firebase Hosting (Spark free plan) deployment steps, Authorized Domains setup, and offline backup instructions.
