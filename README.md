<p align="center">
  <img src="assets/brand/mono-lockup.png" alt="MONO Finance" width="240" />
</p>

<p align="center">
  <strong>Premium, local-only personal finance app for Android</strong><br/>
  Charcoal &amp; gold · Expo + SQLite · 100% offline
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

**MONO** is a personal finance tracker built for the Indonesian market. Every transaction, budget and goal lives on-device in SQLite — no account, no cloud sync, no analytics. The design system is strictly monochrome with a single gold accent; colour is never the only signal.

## Features

| Feature | Description |
|---|---|
| **Dashboard** | Net worth, cash flow chart (custom SVG), account carousel, budget & goal summaries |
| **Transactions** | Add/edit with categories, subcategories, notes & location; filter, search, stats |
| **AI Chat** | Natural language entry via Google Gemini — *"kopi 25rb pake gopay"* becomes a draft |
| **Receipt Scan** | Camera capture → ML Kit OCR → AI tidying → draft |
| **Budgets** | Per-category monthly limits, over-budget alerts, recurring carry-over |
| **Goals** | Savings targets with progress tracking |
| **Accounts** | Bank, cash, e-wallet, savings; multi-currency Valas with live exchange rates |
| **NFC Card Link** | Tap an e-money card to link it to an account |
| **Notification Import** | Auto-import transactions from banking app notifications |
| **Recurring** | Fixed expenses with due-date reminders |
| **Reports & Summary** | Trends, category breakdown, spending calendar, running net chart |
| **AI Analysis** | Spending insights and budget recommendations |
| **Backup & Restore** | Local file export with integrity validation |
| **i18n** | Indonesian (primary) and English |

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

Twelve colour tokens. Colour follows **meaning**, never decoration.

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
accent     #E3C27A    Gold: charts, progress, icon discs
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
