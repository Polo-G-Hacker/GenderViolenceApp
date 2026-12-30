# SafeVoice — Architecture & Developer Guide

This guide explains **what every folder and file does**, how the pieces talk to each other, **where to put new code**, and the **Git workflow** the team follows. Read it before you add a screen or a backend route.

For the setup on your computer (`.env` files, starting the servers, making an account admin), see [SETUP.md](SETUP.md).

---

## 1. The big picture

SafeVoice has three parts:

```mermaid
flowchart TD
    A["Mobile app<br/>src/ (Expo, React Native)"] -->|"HTTP requests (JSON)<br/>+ sign-in token"| B["Backend API<br/>backend/ (Node.js, Express)"]
    B -->|"accounts, profiles, data"| C["Firebase<br/>Authentication + Firestore"]
    B -->|"verification emails"| D["Brevo"]
    A -.->|"reads own profile<br/>(allowed by firestore.rules)"| C
```

| Part | Folder | Job |
|---|---|---|
| **Mobile app** | `src/` | What users see: screens, buttons, forms. It never holds secret keys. |
| **Backend API** | `backend/` | The rules of SafeVoice: creates accounts, sends and checks email codes, checks who is signed in, saves profiles. It holds the secret keys. |
| **Firebase** | (online service) | **Authentication** stores emails and passwords (hashed). **Firestore** is the database: `users`, `otpCodes`, `auditLogs`... |
| **Brevo** | (online service) | Sends the verification-code emails. |

**The golden rule: one job per folder.** A screen never talks to Firebase or Brevo directly; a backend route never contains business rules. When something changes, you know which single file to open.

---

## 2. Tech stack

| Layer | Technology |
|---|---|
| App framework | React Native `0.88` + Expo SDK `58`, TypeScript |
| Navigation | Expo Router (file-based routing, typed routes) |
| Sign-in on the phone | Firebase JS SDK (`firebase`), session saved with AsyncStorage |
| Backend | Node.js 22+, Express 5, `firebase-admin` |
| Database | Cloud Firestore |
| Photos and videos | Cloudinary (free plan). The phone sends files straight to it, with a signature made by the backend |
| Emails | Brevo transactional email API |
| Backend tests | Node's built-in test runner (`node --test`), with fake Firebase |
| Design source | Google Stitch (exported HTML gives the exact colours, sizes, fonts) |
| Fonts | Plus Jakarta Sans (titles, buttons), Instrument Sans (text) |

**Path aliases** (in `tsconfig.json`): `@/...` means `src/...`, and `@/assets/...` means `assets/...`. Always write `import { Button } from '@/components/ui/button'`, never `../../../components/ui/button`.

---

## 3. How one action travels through the code

Every feature follows the same path. Example: a user changes their neighbourhood in **Edit profile** and taps **Save changes**.

```text
1. SCREEN         src/app/(account)/edit-profile.tsx    checks the fields, calls updateMyProfile(...)
2. APP SERVICE    src/services/profile-service.ts       says WHERE: PATCH /me, with { auth: true }
3. API CLIENT     src/services/api-client.ts            sends it, adds "Authorization: Bearer <token>"
        │  ── internet ──
4. ROUTE          backend/src/routes/me-routes.js       PATCH /me → profiles.updateProfile(req.user.uid, body)
5. MIDDLEWARE     backend/src/middleware/require-auth.js checks the token with Firebase → req.user = { uid, role }
6. BACKEND SERVICE backend/src/services/profile-service.js validates, refuses a phone already used, saves
7. FIREBASE       Firestore users/{uid} is updated
        │  ── the answer comes back the same way ──
8. SCREEN         closes; the Profile tab reloads. If it failed, the error appears under the right field.
```

**Security idea:** the backend always takes the user's identity from the **verified token** (`req.user.uid`), never from what the app sends. So even a hacked app can only change its own profile.

---

## 4. Top-level files and folders

```text
GenderViolenceApp/
├── src/                    # The mobile app (section 5)
├── backend/                # The API (section 6)
├── assets/                 # App pictures: icon, splash screen, welcome illustration
├── firestore.rules         # Who can read/write what in Firestore
├── app.json                # Expo app settings (name, icons, splash, permissions, plugins)
├── package.json            # App libraries and npm commands
├── package-lock.json       # Exact library versions (always commit it with package.json)
├── tsconfig.json           # TypeScript settings and the @/ path aliases
├── .env.local.example      # App settings to copy into .env.local (backend address)
├── .gitignore              # Files Git ignores (.env files, node_modules, keys...)
├── README.md               # Setup guide
├── ARCHITECTURE.md         # This guide
├── AGENTS.md               # Instructions for AI coding assistants (Expo rules)
├── .claude/, .vscode/      # Editor and assistant settings
└── LICENSE
```

| File | When you touch it |
|---|---|
| `app.json` | Changing the app name, icon, splash screen, or a permission text (e.g. the location message). Affects everyone: announce it. |
| `package.json` / `package-lock.json` | Only through `npx expo install <package>`. Commit **both** files. After merging someone's new package, run `npm install`. |
| `firestore.rules` | When you add a Firestore collection. Edit it in the repo, then **one person** pastes it into Firebase console → Firestore → Rules → Publish. |
| `.env.local` (not in Git) | Your own backend address, e.g. `EXPO_PUBLIC_API_URL=http://192.168.1.141:4000`. Each teammate has their own. |

---

## 5. The mobile app — `src/`

```text
src/
├── app/            # SCREENS ONLY (Expo Router: each file = one screen)
├── components/     # Reusable UI pieces
│   └── ui/         #   generic building blocks (button, text field...)
├── services/       # Talking to the backend and to the phone (location)
├── providers/      # Information the whole app shares (who is signed in)
├── lib/            # One-time setup of outside libraries (Firebase)
├── constants/      # Fixed values: colours, fonts, cities, legal text
├── hooks/          # Reusable screen behaviour (use-*.ts)
├── utils/          # Pure helper functions (validation)
├── types/          # Extra TypeScript type information
└── global.css      # Web-only font setup, loaded by theme.ts
```

### 5.1 `src/app/` — screens and navigation

**How Expo Router works:**

- **Every file in `src/app/` is a screen**, and its path is its address: `terms.tsx` → `/terms`.
- **`index.tsx`** means "the folder itself": `(user)/(tabs)/index.tsx` → `/`.
- **Folders in `(parentheses)` are groups**: they organise screens and can be locked behind a gate, but they **don't appear in the address**. `(account)/edit-profile.tsx` → `/edit-profile`.
- **`_layout.tsx` is not a screen**: it is the frame of its folder (a Stack where screens pile up, or Tabs with a bottom bar).
- **Two files can't have the same address.** Because groups are invisible, `(user)/(tabs)/profile.tsx` and `(admin)/(tabs)/profile.tsx` would both be `/profile`. That's why admin files have their own names (`admin-profile.tsx`, `dashboard.tsx`...).
- **Only screens and `_layout.tsx` go here.** A helper file in `src/app/` would become a broken screen.

**The gate — who can open what** (`src/app/_layout.tsx`):

| Group | Who can open it | Rule in `_layout.tsx` |
|---|---|---|
| `(auth)` | Signed-out people only | `guard={!user}` |
| `(user)` | Signed-in **users** (role `user`) | `guard={!!user && !isAdmin}` |
| `(admin)` | Signed-in **admins** (role `admin`) | `guard={isAdmin}` |
| `(account)` | **Any** signed-in person | `guard={!!user}` |
| `terms`, `privacy`, `legal` | Everyone | outside every gate |

When someone signs in or out, the gate changes and Expo Router moves them to the right group by itself. Screens never decide this.

**Every file in `src/app/`:**

| File | Address | What it is | Status |
|---|---|---|---|
| `_layout.tsx` | — | **Root frame**: loads the fonts, keeps the splash screen until ready, wraps the app in `AuthProvider`, and holds **the gate** above | done |
| `terms.tsx` | `/terms` | Terms of Use (text in `constants/legal.ts`) | done |
| `privacy.tsx` | `/privacy` | Privacy Policy (text in `constants/legal.ts`) | done |
| `legal.tsx` | `/legal` | "Terms and policy" menu: opens one of the two pages above | done |
| **`(auth)/`** | | **Signed-out area** | |
| `(auth)/_layout.tsx` | — | Stack; `anchor: 'welcome'` makes Welcome the first screen | done |
| `(auth)/welcome.tsx` | `/welcome` | Welcome screen: illustration, Create account, Sign in | done |
| `(auth)/sign-up.tsx` | `/sign-up` | Create your account (name, email, phone, area, password, terms) → sends the code | done |
| `(auth)/verify-otp.tsx` | `/verify-otp` | Check your email: 6 boxes, resend countdown, Verify → Sign in. With `purpose=sign-in` it is the **admin two-factor step** ("Confirm it's you") | done |
| `(auth)/sign-in.tsx` | `/sign-in` | Welcome back: email + password. Unverified account → sends a code and opens Verify. Admin → opens the two-factor code step | done |
| `(auth)/forgot-password.tsx` | `/forgot-password` | Placeholder | **to do** |
| **`(user)/`** | | **User area** | |
| `(user)/_layout.tsx` | — | Stack; `anchor: '(tabs)'` keeps the tabs underneath other user pages | done |
| `(user)/(tabs)/_layout.tsx` | — | **User tab bar**: Home · Chat · Profile | done |
| `(user)/(tabs)/index.tsx` | `/` | Home tab: community feed, opened on **Near me** (my neighbourhood) when my area is known, with area picker, category chips, sensitive posts hidden until tapped, and post menus (edit / delete mine, chat with / report / block others), search and notifications bell | done |
| `(user)/(tabs)/chat.tsx` | `/chat` | Chat tab: my private conversations, with the number of unread messages, and search | done (no attachments yet) |
| `(user)/(tabs)/profile.tsx` | `/profile` | Profile tab: initials, name, member since, area, counts, My posts / Saved, settings, Log out | done |
| `(user)/my-posts.tsx` | `/my-posts` | All my posts and the posts I saved (`?tab=saved`), opened with "See all" in Profile | done |
| `(user)/new-post.tsx` | `/new-post` | Share information: category, title, text, photos and videos, area, date, sensitive. With `?id=` it edits that post | done (audio: **to do**) |
| `(user)/search.tsx` | `/search` | Search posts by word or place, in all of Cameroon | done |
| `(user)/conversation/[id].tsx` | `/conversation/<id>` | A private conversation: read, write, report, block. `/conversation/new?postId=` opens the chat with the author of a post. Asks for new messages every 4 s while open (no Socket.io yet) | done |
| `(user)/activity.tsx` | `/activity` | The list behind the bell: comments on my posts, new posts in my neighbourhood | done |
| `(user)/post/[id].tsx` | `/post/<id>` | One post with its comments: read, write, delete mine, block others | done |
| `(user)/privacy-settings.tsx` | `/privacy-settings` | Privacy and security: area (change / update from location), who can message me, show my area, change password, sign out on all devices, download my data, delete my account (password pop-up) | done |
| `(user)/blocked-users.tsx` | `/blocked-users` | Blocked users: list, Unblock pop-up, empty state. People are blocked from chat/posts with `blockUser()` | done |
| **`(admin)/`** | | **Admin area** | |
| `(admin)/_layout.tsx` | — | Stack; `anchor: '(tabs)'` | done |
| `(admin)/(tabs)/_layout.tsx` | — | **Admin tab bar**: Home · Users · Posts · Profile · Logs | done |
| `(admin)/(tabs)/dashboard.tsx` | `/dashboard` | Admin Home — temporary dashboard | **to do: monthly report** |
| `(admin)/(tabs)/manage-users.tsx` | `/manage-users` | Users tab — "coming soon" | **to do: list, activate, deactivate** |
| `(admin)/(tabs)/manage-posts.tsx` | `/manage-posts` | Posts tab — "coming soon" | **to do: reported / removed posts** |
| `(admin)/(tabs)/admin-profile.tsx` | `/admin-profile` | Admin Profile: details card, Edit profile, Change password, settings, Log out | done |
| `(admin)/(tabs)/audit-logs.tsx` | `/audit-logs` | Logs tab — "coming soon" (data: Firestore `auditLogs`) | **to do** |
| `(admin)/two-factor.tsx` | `/two-factor` | Two-factor authentication (always on for admins): email method, sign-in alerts switch, recent sign-ins ("This device"), sign out of all other devices | done |
| `(admin)/admin-notifications.tsx` | `/admin-notifications` | Admin notification preferences (moderation, team, reports, delivery). Saved now; used once reports/posts/push exist | done |
| `(admin)/my-actions.tsx` | `/my-actions` | My recent actions: filters, this month's counts, actions by day, from `auditLogs`. Fills up when admin features call `audit.record()` | done |
| **`(account)/`** | | **Shared pages (users and admins)** | |
| `(account)/_layout.tsx` | — | Stack | done |
| `(account)/edit-profile.tsx` | `/edit-profile` | Change name, phone, city, neighbourhood (`PATCH /me`). Email is read-only | done |
| `(account)/change-password.tsx` | `/change-password` | Current + new password (`POST /me/password`); then signs out everywhere | done |
| `(account)/help.tsx` | `/help` | Emergency numbers 117 / 118 / 119 (tap to call), support email | done |
| `(account)/notifications.tsx` | `/notifications` | Notification choices (saved now; phone alerts follow them once push notifications exist) | done |

**Why are Edit profile and Help outside `(tabs)`?** A screen inside `(tabs)/` gets the tab bar. Pages like Edit profile open **on top** of the tabs, like a new page, and Back returns to the tab.

### 5.2 `src/components/` — reusable UI pieces

`ui/` holds **generic** pieces any app could use. The other files are **SafeVoice-specific**.

| File | What it draws | Used by |
|---|---|---|
| `ui/button.tsx` | The red filled button and the white outlined button (`variant="outline"`), with a spinner (`loading`) that blocks double taps | almost every screen |
| `ui/text-field.tsx` | Label + icon + input + error message; `secure` adds the eye button; `prefix="+237"` for phones. Also exports `fieldStyles` and the `IconName` type | sign-up, sign-in, edit profile, change password |
| `ui/select-field.tsx` | Dropdown that opens a bottom sheet list; `allowCustom` adds "Not in the list? Type it" | sign-up, edit profile (city, neighbourhood) |
| `ui/checkbox.tsx` | Checkbox with text that can contain links | sign-up (terms) |
| `ui/otp-input.tsx` | The 6 code boxes (one hidden input underneath, so paste and autofill work) | verify-otp |
| `ui/chip.tsx` | Round choice, red when selected | Home, new post |
| `ui/action-sheet.tsx` | Menu that slides up from the bottom, with Cancel | Home (post menu) |
| `post-card.tsx` | One post; `full` shows the whole text | Home, post page |
| `notification-row.tsx` | One line of the notifications list | activity |
| `top-posts.tsx` | "Top posts near you" row | Home |
| `post-menu.tsx` | The "..." menu of a post with its pop-ups (edit, delete, save, chat, report, block) | Home, post page, search, my posts |
| `post-row.tsx` | One post in short | Profile |
| `media-picker.tsx` | Choose or take up to 4 photos and videos | new post |
| `post-media.tsx` | Photos and videos of a post: `MediaPreview` (first one, feed) and `MediaGallery` (all, post page) | post card |
| `media-viewer.tsx` | One photo or video on the whole screen | post page |
| `post-tabs.tsx` | "My posts / Saved" switch | Profile, my posts |
| `comment-row.tsx` | One comment | post page |
| `report-dialog.tsx` | "Report" pop-up for a post or a private chat: reason, details, then thank you | post menu, conversation |
| `composer.tsx` | Box to write a comment or a message, with its send button | post page, conversation |
| `conversation-row.tsx` | One conversation in the list | Chat |
| `block-dialog.tsx` | "Block Paul E.?" pop-up | post menu, comments |
| `safevoice-logo.tsx` | Red shield in a pink circle + "SafeVoice" | welcome, sign-in, dashboards |
| `auth-header.tsx` | Back button + optional "Private & encrypted" badge | sign-up, verify-otp, legal pages |
| `page-header.tsx` | Back button + page title | edit profile, help, change password, coming-soon pages |
| `menu-list.tsx` | Card of rows (icon, label, chevron); options `danger` (red), `highlight`, `action`, `badge` ("Soon") | both profiles, help, legal |
| `settings-list.tsx` | `SettingsSection` (grey title + card + note) and `SettingRow` (switch, value, "Change" link or chevron) | privacy and security, notifications |
| `ui/dialog.tsx` | `ConfirmDialog` (icon, title, message, optional field, Cancel + confirm) and `ChoiceDialog` (pick one option). Used instead of `Alert` because Alert can't hold a password field and doesn't work on web | privacy and security, notifications, blocked users |
| `tab-bar.tsx` | `useTabBarOptions()` and `tabIcon()`: the shared look of both tab bars (colours, height, safe area) | both `(tabs)/_layout.tsx` |
| `coming-soon.tsx` | **Temporary** "coming soon" page. Replace the screen file using it when you build the real feature | placeholders |
| `dashboard-placeholder.tsx` | **Temporary** home with greeting, area and feature cards | user Home, admin Home |
| `legal-page.tsx` | Displays a legal document from `constants/legal.ts` | terms, privacy |

### 5.3 `src/services/` — talking to the outside world

Screens call these functions. **Screens never call `fetch` themselves.**

| File | What it does |
|---|---|
| `api-client.ts` | **The only file that calls the backend.** `getJson`, `postJson`, `patchJson`, `deleteJson`. With `{ auth: true }` it attaches the signed-in user's token. Handles timeouts and "no connection", and turns backend errors into an `ApiError` (`code`, `message`, `fields` for field errors). Reads the backend address from `EXPO_PUBLIC_API_URL` |
| `auth-service.ts` | `signUp`, `verifyOtp`, `resendOtp`, `signIn` (backend check, then Firebase session), `signOut` |
| `profile-service.ts` | `getMyProfile` (with `settings`), `updateMyProfile`, `changeMyPassword`, `updateMySettings`, `signOutEverywhere`, `exportMyData`, `deleteMyAccount` (all through `/me`), and display helpers `initials`, `memberSince`, `formatPhone` |
| `device-service.ts` | `getThisDevice()`: a random id made once per installation + the phone's model name, sent at sign-in for "Recent sign-ins" |
| `admin-service.ts` | Admin-only calls: `getMyActions()` (`/admin/me/actions`). **Add Users, Posts and Logs calls here** |
| `posts-service.ts` | `listPosts`, `getPost`, `createPost`, `updatePost`, `deletePost`, `listMyPosts`, `listSavedPosts`, `listSavedIds`, `savePost`, `unsavePost` (through `/posts`). To save a post, screens call `setSaved` in `hooks/use-saved-ids.ts` |
| `notifications-service.ts` | `listNotifications`, `markNotificationsSeen` (through `/notifications`) |
| `chat-service.ts` | `listConversations`, `startConversation`, `getConversation`, `listOlderMessages`, `sendMessage`, `markConversationRead`, `countUnreadMessages` (through `/conversations`) |
| `reports-service.ts` | `reportPost`, `reportConversation` and the list of reasons |
| `media-service.ts` | `chooseFromGallery`, `openCamera`, `uploadMedia` (asks `/media/uploads` for a signature, then sends the file to Cloudinary; photos up to 10 MB, videos up to 40 MB and 30 s) |
| `comments-service.ts` | `listComments`, `addComment`, `deleteComment` (through `/posts/:id/comments`) |
| `block-service.ts` | `listBlockedUsers`, `blockUser(uid)`, `unblockUser(uid)` (through `/me/blocks`) and `blockedOn()` ("12 Dec 2026") |
| `location-service.ts` | "Use my current location": GPS once, **on the phone**, to find the city and neighbourhood names. The position is never stored or sent |

### 5.4 `src/providers/`, `src/lib/`, `src/hooks/`, `src/utils/`, `src/types/`

| File | What it does |
|---|---|
| `providers/auth-provider.tsx` | Follows Firebase's sign-in state and shares `{ user, role, loading }` with the whole app through `useAuth()`. The role comes from the token's custom claim (set by `npm run set-role`) |
| `lib/firebase.ts` | Starts Firebase **once**: `auth` (with the session saved on the phone) and `db` (Firestore) |
| `hooks/use-idle-sign-out.ts` | `useIdleSignOut()`: signs an admin out after **15 minutes** without a touch (used by `(admin)/_layout.tsx`) |
| `hooks/use-settings.ts` | `useSettings()`: loads the profile and settings, `save(change)` moves the switch at once and puts it back if saving fails |
| `hooks/use-feed.ts` | `useFeed(filters)`: the posts page by page; reloads when the filters change or after a post was shared or edited |
| `hooks/use-countdown.ts` | `useCountdown(seconds)` and `formatSeconds()`: the "Resend in 01:40" timer |
| `utils/validation.ts` | Pure functions that return an error message or `undefined`: email, Cameroon phone (`normalizeCameroonPhone`), name, passwords. **The backend repeats the same rules** in `backend/src/validation.js` |
| `utils/time.ts` | `timeAgo` ("2h ago"), `clockTime`, `atTime` |
| `types/firebase-auth-rn.d.ts` | Tells TypeScript that Firebase's React Native function `getReactNativePersistence` exists |
| `types/css.d.ts` | Tells TypeScript that importing a `.css` file is allowed (`theme.ts` imports `global.css`), so `npx tsc` works even before `npx expo start` |

### 5.5 `src/constants/` — fixed values

| File | What it holds |
|---|---|
| `theme.ts` | **Design tokens from Stitch**: `Brand` (colours), `Radius` (corners), `Spacing`, `AppFonts`, `Type` (text styles like `Type.bodyMd`), `Shadow`. Never type a colour like `'#C62828'` in a screen: use `Brand.primary`. Add new tokens; don't rename existing ones |
| `navigation.ts` | `STACK_OPTIONS`, used by every `Stack`: no default header, and **no swipe-to-go-back** (going back is the screen's back button or Android's Back) |
| `posts.ts` | Post categories (keys and labels) and text limits, same as the backend |
| `areas.ts` | Cities and neighbourhoods offered in the pickers. **Add more here** |
| `legal.ts` | The text of the Terms of Use and Privacy Policy (draft to be reviewed) |
| `firebase-config.ts` | Which Firebase project the app uses. These values are public by design; security comes from sign-in and `firestore.rules` |

---

## 6. The backend — `backend/`

```text
backend/
├── src/
│   ├── server.js          # starts the real API
│   ├── app.js             # builds the Express app: routes + error handler
│   ├── config.js          # reads .env
│   ├── firebase.js        # connects to Firebase (admin)
│   ├── errors.js          # HttpError
│   ├── validation.js      # checks every field the app sends
│   ├── routes/            # the URLs
│   ├── middleware/        # checks that run before a route
│   ├── services/          # the rules of SafeVoice
│   └── emails/            # what the emails look like
├── scripts/               # tools you run by hand
├── test/                  # automated tests + fakes
├── assets/email/          # the logo shown in emails
├── .env.example           # list of settings (copy to .env, never commit .env)
└── package.json           # backend libraries and npm commands
```

### 6.1 Core files

| File | What it does |
|---|---|
| `src/server.js` | Starts the **real** API: creates the services with the real Firebase and Brevo, then listens on port 4000 and prints the addresses to use from your phone |
| `src/app.js` | `createApp({ accounts, profiles, requireAuth })`: JSON parsing, `/health`, the routes, and **one error handler** that turns every error into a calm JSON message. Services are passed in, so tests can pass fakes |
| `src/config.js` | Reads `.env` once and stops with a clear message if a setting is missing. Also holds the OTP rules (10 minutes, 100 s resend, 5 tries) |
| `src/firebase.js` | Connects with the **service account key** (secret, kept outside the repo). Exports `auth` and `db` |
| `src/errors.js` | `HttpError(status, code, message, details)`: an error the app can show, e.g. `409 PHONE_IN_USE` |
| `src/settings.js` | `DEFAULT_SETTINGS` (privacy and notification choices), `mergeSettings`, `validateSettingsUpdate`. **Chat, profile and notification code must read these choices** |
| `src/validation.js` | Checks sign-up, sign-in, OTP, profile and password-change data. **Never trust the app**: anyone can call the API directly |

### 6.2 `src/routes/` — the URLs

Routes only translate HTTP ↔ a service call. **No rules inside.**

| File | Routes |
|---|---|
| `auth-routes.js` | `POST /auth/sign-up`, `POST /auth/verify-otp`, `POST /auth/resend-otp`, `POST /auth/sign-in`, and for admin two-factor `POST /auth/verify-sign-in`, `POST /auth/resend-sign-in-code` (public: no sign-in needed) |
| `admin-routes.js` | `GET /admin/me/actions` (behind `requireAuth` + `requireAdmin`). **Add the admin Users, Posts and Logs routes here** |
| `me-routes.js` | `GET /me`, `PATCH /me`, `PATCH /me/settings`, `POST /me/password`, `POST /me/sign-out-everywhere`, `POST /me/sign-out-other-devices`, `GET /me/devices`, `GET /me/activity`, `GET /me/export`, `POST /me/delete-account`, `GET/POST /me/blocks`, `DELETE /me/blocks/:uid` (all behind `requireAuth`) |
| `posts-routes.js` | `GET /posts` (feed; optional `city`, `neighbourhood`, `category`, `limit`, `cursor`), `GET /posts/mine`, `GET/PATCH/DELETE /posts/:id`, `POST /posts`, `GET/POST /posts/:id/comments`, `DELETE /posts/:id/comments/:commentId`, `POST /posts/:id/reports`, `GET /posts/saved`, `GET /posts/saved/ids`, `POST/DELETE /posts/:id/save`, `GET /notifications`, `POST /notifications/seen` (all behind `requireAuth`) |
| `conversations-routes.js` | `GET/POST /conversations`, `GET /conversations/unread`, `GET /conversations/:id`, `GET /conversations/:id/older`, `POST /conversations/:id/messages`, `/read` and `/reports` (all behind `requireAuth`) |
| `media-routes.js` | `POST /media/uploads` (behind `requireAuth`): where and how the phone sends one file |

### 6.3 `src/middleware/`

| File | What it does |
|---|---|
| `rate-limit.js` | `createRateLimit({ name, max, windowMinutes })`: refuses with **429** after `max` requests in the period, counted per IP address, or per person with `by`. `createAuthLimits()` = the real limits on `/auth` (sign-up 5 per hour, sign-in 10 per 15 minutes, codes 20 per 15 minutes). `createPostingLimits()` = what one member can send: 10 posts per hour, 30 comments per 10 minutes, 60 messages per 5 minutes, 20 reports per hour |
| `require-auth.js` | `requireAuth`: reads `Authorization: Bearer <token>`, checks it with Firebase (also refuses revoked sessions), then sets `req.user = { uid, role }`. No valid token → **401**. `requireAdmin`: after `requireAuth`, refuses non-admins with **403**. **Put `requireAuth` on every route that belongs to a signed-in person** |

### 6.4 `src/services/` — the rules

| File | What it does |
|---|---|
| `account-service.js` | **Sign-up** (unique email and phone, Firebase account + `users/{uid}` profile, sends the code), **verify** the email, **resend** the code, **sign-in** (password check, refuses unverified or deactivated accounts, returns a Firebase custom token) |
| `otp-service.js` | Random 6-digit codes, stored **hashed** in `otpCodes/{uid}`, 10-minute expiry, 5 tries, resend delay, deleted after use. Two purposes: `verify` (sign-up) and `sign-in` (admin two-factor, which also needs the random **challenge** given after the right password) |
| `password-service.js` | Checks an email + password with Firebase's REST API (the admin SDK can't check passwords) |
| `profile-service.js` | Read and update **your own** profile (name, phone, area — never email or role), **settings**, **change password** (checks the current one, then ends all sessions), **sign out everywhere**, **export my data**, **delete my account** (password checked; deletes codes, blocks, profile and sign-in account; leaves only an anonymous `account.deleted` log) |
| `block-service.js` | Blocked users in `blocks/{blockerUid}_{blockedUid}`; `list` (short names like "Paul E."), `block`, `unblock`, `isBlocked(a, b)` for chat/posts, `removeAllFor(uid)` |
| `posts-service.js` | Community posts: `create`, `list` (feed, newest first, by pages), `get`, `listMine`, `update` and `remove` (author only), `removeAllFor(uid)`. Hides posts between people who blocked each other. A **reported** post deleted by its author stays in Firestore with `status: 'deleted'` for the admins |
| `saved-posts-service.js` | Posts a member saved: `save`, `unsave`, `list`, `listIds`. Private: nobody else sees them |
| `media-service.js` | Photos and videos: `requestUpload` (at most 20 waiting per person), `collect` (checks the files exist), `remove` (deletes them with the post or the account, and tries again if Cloudinary doesn't answer). Files left without a post for a day are deleted at the person's next upload |
| `cloudinary-service.js` | The only file that talks to Cloudinary: signs uploads, describes and deletes files. Files are resized and their hidden data (GPS) is removed before being stored (`fl_force_strip`: never remove it). Without the `CLOUDINARY_` lines in `.env`, the API works but files can't be added |
| `comments-service.js` | Comments under a post: `list` (oldest first), `add`, `remove` (author only), `exportFor(uid)`, `removeAllFor(uid)`. Keeps `posts/{id}.commentCount` up to date |
| `reports-service.js` | Reported posts: `add` (one per person and post, with a copy of the post), `exportFor(uid)`, `anonymiseFor(uid)`. **Admin teammate:** review the reports with `status: 'open'`; never show `reporterUid` to the author |
| `notifications-service.js` | The bell: `list(uid)` (comments on my posts + posts of the last 7 days in my neighbourhood, following the user's choices), `markSeen`. Called by the comments service. No push notifications yet |
| `conversations-service.js` | Private chat: one conversation per pair, started from a post; only its two members can open it. Checks blocks and `whoCanMessage`. Not end-to-end encrypted: never write "encrypted" in the app |
| `role-service.js` | Sets the `admin` / `user` role (Firebase custom claim + `users/{uid}.role`) and writes an `auditLogs` entry |
| `email-service.js` | Sends emails through Brevo: `sendOtpEmail` (sign-up or sign-in code) and `sendSignInAlertEmail` |
| `sign-in-guard.js` | Locks an account for **15 minutes after 5 wrong passwords** (`signInGuards/{uid}`, backend only) and writes `account.locked` in the audit log |
| `device-service.js` | Phones used to sign in, in `signInDevices/{uid}_{deviceId}`. Emails a warning on a **new** phone (not the very first one, and only if sign-in alerts are on) |
| `audit-service.js` | The admin audit log. **Every admin action must call `audit.record({ actorUid, action, targetId, summary })`**; `listForActor()` gives "My recent actions" |

### 6.5 `src/emails/`, `scripts/`, `test/`

| File | What it does |
|---|---|
| `emails/otp-email.js` | Subject, HTML and plain text of the code email (Stitch design), for sign-up or admin sign-in. No code in the subject (lock-screen privacy); user names are escaped |
| `emails/sign-in-alert-email.js` | "New sign-in to your SafeVoice account" email (device and Cameroon time) |
| `scripts/set-role.js` | `npm run set-role -- someone@example.com admin` (or `user`) |
| `scripts/check-firebase.js` | `npm run check-firebase`: can the backend reach Firestore and Authentication? |
| `scripts/send-test-email.js` | `npm run test-email -- you@example.com "Your Name"`: preview the code email |
| `test/fakes.js` | In-memory **fake Firebase** (Auth + Firestore) for tests. Fake sign-in token for a user: `token-for-<uid>` |
| `test/auth.test.js` | Sign-up, OTP verification, resend, HTTP errors |
| `test/sign-in.test.js` | Sign-in rules and roles |
| `test/profile.test.js` | Protected routes (401), profile read/update, change password |
| `test/privacy.test.js` | Settings, blocked users, data export, sign out everywhere, delete account |
| `test/saved-posts.test.js` | Saved posts and the number of comments in Profile |
| `test/media.test.js` | Photos and videos: uploading, sharing, editing, deleting, trying again, the signature |
| `test/posts.test.js` | Sharing, feed filters and pages, editing, deleting, blocked people, export and account deletion |
| `test/posts-search.test.js` | Search, and "Top posts near you" (`GET /posts/top`: most commented of the last 7 days, never sensitive or reported posts) |
| `test/comments.test.js` | Comments: reading, writing, deleting, counts, blocked people |
| `test/conversations.test.js` | Private chat: who can read and write, unread, blocks, choices, reports |
| `test/notifications.test.js` | The bell: comments, nearby posts, choices, read and unread |
| `test/reports.test.js` | Reporting a post: reasons, one per person, privacy of the reporter |
| `test/posting-limits.test.js` | Limits on posts, comments, messages and reports, per member |
| `test/sign-in-safety.test.js` | Lock after wrong passwords, limits on the sign-in routes |
| `test/admin-security.test.js` | Admin two-factor sign-in, devices and alerts, sign out other devices, admin settings, my recent actions |
| `test/otp-email.test.js` | Email content: no code in the subject, names escaped |

### 6.6 Backend commands (run inside `backend/`)

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API and restarts it when you save a file |
| `npm start` | Starts the API (no restart) |
| `npm test` | Runs all automated tests (no real Firebase, no real emails) |
| `npm run check-firebase` | Tests the real Firebase connection |
| `npm run set-role -- email role` | Gives `admin` or `user` role |
| `npm run test-email -- address "Name"` | Sends a preview code email |

---

## 7. Firestore collections

| Collection | Holds | Who reads it (from `firestore.rules`) | Who writes it |
|---|---|---|---|
| `users/{uid}` | Profile: `fullName`, `email`, `phone` (+237...), `city`, `neighbourhood`, `role`, `status`, `emailVerified`, `createdAt` | The person themselves; admins | Backend only |
| `otpCodes/{uid}` | Hashed code, expiry, attempts | Nobody from the app | Backend only |
| `auditLogs/{id}` | Admin actions (`role.changed`...) | Admins | Backend only |
| `posts/{id}` | Community posts: `authorUid`, `title`, `text`, `category` (`gbv`, `kidnapping`, `alert`, `safety_tip`), `city`, `neighbourhood`, `happenedAt`, `sensitive`, `status` (`published`, `deleted`, `removed`), `commentCount`, `reportCount`, `media` (list of `id`, `kind`, `publicId`, `url`, `width`, `height`, `seconds`), `removedMedia` (files taken out of a post that was already reported, for the admins), `createdAt`, `updatedAt` | Nobody from the app (through the backend) | Backend only |
| `mediaUploads/{id}` | Files not in a post yet (`status: 'pending'`) or still to delete from Cloudinary (`'trash'`): `uid`, `kind`, `publicId`, `createdAt` | Nobody from the app (through the backend) | Backend only |
| `users/{uid}/savedPosts/{postId}` | Posts this member saved: `savedAt` | Nobody from the app (through the backend) | Backend only |
| `comments/{id}` | Comments under posts: `postId`, `authorUid`, `text`, `createdAt` | Nobody from the app (through the backend) | Backend only |
| `conversations/{uidA}_{uidB}` | Private chats: `members`, `postId`, `messageCount`, `unread`, `lastMessage`, `createdAt`; the messages are in its subcollection `messages` (`senderUid`, `text`, `createdAt`) | Nobody from the app (through the backend) | Backend only |
| `reports/chat_{reporterUid}_{reportedUid}` | Reported chats: like a post report, with `reportedUid` and `messages` (copy of the last 20) instead of `postId` and `post` | Nobody from the app (through the backend) | Backend only |
| `users/{uid}/notifications/{commentId}` | Comments on my posts: `type` (`comment`), `postId`, `actorUid`, `createdAt`. `users/{uid}.notificationsSeenAt` = when the list was last opened | Nobody from the app (through the backend) | Backend only |
| `reports/{postId}_{uid}` | Reported posts: `postId`, `reporterUid` (null once that account is deleted), `reason` (`false_information`, `personal_details`, `harassment`, `graphic`, `spam`, `other`), `details`, `post` (copy of title and text), `status` (`open`), `createdAt` | Nobody from the app (through the backend) | Backend only |
| `_healthchecks/backend` | Written by `npm run check-firebase` | — | Backend only |

Every other collection is **closed** until its rules are added to `firestore.rules`.

---

## 8. Where to create each type of file

| You are making... | Put it in | Rules |
|---|---|---|
| A **screen** | `src/app/<group>/name.tsx` | Pick the group by **who** may open it (section 5.1). Check the address is not already used. A new tab also needs a `<Tabs.Screen>` line in that group's `(tabs)/_layout.tsx` |
| A **reusable piece of UI** | `src/components/` (`ui/` if generic) | `kebab-case.tsx`. Use `Brand`, `Type`, `Spacing`, `Radius` from `theme.ts` |
| A **call to the backend** | `src/services/<feature>-service.ts` | Use `getJson` / `postJson` / `patchJson` from `api-client.ts`, with `{ auth: true }` when signed-in |
| **App-wide shared state** | `src/providers/` | `<name>-provider.tsx` exporting a provider and a `use...()` hook |
| A **hook** | `src/hooks/use-<name>.ts` | |
| A **pure helper** (formatting, checking) | `src/utils/` | No screen code inside |
| **Fixed values** (lists, texts, tokens) | `src/constants/` | |
| An **image** | `assets/images/` | Import with `require('@/assets/images/...')` |
| A **backend URL** | `backend/src/routes/<feature>-routes.js` | Only HTTP ↔ service. Add it in `app.js` |
| A **backend rule** | `backend/src/services/<feature>-service.js` | Receives `auth`, `db`... as arguments (so tests can use fakes) |
| **Backend input checks** | `backend/src/validation.js` | Throw `HttpError(400, 'VALIDATION', ..., { fields })` |
| A **backend test** | `backend/test/<feature>.test.js` | Use `test/fakes.js` |
| A **backend secret/setting** | `backend/.env` + documented in `backend/.env.example` | Read it in `config.js` |
| **Database permissions** | `firestore.rules` | One person publishes |

Never edit or commit: `node_modules/`, `.expo/`, `ios/`, `android/`, `.env`, `.env.local`, key files.

---

## 9. Recipe: adding a feature (example: posts)

**Backend**

1. `backend/src/validation.js` → `validateNewPost(body)` (title, text, category...).
2. `backend/src/services/posts-service.js` → `createPostsService({ db })` with `create(uid, body)`, `listNearby(...)`. The author is **always** the `uid` given by the route.
3. `backend/src/routes/posts-routes.js`:
   ```js
   export function createPostsRouter({ requireAuth, posts }) {
     const router = Router();
     router.use(requireAuth);                     // only signed-in people
     router.post('/', async (req, res) => {
       res.status(201).json(await posts.create(req.user.uid, req.body ?? {}));
     });
     return router;
   }
   ```
4. `backend/src/app.js` → `app.use('/posts', createPostsRouter({ requireAuth, posts }))`; create the service in `server.js`.
5. `backend/test/posts.test.js` → test it with the fakes. `npm test` must pass.

**Database**

6. Add `match /posts/{postId} { ... }` to `firestore.rules` (or keep it closed if only the backend reads posts).

**App**

7. `src/services/posts-service.ts` → `createPost(input) { return postJson('/posts', input, { auth: true }); }`
8. `src/app/(user)/new-post.tsx` → the screen (opens on top of the tabs).
9. Replace the temporary Home tab `src/app/(user)/(tabs)/index.tsx` with the feed.
10. `npx expo start` (refreshes typed routes), then `npx tsc --noEmit`.

---

## 10. Security rules everyone follows

1. **Secrets stay on the backend**, in `backend/.env` and key files outside the repo. Never in the app, never in Git, never on WhatsApp.
2. **Every route for signed-in people uses `requireAuth`**; admin routes add `requireAdmin`.
3. **Identity comes from `req.user.uid`**, never from the request body.
4. **The backend validates everything again**, even if the app already did.
5. **Errors shown to users are calm and general**, e.g. "The details you entered are not correct" (never "this email doesn't exist").
6. **Only area names are stored**, never GPS positions.
7. **Admin actions write an `auditLogs` entry.**
8. Before every commit, check `git status`: no `.env`, `.env.local` or key file.

---

## 11. Coding conventions and checks

1. **File names:** `kebab-case` (`edit-profile.tsx`, `use-countdown.ts`).
2. **Imports:** use `@/...` aliases.
3. **Styles:** `StyleSheet.create` at the bottom of the file, with tokens from `theme.ts`.
4. **Packages:** always `npx expo install <package>` for the app.
5. **Before pushing:**
   ```bash
   npx tsc --noEmit          # app types (run npx expo start once first after adding screens)
   cd backend && npm test    # backend tests
   ```
6. **Placeholders:** files marked `TEMPORARY` or `TODO(...)` are waiting for a teammate; replace them rather than adding next to them.

---

## 12. Git workflow

The repository uses two main branches (`dev` and `master`) plus one branch per developer or feature.

```mermaid
flowchart LR
    D["dev (development & integration)"] -->|"1. branch off dev"| F["your branch"]
    F -->|"2. pull request + review"| D
    D -->|"3. tested & working"| M["master (releases)"]
```

| Branch | Purpose | Rules |
|---|---|---|
| `master` | Tested releases | Never commit directly. Updated only from `dev` by pull request |
| `dev` | Everyone's finished work | Never commit directly. Updated by pull requests from your branch |
| your branch | Your work in progress | Created from `dev`; keep it up to date with `dev` |

**Step by step**

1. **Start from the latest `dev`:**
   ```bash
   git checkout dev
   git pull origin dev
   git checkout -b your-branch-name
   git push -u origin your-branch-name
   ```
2. **Every day, bring in your teammates' merged work:**
   ```bash
   git checkout dev && git pull origin dev
   git checkout your-branch-name && git merge dev
   ```
3. **Commit small, clear changes:** `feat(posts): add new post screen`, `fix(auth): ...`, `chore: ...`.
4. **Push** (`git push`), then open a **pull request into `dev`** on GitHub (check that the base is `dev`, not `master`). One teammate reviews it; merge with **Create a merge commit**.
5. **Release:** when `dev` is tested, open a pull request **`dev` → `master`**.

**Conflicts:** when Git shows `<<<<<<<` / `=======` / `>>>>>>>` in a file, two people changed the same lines. Choose or combine in VS Code (Accept Current / Incoming / Both), save, then `git add <file>` and `git commit`. Ask the other person if unsure.

**Files to announce in the team group before changing** (used by everyone): `src/app/_layout.tsx`, `src/constants/theme.ts`, `package.json`, `app.json`, `firestore.rules`.
