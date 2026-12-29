# Run SafeVoice on your computer — step by step

Follow these steps in order the first time. Afterwards, only [Part 7 (every day)](#part-7--every-day) is needed.

**Time needed:** about 30 minutes the first time.
**Commands:** type them in **Git Bash** (on Windows) unless it says otherwise.

| Part | What you do |
|---|---|
| [1](#part-1--install-the-tools) | Install the tools (once) |
| [2](#part-2--get-the-code) | Get the code |
| [3](#part-3--get-the-secrets-from-a-teammate) | Get the secret keys from a teammate |
| [4](#part-4--set-up-and-start-the-backend) | Set up and start the backend |
| [5](#part-5--set-up-and-start-the-app) | Set up and start the app on your phone |
| [6](#part-6--create-your-account-and-make-it-admin) | Create your account and make it **admin** |
| [7](#part-7--every-day) | What to do every day |
| [8](#part-8--if-something-goes-wrong) | If something goes wrong |

> **You only work on screens and don't want to run the backend?** Do Parts 1, 2 and 5, and use the backend of a teammate on the **same Wi-Fi** (see [Part 5, step 1](#step-1--choose-which-backend-the-app-will-use)).

---

## Part 1 — Install the tools

Do this once per computer.

1. **Git** (with Git Bash): <https://git-scm.com/downloads>
2. **Node.js 22 or newer** (choose the **LTS** version): <https://nodejs.org>
3. **VS Code**: <https://code.visualstudio.com>
4. On your **phone**: the **Expo Go** app (Play Store / App Store).

Check, in a **new** Git Bash window:

```bash
git --version
node -v      # must print v22 or higher
npm -v
```

Optional but recommended: make Git open commit messages in VS Code instead of Vim:

```bash
git config --global core.editor "code --wait"
git config --global user.name "Your Name"
git config --global user.email "your-github-email@example.com"
```

---

## Part 2 — Get the code

Go to the folder where you keep your projects, then:

```bash
git clone https://github.com/Polo-G-Hacker/GenderViolenceApp.git
cd GenderViolenceApp
git checkout dev
git pull origin dev
```

Create **your own branch** from `dev` (never work directly on `dev` or `master`):

```bash
git checkout -b your-name
git push -u origin your-name
```

Install the libraries for the app **and** for the backend:

```bash
npm install
cd backend
npm install
cd ..
```

This takes a few minutes. Warnings like `deprecated` or `vulnerabilities` are normal. **Never run `npm audit fix --force`**: it breaks the Expo versions.

---

## Part 3 — Get the secrets from a teammate

The backend needs secret keys. They are **never** on GitHub. Ask a teammate who already runs the backend, **in person or by USB** — never by WhatsApp or email.

| You need | What it is |
|---|---|
| `firebase-service-account.json` | The Firebase admin key (a file) |
| `OTP_SECRET` | A long random text used to protect the email codes. **Everyone must use the same one.** |
| `BREVO_API_KEY` | The key that sends emails (starts with `xkeysib-`) |
| `FIREBASE_WEB_API_KEY` | The `apiKey` value of the Firebase config (not secret, but needed) |
| `BREVO_SENDER_EMAIL` | `safevoice57@gmail.com` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | The Cloudinary account that keeps photos and videos. Without them everything else works |

**Where to keep the key file:** in a folder **outside** the project, for example:

```bash
mkdir -p ~/Documents/safevoice-secrets
```

Put `firebase-service-account.json` in that folder. **Never** put it inside `GenderViolenceApp/`.

> You're a teammate with **Editor** access to the Firebase project? You can also make your own key: Firebase console → ⚙️ Project settings → **Service accounts** → **Generate new private key**.

---

## Part 4 — Set up and start the backend

### Step 1 — Create `backend/.env`

From the `GenderViolenceApp` folder:

```bash
cd backend
cp .env.example .env
```

Get the **full path** of your key file (keep the quotes):

```bash
cygpath -m ~/"Documents/safevoice-secrets/firebase-service-account.json"
```

It prints something like `C:/Users/YourName/Documents/safevoice-secrets/firebase-service-account.json`. Copy it.

Open the settings file:

```bash
notepad .env
```

Fill it in like this (your own values, **no quotes, no spaces around `=`**):

```
PORT=4000
FIREBASE_SERVICE_ACCOUNT_PATH=C:/Users/YourName/Documents/safevoice-secrets/firebase-service-account.json
OTP_SECRET=the-long-text-your-teammate-gave-you
FIREBASE_WEB_API_KEY=AIza...
BREVO_API_KEY=xkeysib-...
BREVO_SENDER_EMAIL=safevoice57@gmail.com
BREVO_SENDER_NAME=SafeVoice
SUPPORT_EMAIL=safevoice57@gmail.com
EMAIL_LOGO_URL=https://raw.githubusercontent.com/Polo-G-Hacker/GenderViolenceApp/dev/backend/assets/email/safevoice-logo.png
CLOUDINARY_CLOUD_NAME=the-cloud-name
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=the-secret-your-teammate-gave-you
```

Save and close. Check Git ignores it — `.env` must **not** appear in:

```bash
git status
```

### Step 2 — Check everything works

Still in `backend/`:

```bash
npm test
```

✅ Expected at the end: `# fail 0` (these tests use a fake Firebase: no real data, no real emails).

```bash
npm run check-firebase
```

✅ Expected:

```
Firestore OK. Last check saved at 2026-...
Authentication OK. Accounts so far: ...
```

The two `deprecated` warnings printed by Google's library are normal.

### Step 3 — Start the backend

```bash
npm run dev
```

✅ Expected (your addresses will be different):

```
SafeVoice API running on http://localhost:4000
  http://172.27.16.1:4000   [vEthernet (WSL)]
  http://192.168.1.57:4000   [Wi-Fi]
  Use the address of your Wi-Fi adapter in the app's .env.local
```

**Keep this window open** while you use the app. Note the address marked **`[Wi-Fi]`** (or `WLAN`): your phone will use it. Ignore `vEthernet`, `VMware`, `VirtualBox` addresses — they are virtual adapters.

**Windows Firewall** may ask whether to allow Node.js: tick **Private networks** and click **Allow**.

### Step 4 — Let Brevo accept emails from your computer

Brevo blocks emails sent from an internet address it doesn't know. The first time your backend sends a code, it may fail with **"unrecognised IP address"** (see [Part 8](#part-8--if-something-goes-wrong)). Ask the person who has access to the Brevo account (`safevoice57@gmail.com`) to either:

- click the **"authorise this IP"** link in the email Brevo sends to `safevoice57@gmail.com`, or
- add your IP in **Brevo → Settings → Security → Authorised IPs**.

(The team may have turned IP blocking off during development; then there's nothing to do.)

---

## Part 5 — Set up and start the app

### Step 1 — Choose which backend the app will use

- **Your own backend** (Part 4): use **your** `[Wi-Fi]` address.
- **A teammate's backend**: be on the **same Wi-Fi** as them and use **their** `[Wi-Fi]` address.

**Test it from your phone first:** open Chrome on the phone and go to `http://THE-ADDRESS:4000/health` (e.g. `http://192.168.1.57:4000/health`). You must see `{"ok":true}`. If not, see [Part 8](#part-8--if-something-goes-wrong).

### Step 2 — Create `.env.local`

From the `GenderViolenceApp` folder (not `backend/`):

```bash
cp .env.local.example .env.local
notepad .env.local
```

Set the address from step 1 (with `http://` and `:4000`):

```
EXPO_PUBLIC_API_URL=http://192.168.1.57:4000
```

Save. `.env.local` is ignored by Git: every teammate has their own.

### Step 3 — Start the app

In a **second** Git Bash window (the backend keeps running in the first):

```bash
npx expo start --clear
```

Scan the QR code with **Expo Go** (Android) or the **Camera** app (iPhone). The phone must be on the same Wi-Fi as the computer. If it can't connect, stop with `Ctrl + C` and run `npx expo start --tunnel`.

✅ The app opens on the **Welcome** screen.

> After you change `.env.local`, always restart with `npx expo start --clear` — Expo reads it only when it starts.

### Step 4 — Check the code compiles (optional)

In a third window, once the QR code is shown:

```bash
npx tsc --noEmit
```

✅ Expected: no output (no errors).

---

## Part 6 — Create your account and make it admin

### Step 1 — Sign up in the app (normal flow)

1. **Welcome → Create account.**
2. Use **your own email** (one you can open) and **your own phone number**. Choose a strong password (8+ characters, letters and numbers) — **your** password, nobody else needs to know it.
3. Tap **Sign up** → you receive a **6-digit code** by email (check **spam** too).
4. Enter the code → you land on **Sign in** → sign in.
5. ✅ You see the **user** area (tabs Home · Chat · Profile).

### Step 2 — Make your account admin

In Git Bash, in the **`backend`** folder (the backend doesn't need to be running for this, but `backend/.env` must be filled in):

```bash
cd backend
npm run set-role -- your.email@gmail.com admin
```

✅ Expected:

```
your.email@gmail.com: user -> admin
Ask them to sign out and sign in again in the app.
```

This works from **any** computer: it talks directly to Firebase with the key file. It also writes an entry in the `auditLogs` collection, so every admin can see who changed which role.

### Step 3 — Sign out and sign in again

In the app: **Profile → Log out**, then **Sign in** with the same email and password.

✅ You now see the **admin** area (tabs Home · Users · Posts · Profile · Logs), and your profile shows the **Administrator** badge.

> The new role only arrives with a **fresh sign-in**. If you still see the user area, you didn't sign out and back in.

### Undo: turn an admin back into a normal user

```bash
npm run set-role -- your.email@gmail.com user
```

Then sign out and in again.

### Making the 4 team admins

Each team member signs up **in the app** with their own email and password (Step 1). Then **one person** runs `set-role` for each email. Nobody ever shares a password.

---

## Part 7 — Every day

**1. Get your teammates' latest work:**

```bash
git checkout dev
git pull origin dev
git checkout your-name
git merge dev
npm install
cd backend && npm install && cd ..
```

(`npm install` is only needed when someone added a library, but it's harmless to run.)

**2. Start everything** — two Git Bash windows:

```bash
# window 1
cd backend
npm run dev
```

```bash
# window 2 (GenderViolenceApp folder)
npx expo start
```

If your Wi-Fi address changed (another network, router restarted), update `.env.local` and use `npx expo start --clear`.

**3. Save your work:**

```bash
git status                 # .env, .env.local and key files must NOT appear
git add -A
git commit -m "feat(posts): short description of what you did"
git push
```

When a feature works, open a **pull request into `dev`** on GitHub (base: `dev` ← compare: your branch). See `ARCHITECTURE.md`, section 12.

---

## Part 8 — If something goes wrong

### In the app

| You see | Cause | Fix |
|---|---|---|
| *"The app is not connected to the server (EXPO_PUBLIC_API_URL is missing)."* | No `.env.local`, or Expo started before you created it | Do Part 5, step 2, then `npx expo start --clear` |
| *"We can't reach SafeVoice right now. Check your connection and try again."* | The phone can't reach the backend | Is the backend running? Does `http://ADDRESS:4000/health` open in the **phone's** Chrome? Right address (`[Wi-Fi]`, not `vEthernet`)? Same Wi-Fi? Firewall (below)? |
| Sign up works but **no email arrives** | Brevo refused it, or it went to spam | Check **spam**. Look at the backend window for `[EMAIL_FAILED]` and the reason — usually the IP block (below). The user can tap **Resend** later |
| Still in the **user** area after `set-role` | The role arrives only with a new sign-in | Log out, sign in again |
| Red screen mentioning **Analytics** / `getElementsByTagName` | Firebase sample code was pasted into `src/constants/firebase-config.ts` | That file must only contain `export const firebaseConfig = { ... }` — no `import`, no `getAnalytics`, no `measurementId` |
| Old picture or old screen after a change | Expo's cache | `npx expo start --clear` |

### In the backend window

| You see | Cause | Fix |
|---|---|---|
| `Missing SOMETHING. Add it to backend/.env (see .env.example).` | A line is empty or misspelled in `backend/.env` | `notepad .env` and fill it in |
| `Could not read the Firebase key at "..."` | Wrong path in `FIREBASE_SERVICE_ACCOUNT_PATH` | Run the `cygpath -m` command from Part 4 again and paste its exact output |
| `Brevo refused the email (HTTP 401): ... unrecognised IP address 1.2.3.4` | Brevo doesn't know your internet address | Part 4, step 4: authorise that IP in Brevo |
| `Too many wrong passwords. For your safety, this account is locked.` | 5 wrong passwords in a row on that account | Wait 15 minutes. To unlock it sooner while testing: Firebase console → Firestore → `signInGuards` → delete the document of that account |
| `Too many attempts. Please wait a few minutes and try again.` | Too many sign-ins, sign-ups or codes from your phone in a short time | Wait up to 15 minutes (1 hour for sign-ups), or restart the backend while testing |
| `Brevo refused the email (HTTP 403): ... not authorized for resource "transactional.email"` | The Brevo key is read-only | In Brevo, set the key's **Transactional email** permission to **All** |
| `Error: listen EADDRINUSE ... :4000` | The backend is already running (in another window) | Use the window that's already running, or close it with `Ctrl + C` |
| `fetch is not defined` or odd syntax errors | Node is too old | `node -v` must be 22+. Reinstall the LTS version |

### Other

| You see | Cause | Fix |
|---|---|---|
| `npm run set-role` → `No account with the email ...` | Typo, or the sign-up wasn't finished | Check the email; sign up first (Part 6, step 1) |
| `npx tsc --noEmit` → `Argument of type '"/something"' is not assignable...` | The list of screens is out of date | Start `npx expo start` once, then run `tsc` again |
| Phone's Chrome can't open `/health` | **Windows Firewall** blocks Node.js | Start → "Allow an app through Windows Firewall" → Change settings → tick **Node.js** for **Private** (and **Public** if your Wi-Fi is set as public) |
| Same, on school/public Wi-Fi | The network isolates devices | Use your phone's **hotspot**: connect the computer to it, restart the backend, use the new `[Wi-Fi]` address |
| Sign up says *"This phone number already has an account."* | A test account already uses it | Use another number, or delete the old test account in **both** Firebase → Authentication **and** Firestore → `users` |
| Git opened a black screen (Vim) during a merge | Git wants a merge message | Press `Esc`, type `:wq`, press `Enter` |

Still stuck? Copy the **exact** error message (never your keys or passwords) into the team group.
