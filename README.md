<p align="center">
  <img src="assets/brand/mono-lockup.png" alt="MONO Finance" width="240" />
</p>

<p align="center">
  <strong>Premium, local-only personal finance app for Android</strong><br/>
  Charcoal &amp; silver · Expo + SQLite · 100% offline
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Expo_SDK-58-000020?logo=expo" alt="Expo SDK 58" />
  <img src="https://img.shields.io/badge/React_Native-0.88-61DAFB?logo=react" alt="React Native" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/SQLite-local--only-003B57?logo=sqlite" alt="SQLite" />
  <img src="https://img.shields.io/badge/tests-3100+-brightgreen" alt="3100+ tests" />
</p>

---

## Overview

**MONO** tracks personal finances on-device with SQLite. No account, no cloud, no analytics. Monochrome UI with one silver accent — colour is never the only signal.

## Features

| Feature | What it does |
|---|---|
| **Dashboard** | Net worth, cash flow chart, account carousel, budget & goal cards |
| **Transactions** | CRUD with categories, subcategories, notes, location; filters and stats ring |
| **AI Chat** | Natural language via Gemini — *"kopi 25rb pake gopay"* → draft |
| **Receipt Scan** | Camera → ML Kit OCR → optional AI tidy → draft |
| **Budgets** | Per-category monthly caps with over-budget alerts |
| **Goals** | Savings targets linked to accounts |
| **Accounts** | Bank, cash, e-wallet, savings; Valas pockets with exchange rates |
| **NFC** | Tap e-money card (Mandiri, Flazz, TapCash, Brizzi) to read balance |
| **Notification Import** | Grab transactions from banking app notifications |
| **Recurring** | Fixed expenses, due-date reminders |
| **Reports** | Trends, category breakdown, spending calendar, net chart |
| **Backup** | Local file export/restore with integrity check |
| **i18n** | Indonesian + English |

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | [Expo](https://expo.dev) SDK 58 · React Native 0.88 |
| Navigation | Expo Router (file-based) |
| Database | expo-sqlite (SQLite, 13 schema migrations) |
| State | Zustand · TanStack React Query |
| Charts | react-native-svg (custom) · react-native-gifted-charts |
| AI | Google Gemini API (user's own key, opt-in) |
| OCR | ML Kit Text Recognition |
| Maps | MapLibre React Native |
| Testing | Jest 30 · jest-expo · React Native Testing Library |
| Type safety | TypeScript 6 · Zod 4 |
| Font | IBM Plex Sans · IBM Plex Mono |

## Project Structure

```
src/
├── app/                 # Expo Router screens
│   ├── (tabs)/          #   Bottom tabs: Overview, Transactions, Accounts, Budgets, More
│   ├── tx/              #   Add / edit / scan transaction
│   └── ...              #   Summary, reports, goals, settings, etc.
├── components/          # Shared UI (Amount, Card, Icon, Charts, Segmented, …)
├── core/                # Pure logic (date, money, validation, save)
├── data/                # DB schema, migrations, repositories
├── domain/              # Business rules (accounts, transactions, budgets, overview, …)
├── features/            # Feature modules
│   ├── ai_chat/         #   Gemini integration, prompt, schema, draft pipeline
│   ├── overview/        #   Dashboard cards and charts
│   ├── summary/         #   Financial summary components
│   ├── receipt/         #   Receipt scanning and OCR
│   ├── nfc/             #   NFC card linking
│   ├── import/          #   Notification-based import
│   ├── valas/           #   Foreign currency support
│   └── ...              #   budgets, categories, recurring, reports, backup, …
├── i18n/                # Indonesian + English string functions
└── theme/               # Design tokens (MonoColors, typography, radius)
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) ≥ 20
- [Bun](https://bun.sh) (lockfile is `bun.lock`)
- Android device or emulator for development builds

### Install

```bash
bun install
```

### Development

```bash
# Start the Expo dev server
bun start

# Run on Android (requires a development build)
bun run android

# Type-check
bunx tsc --noEmit

# Lint
bunx expo lint

# Run all tests
bun test
```

### Build

MONO uses [EAS Build](https://docs.expo.dev/eas/) for cloud builds:

```bash
bunx eas-cli build --platform android --profile preview
```

## Design System

Twelve tokens. Colour follows meaning, never decoration.

```
bg         #0A0A0A    App background
surface    #111111    Sunken areas
card       #171717    Cards, inputs
raised     #202020    Pressed, selected tiles
text       #F5F5F5    Primary text, icons
textSecond #A3A3A3    Secondary text
textMeta   #8A8A8A    Small captions (AA 5.6:1)
textDisabled #737373  Disabled / placeholder
border     #2B2B2B    Hairlines
accent     #C7CDD6    Silver: charts, progress, icon discs
positive   #4ADE80    Income, gains (+)
negative   #FF6B6B    Losses, over-budget, errors (−)
```

> See [`docs/DESIGN.md`](docs/DESIGN.md) for the full specification.

## Database

All data stays on-device. The schema starts at v1 and migrates forward automatically:

| Migration | Change |
|---|---|
| v2 | Receipt scan source |
| v3 | Import app settings |
| v4 | One forex account guard |
| v5 | More currencies |
| v6 | FX auto-update default on |
| v7 | Goal progress clamp |
| v8 | Category guards & icons |
| v9 | Transaction locations |
| v10 | Notifications inbox |
| v11 | Import queue & merchant memory |
| v12 | NFC card links & adjustment categories |
| v13 | Subcategories |

## Testing

Two Jest projects run against the real SQLite schema (via better-sqlite3 in-memory):

```
node        2000+ tests   Domain logic, AI pipeline, validation, migrations
components  1000+ tests   React components, screens, accessibility
```

```bash
# Run everything
bun test

# Run one project
bunx jest --selectProjects node
bunx jest --selectProjects components

# Run a specific file
bunx jest src/features/ai_chat/__tests__/interpret.test.ts
```

## AI Chat Pipeline

```
User message
  → buildRequest()     System prompt + accounts/categories/subcategories → Gemini
  → parseAiResponse()  Zod strict schema validation
  → processResponse()  Match names → ids, resolve dates, check amounts
  → evaluateDrafts()   Balance validation (the manual form's own rules)
  → Draft cards        Review → Save (one exclusive SQLite transaction)
```

The model only proposes; every check is the app's own logic. Nothing is saved until the user taps **Simpan**.

## License

[MIT](LICENSE)
