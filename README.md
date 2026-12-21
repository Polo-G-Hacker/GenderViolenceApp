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

Follow **[SETUP.md](SETUP.md)**: it explains, step by step, how to install the tools, get the code and the secret keys, start the backend and the app on your phone, create your account and **make it admin**, and what to do when something goes wrong.

Short version, once everything is set up:

```bash
cd backend && npm run dev        # window 1: the API (prints your Wi-Fi address)
npx expo start                   # window 2: the app (scan the QR code with Expo Go)
```

Make an account admin (after signing up in the app), from `backend/`:

```bash
npm run set-role -- someone@example.com admin
```

## Working as a team

- Never commit to `master` or `dev` directly. Work on your own branch, made from `dev`.
- Keep your branch up to date: `git checkout dev && git pull`, then `git checkout your-branch && git merge dev`.
- When a feature works, open a **pull request into `dev`**; one teammate reviews it before merging.
- `dev` goes into `master` only when it has been tested.
- Before `git commit`, check `git status`: `.env`, `.env.local` and key files must never appear.
