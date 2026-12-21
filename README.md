# SafeVoice — Gender Violence and Kidnapping Alert App

A community safety app for Cameroon: people can sign up privately, report incidents, follow alerts near their area, and get support. Built for the INP3286 course (Conception and Development of Mobile Applications), Institut Universitaire Saint Jean.

**Team:** Kemdem Adrien · Elomba Elmine · Foudji Beldouce · Kana Erika

## What's in this repository

| Folder | What it is |
|---|---|
| `src/` | The mobile app (Expo SDK 58, React Native, TypeScript, Expo Router) |
| `backend/` | The API (Node.js + Express): accounts, email codes, roles |
| `assets/` | App icons and pictures |
| `firestore.rules` | Firestore security rules (pasted into the Firebase console) |

The app talks to the backend; the backend talks to **Firebase** (Authentication + Firestore) and **Brevo** (sends the verification emails). Secret keys live only on the backend, never in the app or in Git.

See [ARCHITECTURE.md](ARCHITECTURE.md) for what every folder and file does, where to put new code, and the branch workflow.

## Run it on your computer

You need **Node.js 22 or newer**, **Git**, and the **Expo Go** app on your phone. Your phone and computer must be on the **same Wi-Fi**.

### 1. Get the code

```bash
git clone https://github.com/Polo-G-Hacker/GenderViolenceApp.git
cd GenderViolenceApp
git checkout dev
npm install
cd backend && npm install && cd ..
```

### 2. Backend settings

```bash
cd backend
cp .env.example .env
```

Fill in `backend/.env` (every line is explained in `.env.example`). Ask a teammate **in person** for the Firebase service account key and the Brevo key: never send them on WhatsApp or commit them.

```bash
npm test               # 26 automated tests, no real Firebase needed
npm run check-firebase # checks the connection to Firebase
npm run dev            # starts the API and prints its addresses
```

### 3. App settings

From the project folder:

```bash
cp .env.local.example .env.local
```

Set `EXPO_PUBLIC_API_URL` to the backend address of your **Wi-Fi adapter** (printed by `npm run dev`), for example `http://192.168.1.141:4000`. Then:

```bash
npx expo start --clear
```

Scan the QR code with Expo Go.

### 4. Make an account admin

Sign up in the app first (normal flow, with the email code). Then, in `backend/`:

```bash
npm run set-role -- someone@example.com admin
```

The person signs out and signs in again to see the admin dashboard. Every change is recorded in the `auditLogs` collection.

## Working as a team

- Never commit to `master` or `dev` directly. Work on your own branch, made from `dev`.
- Keep your branch up to date: `git checkout dev && git pull`, then `git checkout your-branch && git merge dev`.
- When a feature works, open a **pull request into `dev`**; one teammate reviews it before merging.
- `dev` goes into `master` only when it has been tested.
- Before `git commit`, check `git status`: `.env`, `.env.local` and key files must never appear.
