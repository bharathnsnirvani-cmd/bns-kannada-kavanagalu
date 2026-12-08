# 📖 BNS Kannada Kavanagalu

### ನನ್ನ ಭಾವನೆಗಳು, ನನ್ನ ಪದಗಳು, ನನ್ನ ಕವನಗಳು.

**BNS Kannada Kavanagalu** is a beautiful digital home for original Kannada poetry written by BNS (Bharath N S).

The platform brings emotions, memories, love, pain, loneliness, friendship and philosophical thoughts together through Kannada literature.

## 🌟 About the Project

This project aims to preserve and share original Kannada poems through an elegant, responsive and interactive poetry website.

Readers can explore poems, discover different categories and enjoy a comfortable digital reading experience.

## ✨ Features

### 📚 Poetry Library
- Browse published Kannada poems.
- Explore eight poetry categories.
- Search poems by title, English title or content.
- Sort poems by newest and oldest.
- Read individual poems through shareable links.

### ❤️ Reading Experience
- Elegant Kannada typography.
- Adjustable font sizes.
- Reading progress indicator.
- Favourite poems.
- Copy and share functionality.
- Smooth reading animations.

### ✍️ Author Dashboard
- Secure administrator authentication.
- Create, edit and delete poems.
- Save poems as drafts.
- Publish and unpublish poems.
- Feature favourite poems.
- Manage poetry categories.
- Search and filter poems.

### 💾 Backup and Data Protection
- JSON backup and restoration.
- CSV export.
- Duplicate detection.
- Safe restore with duplicate skipping.
- Firebase Firestore database integration.

### 🎨 Design
- Premium literary-inspired interface.
- Warm parchment and golden colour palette.
- Cinematic introduction.
- Smooth animations.
- Responsive mobile and desktop layouts.

## 🗂️ Poetry Categories

1. ಪ್ರೀತಿ – Love
2. ನೋವು – Pain
3. ನೆನಪುಗಳು – Memories
4. ಒಂಟಿತನ – Loneliness
5. ಜೀವನ – Life
6. ಸ್ನೇಹ – Friendship
7. ತತ್ವಚಿಂತನೆ – Philosophy
8. ಇತರೆ – Others

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React | Frontend |
| TypeScript | Type safety |
| Vite | Build tool |
| Firebase Authentication | Admin authentication |
| Cloud Firestore | Poetry database |
| CSS | Styling and animations |
| Firebase Hosting | Deployment |

## 🚀 Getting Started

### Prerequisites
- Node.js
- npm
- Git
- Firebase project

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/bns-kannada-kavanagalu.git
```

### 2. Open the project

```bash
cd bns-kannada-kavanagalu
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure Firebase

Create a `.env.production.local` or `.env.local` file in the project root with your own Firebase Web App configuration.

Required variables:

```env
VITE_FIREBASE_API_KEY=YOUR_API_KEY
VITE_FIREBASE_AUTH_DOMAIN=YOUR_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID=YOUR_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET=YOUR_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID=YOUR_SENDER_ID
VITE_FIREBASE_APP_ID=YOUR_APP_ID
VITE_FIREBASE_DATABASE_ID=(default)
VITE_ADMIN_EMAIL=YOUR_ADMIN_EMAIL
VITE_ADMIN_UID=YOUR_ADMIN_UID
```

Never commit environment files, passwords or Firebase service-account credentials.

### 5. Run the development server

```bash
npm run dev
```

### 6. Build for production

```bash
npm run lint
npm run build
```

## 🔐 Security

- Firebase Authentication protects administrator access.
- Firestore Security Rules protect unpublished poems.
- Public visitors can access published poetry.
- Administrative operations require authorized access.
- Private environment files must not be committed to GitHub.

## 🌍 Deployment

### Vercel (Frontend, Text Chat & Native WebSocket Live Voice)

The project deploys directly to Vercel without needing a separate external WebSocket server:

- `vercel.json` enables **Fluid Compute** (`"fluid": true`), sets `maxDuration: 300` on `api/live-voice.ts`, and rewrites non-API routes (`/((?!api/).*)`) to `/index.html` while keeping `/api/chat`, `/api/chat/health`, `/api/live-voice`, and `/api/live-voice/health` mapped to Vercel Functions.
- Configure `GEMINI_API_KEY` as a **server-side** environment variable in Vercel Project Settings (never prefix with `VITE_`).
- **Hobby Plan WebSocket Duration Limit:** Vercel Fluid Compute caps each native WebSocket Function connection on the **Hobby plan at 300 seconds (5 minutes)**. When a continuous voice session reaches 5 minutes, Vercel closes the function socket and BhavaSpandana automatically attempts to reconnect seamlessly while preserving your microphone stream and transcript. (Vercel Pro/Enterprise plans support higher `maxDuration` values.)
- `server.ts` remains available for local development (`npm run dev`) or optional standalone Node.js hosting (`npm start`), and `VITE_LIVE_VOICE_WS_URL` remains available as an optional override if you ever point Live Voice to another host.

### Firebase Hosting (Static Frontend)

For static Firebase Hosting deployment, configure Firebase CLI, select the correct Firebase project and run:

```bash
firebase deploy --only hosting
```

Deployment must be performed by the project owner after reviewing the configuration and security rules.

## 👨‍💻 Author

**BNS – Bharath N S**

Kannada Poetry Writer

*"Every poem carries an emotion, every word preserves a memory."*

## 📜 Project Vision

To create a permanent digital library for Kannada poetry where emotions become words and words become memories.

**BNS Kannada Kavanagalu – A world of emotions written in Kannada.**

---

© 2026 BNS Kannada Kavanagalu. All rights reserved.
