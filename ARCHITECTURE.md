# Project Architecture & Developer Guide

This document explains where every type of file belongs in the repository and defines the Git branching and merge workflow for all contributors.

---

## 1. Tech Stack Overview

The mobile application lives in [`GenderViolenceApp/`](./GenderViolenceApp/) and is built with:

- **Framework:** React Native (`0.88.1`) + Expo (`~58.1.0`)
- **Routing:** Expo Router (`~58.0.33`) with typed routes (`src/app/`)
- **Path Aliases** (configured in [`GenderViolenceApp/tsconfig.json`](./GenderViolenceApp/tsconfig.json)):
  - `@/*` → `./src/*`
  - `@/assets/*` → `./assets/*`

---

## 2. Repository Structure

```text
Gender-Violence-And-Kidnapping-Mobile-App/
├── ARCHITECTURE.md                  # This file (architecture & Git workflow)
├── README.md                        # Repository overview
└── GenderViolenceApp/               # Expo / React Native mobile app
    ├── app.json                     # Expo config, app metadata, plugins, icons
    ├── package.json                 # Dependencies and npm scripts
    ├── tsconfig.json                # TypeScript compiler & path alias config
    ├── AGENTS.md                    # Expo/React Native agent guidelines
    ├── assets/                      # Static media (images, icons, fonts)
    │   └── images/                  # App icons, splash assets, illustrations
    ├── scripts/                     # Utility/maintenance scripts (e.g. reset-project.js)
    └── src/                         # Application source code
        ├── app/                     # Expo Router screens & layouts ONLY
        │   ├── _layout.tsx          # Root layout / theme & tab navigation wrapper
        │   ├── index.tsx            # Home / entry screen
        │   └── explore.tsx          # Example/secondary screen
        ├── components/              # Reusable UI & feature components
        │   ├── ui/                  # Low-level generic UI primitives
        │   └── *.tsx                # Shared/feature components (and *.web.tsx)
        ├── constants/               # App constants & theme tokens (e.g. theme.ts)
        ├── hooks/                   # Custom React hooks (use-*.ts)
        ├── global.css               # Global styles (web)
        │
        │   # Create the folders below under src/ as features are added:
        ├── services/                # API clients, location/SOS, storage, notifications
        ├── contexts/                # React Context providers (or src/store/ for state)
        ├── types/                   # Shared TypeScript interfaces & types
        └── utils/                   # Pure helper functions, formatters, validators
```

---

## 3. Where to Create Each Type of File

Use this table as the single source of truth before creating any new file inside `GenderViolenceApp/`.

| File Type | Where to Create It | Naming & Rules |
| --- | --- | --- |
| **Screen / Page / Route** | `GenderViolenceApp/src/app/` | Every file in `src/app/` becomes a route in Expo Router (e.g., `sos.tsx`, `report.tsx`, `contacts/[id].tsx`). Use `_layout.tsx` for stack/tab navigators and `(group)/` folders for route groups. **Never** place components, hooks, or helpers inside `src/app/`. |
| **Reusable Component** | `GenderViolenceApp/src/components/` | Use `kebab-case.tsx` (e.g., `sos-button.tsx`, `incident-card.tsx`). Place web/iOS/Android-specific overrides alongside using `.web.tsx`, `.ios.tsx`, or `.android.tsx`. |
| **Generic UI Primitive** | `GenderViolenceApp/src/components/ui/` | Small, reusable building blocks (buttons, modals, inputs, badges, collapsible sections) in `kebab-case.tsx`. |
| **Custom Hook** | `GenderViolenceApp/src/hooks/` | Prefix with `use-` in `kebab-case.ts` (e.g., `use-location.ts`, `use-emergency-contacts.ts`). Platform variants use `.web.ts`, `.ios.ts`, `.android.ts`. |
| **Constants & Theme Tokens** | `GenderViolenceApp/src/constants/` | Colors, spacing, typography, emergency hotline numbers, API endpoints, and static config (e.g., `theme.ts`, `hotlines.ts`). |
| **API / Device Services** | `GenderViolenceApp/src/services/` | Backend API calls, GPS/location tracking, SMS/SOS triggers, push notifications, and local storage wrappers (e.g., `api-client.ts`, `location-service.ts`). |
| **State / Context Providers** | `GenderViolenceApp/src/contexts/` (or `src/store/`) | App-wide state such as authentication, active SOS status, or user preferences (e.g., `auth-context.tsx`, `alert-context.tsx`). |
| **TypeScript Types & Models** | `GenderViolenceApp/src/types/` | Shared domain types, API payloads, and navigation param types (e.g., `incident.ts`, `contact.ts`, `user.ts`). |
| **Utility / Helper Functions** | `GenderViolenceApp/src/utils/` | Pure, stateless helper functions—date formatting, form validation, coordinate formatting, etc. (e.g., `validation.ts`, `format-date.ts`). |
| **Images, Icons & Fonts** | `GenderViolenceApp/assets/` | Put images in `assets/images/` (and fonts in `assets/fonts/`). Import them using `@/assets/...`. |
| **Global / Module Styles** | `GenderViolenceApp/src/global.css` or next to the component | Web CSS modules (`*.module.css`) live beside the component they style. |
| **Tests** | `GenderViolenceApp/__tests__/` or alongside the file (`*.test.ts(x)`) | Keep test naming consistent with the module under test (e.g., `validation.test.ts`). |
| **App Configuration** | `GenderViolenceApp/app.json` | Permissions, app name, splash screen, icons, and Expo config plugins. |

### Files You Should Never Create or Edit Manually

- **`ios/` and `android/`**: Managed by Expo Continuous Native Generation (CNG). Configure native permissions and settings in `GenderViolenceApp/app.json` instead.
- **`node_modules/`, `.expo/`**: Generated locally; never commit these.

---

## 4. Coding & Dependency Conventions

1. **File Naming:** Follow `kebab-case` for files and folders inside `src/` (matching existing files such as `themed-text.tsx`, `use-color-scheme.ts`, and `app-tabs.tsx`).
2. **Imports:** Prefer path aliases (`@/components/...`, `@/hooks/...`, `@/constants/...`, `@/assets/...`) over deep relative paths (`../../../`).
3. **Installing Packages:** Run commands inside `GenderViolenceApp/` and always install Expo/React Native packages with:
   ```bash
   npx expo install <package-name>
   ```
   This guarantees SDK-compatible versions.
4. **Quality Checks Before Pushing:** Run both lint and TypeScript checks inside `GenderViolenceApp/`:
   ```bash
   npx expo lint
   npx tsc --noEmit
   ```

---

## 5. Git Workflow

The repository uses a **two-master-branch** workflow (`dev` and `master`) plus individual developer branches.

```mermaid
flowchart LR
    D["dev (Development & Integration)"] -->|"1. Branch off dev"| F1["developer / feature branch"]
    F1 -->|"2. Push & Merge PR"| D
    D -->|"3. Tested & Operational"| M["master (Deployment / Production)"]
```

### Main Branches

| Branch | Purpose | Rules |
| --- | --- | --- |
| **`master`** | **Deployment / Production** | Contains only stable, tested, operational releases. Never commit or push directly to `master`. Updated only by merging `dev` once `dev` is verified operational. |
| **`dev`** | **Development / Integration** | Shared integration branch where all developers merge their completed work. Always branch new work off `dev`. |

### Developer Workflow (Step by Step)

1. **Update `dev` before starting new work:**
   ```bash
   git checkout dev
   git pull origin dev
   ```

2. **Create your own branch from `dev`:**
   Use a clear name (e.g., `<your-name>/<feature>` or `feature/<short-name>` / `fix/<short-name>`):
   ```bash
   git checkout -b feature/sos-button
   ```

3. **Develop and verify locally:**
   - Place files in the appropriate directories (see Section 3).
   - Commit small, clear changes.
   - Run checks inside `GenderViolenceApp/`:
     ```bash
     npx expo lint
     npx tsc --noEmit
     ```

4. **Push your branch to the remote repository:**
   ```bash
   git push -u origin feature/sos-button
   ```

5. **Merge into `dev`:**
   - Open a Pull Request (or merge) from your branch into `dev` after everyone/each developer pushes their work.
   - Resolve any merge conflicts against `dev` and verify the combined app builds and runs properly on `dev`.

6. **Promote `dev` to `master` (Deployment):**
   - Once `dev` is tested and confirmed operational, merge `dev` into `master`:
     ```bash
     git checkout master
     git pull origin master
     git merge dev
     git push origin master
     ```
