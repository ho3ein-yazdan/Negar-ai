# Negar AI Studio (`negar-ai-studio`)

🌐 **Language:** **English** | [فارسی (Persian)](./README.fa.md)

A modular, open-source, bilingual (**Persian RTL** & **English LTR**) multimodal creative studio built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Express**, and the official **`@google/genai`** SDK (**Gemini Interactions API**, **Live API v1beta**, and **Expressive TTS / Transcribe**).

[![CI](https://github.com/your-username/negar-ai-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/your-username/negar-ai-studio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-d4af37.svg)](./LICENSE)
[![Node.js >=20](https://img.shields.io/badge/Node.js-%3E%3D20-3c873a.svg)](https://nodejs.org/)

> **Zero Default Keys & Zero Pre-Filled Credits**: This repository contains **zero hardcoded or default API keys**. Your `GEMINI_API_KEY` stays strictly on your Node/Express server via `.env`. Until an active API key is verified, the credits indicator and dashboard show **Not Connected** with zero pre-seeded quotas, and automatically query live provider balance/models as soon as a valid key is configured. Chats, media projects, subtitles, and AI memory are stored locally in your browser using **IndexedDB** + `localStorage`.

---

## Key Capabilities

### 1. Multimodal Chat & Persistent Memory
- **Streaming Interactions API**: Multi-turn conversations (`previous_interaction_id`), configurable reasoning depth (`auto`, `low`, `medium`, `high`), optional **Google Search grounding** with inline citations, and multimodal attachments (images, audio, video, PDF, text).
- **Multi-Chat Workspace**: Create, search, filter (`Active`, `Pinned`, `Archived`), rename, pin, archive, and delete chat threads.
- **Persistent AI Memory**: Automatically extracts user style/context notes and lets you toggle, edit, categorize, or search memory entries injected into system instructions.
- **One-Click Read Aloud**: Synthesize natural speech directly inside chat replies.

### 2. Live Voice, Simultaneous Translation & Live Transcription
- **WebSocket Bridge (`/ws/live`)**: Real-time 16 kHz PCM microphone capture and gapless 24 kHz audio playback via `@google/genai` `v1beta` Live API.
- **Three Live Modes**:
  - **Live Voice** (`gemini-4-live`)
  - **Live Speech-to-Speech Translation** (`gemini-4-live-translate`)
  - **Live Dictation / Transcription** (`gemini-3.5-transcribe-live`)

### 3. Image Studio & 10 Starter Prompts
- Supports **Flux Free** (zero billing required), **`gemini-nano-banana-2.1`**, **`gemini-3.1-flash-lite-image`**, **`gemini-3.1-flash-image`**, and **`gemini-3-pro-image`**.
- Controls for aspect ratios (`1:1` through `21:9`), quality (`1K`, `2K`, `4K`), image-to-image reference uploads, project organization, lightbox zoom, and 10 curated starter prompts.

### 4. AI Video Director & Google Flow Prompt Bridge
- Background video generation via **`gemini-omni-1.2-flash`** (`3s`–`15s`, `360p`–`4K`, `16:9` / `9:16`), first-frame image-to-video uploads, camera movement presets, multi-turn video iteration (`previous_interaction_id`), and credit cost estimation.
- **1-Click Google Flow Bridge**: Polishes prompts into cinematic English director instructions and copies them cleanly for Google Flow.

### 5. Image Filter Studio, Auto-Subtitles & Expressive TTS
- **Unified Canvas Filter Studio & AI Edit**: Real-time sliders (brightness, contrast, saturation, blur, sepia, hue, grayscale, invert), presets, PNG export, and prompt-driven AI image editing.
- **Auto-Subtitles & Audio Transcription**: Extract structured timed cues (`start`, `end`, `text`), edit cues in an interactive timeline, export `.srt` files, or run verbatim transcription (`gemini-3.5-transcribe`).
- **Expressive TTS & Podcast Studio**: Single-speaker narration (`gemini-3.8-flash-lite-tts`) and dual-speaker dialogue/podcast mode (`gemini-3.8-flash-tts`) returning studio `.wav` audio.

### 6. Humanoid Robot Workshop & Real Server-Side Cancellation
- Long-running image, video, AI edit, and subtitle jobs render an animated workshop companion across **6 environments**, **8 robot activities**, and prompt-aware quips with live ETA and progress.
- **Real Server Cancellation**: Every workshop job exposes a cancel action that aborts the local HTTP request **and** calls `client.interactions.cancel(interactionId)` on the server.

### 7. Multi-Provider Routing, Themes & Fonts
- **Multi-Provider Support**: Official **Google Gemini** backend default alongside OpenAI-compatible regional and international gateways (**OpenAI**, **OpenRouter**, **Hoosha**, **AvalAI**, **GapGPT**, **MetisAI**) plus a built-in **Cloudflare Worker Proxy** generator (`Api-Revision` & `x-goog-api-key` CORS support).
- **11 Themes & 12 Persian Fonts**: Launches in **Ancient Iran · Cyrus** (`achaemenid-cyrus`) with switchable dark/light palettes and 12 curated Persian/bilingual typefaces.

---

## Project Structure

```text
negar-ai-studio/
├── server.ts                       # Express API + WebSocket Live API bridge + Vite SSR/static host
├── index.html                      # HTML entry with Google Fonts & RTL/theme bootstrap
├── metadata.json                   # App manifest & permissions
├── package.json                    # Scripts & dependencies
├── tsconfig.json                   # TypeScript configuration
├── vite.config.ts                  # Vite bundler & Tailwind CSS v4 setup
├── .env.example                    # Safe environment variable template (no real keys)
├── README.md                       # English repository documentation
├── README.fa.md                    # Persian (فارسی) repository documentation
├── docs/
│   ├── ARCHITECTURE.md             # System architecture, key verification & storage design
│   ├── ARCHITECTURE.fa.md          # Persian architecture & key/credits lifecycle guide
│   ├── CLOUDFLARE_WORKER.md        # Step-by-step CORS proxy setup for restricted networks
│   └── CLOUDFLARE_WORKER.fa.md     # Persian Cloudflare Worker proxy setup guide
├── .github/
│   ├── workflows/ci.yml            # Type-check & production build CI
│   ├── ISSUE_TEMPLATE/             # Bug report & feature request forms
│   └── pull_request_template.md    # Pull request checklist
└── src/
    ├── App.tsx                     # Root workspace shell, sidebar, topbar & job orchestration
    ├── index.css                   # Tailwind entry & custom theme import
    ├── types.ts                    # Shared TypeScript interfaces
    ├── styles/themes.css           # 11 themes, 12 fonts, Achaemenid & Robot Workshop CSS
    ├── services/
    │   ├── geminiInteractions.ts   # Typed client wrappers for /api/* routes
    │   ├── providers.ts            # Provider presets, credit calculators & Worker template
    │   ├── storage.ts              # IndexedDB blob offloading + localStorage persistence
    │   └── sfx.ts                  # Web Audio API UI sound synthesizer
    ├── components/
    │   ├── LiveVoiceDrawer.tsx     # 16kHz PCM mic capture & 24kHz WebSocket audio playback
    │   ├── RobotWorkshopOverlay.tsx# Animated job overlay with real server cancellation
    │   ├── SectionHero.tsx         # Section banner component
    │   ├── StudioModals.tsx        # In-app modal, theme/font pickers & toast stack
    │   └── TopbarCreditsPill.tsx   # Live quota & balance indicator
    └── views/
        ├── ChatView.tsx
        ├── ImageStudioView.tsx
        ├── VideoStudioView.tsx
        ├── EditSubtitleView.tsx
        ├── MemoryView.tsx
        ├── CreditsView.tsx
        └── SettingsView.tsx
```

---

## Quick Start

### Prerequisites
- **Node.js `>= 20`** (Node.js `22+` recommended for running `server.ts` natively in production or via `tsx`)
- A **Google Gemini API key** from Google AI Studio (optional if you only plan to use Flux Free image generation or third-party OpenAI-compatible providers)

### 1. Clone & Install

```bash
git clone https://github.com/your-username/negar-ai-studio.git
cd negar-ai-studio
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and add your Gemini API key:

```bash
cp .env.example .env
```

Edit `.env`:

```env
GEMINI_API_KEY="your-real-gemini-api-key"
PORT=3000
APP_URL="http://localhost:3000"
```

> **Note**: `.env` is ignored by Git (`.gitignore`). Never commit `.env` or place API keys in client-side `VITE_*` variables.

### 3. Run in Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Production Build & Verification

```bash
npm run lint    # Runs tsc --noEmit
npm run build   # Builds frontend bundle into dist/
NODE_ENV=production npx tsx server.ts
```

*(If running on Node.js `>= 22.6` with native TypeScript execution, `NODE_ENV=production node server.ts` also works directly.)*

---

## Documentation

- [**Persian README (راهنمای فارسی)**](./README.fa.md) — Full Persian documentation, quick-start instructions, and security overview.
- [**Architecture & API Design**](./docs/ARCHITECTURE.md) ([فارسی](./docs/ARCHITECTURE.fa.md)) — Detailed breakdown of Interactions API endpoints, `v1beta` live/audio routing, key/credit verification lifecycle, IndexedDB dehydration, and security boundaries.
- [**Cloudflare Worker Proxy Guide**](./docs/CLOUDFLARE_WORKER.md) ([فارسی](./docs/CLOUDFLARE_WORKER.fa.md)) — Deploy a zero-cost CORS proxy for regions requiring relay routing.
- [**Contributing Guide**](./CONTRIBUTING.md) — Development workflow and PR checklist.
- [**Security Policy**](./SECURITY.md) — Credential isolation details and vulnerability disclosure.

---

## License

Released under the [MIT License](./LICENSE).
