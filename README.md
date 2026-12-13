# Negar AI Studio (`negar-ai-studio`)

🌐 **Language:** **English** | [فارسی (Persian)](./README.fa.md)

A modular, open-source, bilingual (**Persian RTL** & **English LTR**) multimodal creative studio built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Express**, and the official **`@google/genai`** SDK (**Gemini Interactions API**, **Live API v1beta**, and **Expressive TTS / Transcribe**).

[![Release v1.0.1](https://img.shields.io/badge/Release-v1.0.1-d4af37.svg)](./CHANGELOG.md)
[![CI](https://github.com/your-username/negar-ai-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/your-username/negar-ai-studio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-d4af37.svg)](./LICENSE)
[![Node.js >=20.19](https://img.shields.io/badge/Node.js-%3E%3D20.19-3c873a.svg)](https://nodejs.org/)

> **Zero Default Keys & Zero Pre-Filled Credits**: This repository contains **zero hardcoded or default API keys**. Your `GEMINI_API_KEY` stays strictly on your Node/Express server via `.env`. Until an active API key is verified, the credits indicator and dashboard show **Not Connected** with zero pre-seeded quotas, and automatically query live provider balance/models as soon as a valid key is configured. Chats, media projects, subtitles, and AI memory stay locally in your browser using **IndexedDB** + `localStorage`.

---

## Live Demo & Real UI Showcase

![Negar AI Studio Interactive Walkthrough](./docs/media/negar-ai-studio-demo.gif)

🎬 **[Watch Full Walkthrough Video (MP4)](./docs/media/negar-ai-studio-demo.mp4)** — Real end-to-end recording navigating Chat, Image Studio, Video Director, Filter/Subtitles/TTS, Credits Verification, and bilingual Settings.

| AI Chat Workspace (Persian RTL · Cyrus Theme) | Image Studio & 10 Starter Prompts |
| :---: | :---: |
| ![AI Chat Workspace](./docs/media/01-chat-workspace.png) | ![Image Studio](./docs/media/02-image-studio.png) |
| **Video Director & Google Flow Bridge** | **Filter Studio, Auto-Subtitles & Expressive TTS** |
| ![Video Director](./docs/media/03-video-director.png) | ![Edit Subtitles & TTS](./docs/media/04-edit-subtitle-tts.png) |
| **Live API Verification & Model Pricing** | **Providers, Iran Net & English LTR Mode** |
| ![Credits & Pricing](./docs/media/05-credits-pricing.png) | ![Settings English LTR](./docs/media/06-settings-english-ltr.png) |

---

## Key Capabilities

### 1. Multimodal Chat & Persistent Memory
- **Streaming Interactions API**: Multi-turn conversations (`previous_interaction_id`), configurable reasoning depth (`auto`, `low`, `medium`, `high`), optional **Google Search grounding** with sanitized inline citations, and multimodal attachments (images, audio, video, PDF, text).
- **Multi-Chat Workspace**: Create, search, filter (`Active`, `Pinned`, `Archived`), rename, pin, archive, and delete chat threads.
- **Persistent AI Memory**: Automatically extracts user style/context notes and lets you toggle, edit, categorize, or search memory entries injected into system instructions.
- **One-Click Read Aloud**: Synthesize natural speech directly inside chat replies.

### 2. Live Voice, Simultaneous Translation & Live Transcription
- **WebSocket Bridge (`/ws/live`)**: Real-time `16 kHz PCM` microphone capture and gapless `24 kHz` audio playback via `@google/genai` `v1beta` Live API.
- **Three Live Modes**: **Live Voice** (`gemini-4-live`), **Live Speech-to-Speech Translation** (`gemini-4-live-translate`), and **Live Dictation / Transcription** (`gemini-3.5-transcribe-live`).

### 3. Image Studio & 10 Starter Prompts
- Supports **Flux Free** (zero billing required), **`gemini-nano-banana-2.1`**, **`gemini-3.1-flash-lite-image`**, **`gemini-3.1-flash-image`**, and **`gemini-3-pro-image`**.
- Controls for aspect ratios (`1:1` through `21:9`), quality (`1K`, `2K`, `4K`), image-to-image reference uploads, project organization, lightbox zoom, and 10 curated starter prompts.

### 4. AI Video Director & Google Flow Prompt Bridge
- Background video generation via **`gemini-omni-1.2-flash`** (`3s`–`15s`, `360p`–`4K`, `16:9` / `9:16`), first-frame image-to-video uploads, camera movement presets, multi-turn video iteration (`previous_interaction_id`), and credit cost estimation.
- **1-Click Google Flow Bridge**: Polishes scene ideas into cinematic English director instructions ready for Google Flow.

### 5. Image Filter Studio, Auto-Subtitles & Expressive TTS
- **Unified Canvas Filter Studio & AI Edit**: Real-time sliders (brightness, contrast, saturation, blur, sepia, hue, grayscale, invert), presets, PNG export, and prompt-driven AI image editing.
- **Auto-Subtitles & Audio Transcription**: Extract structured timed cues (`start`, `end`, `text`), edit cues in an interactive timeline, export `.srt` files, or run verbatim transcription (`gemini-3.5-transcribe`).
- **Expressive TTS & Podcast Studio**: Single-speaker narration (`gemini-3.8-flash-lite-tts`) and dual-speaker dialogue/podcast mode (`gemini-3.8-flash-tts`) returning studio `.wav` audio.

### 6. Humanoid Robot Workshop & Real Server-Side Cancellation
- Long-running image, video, AI edit, and subtitle jobs render an animated workshop companion across **6 environments**, **8 robot activities**, and prompt-aware quips with live ETA and progress.
- **Real Server Cancellation**: Every workshop job exposes a cancel action that aborts the local HTTP request **and** calls `client.interactions.cancel(interactionId)` on the server.

### 7. Multi-Provider Routing, 11 Themes & 12 Persian Fonts
- Official **Google Gemini** backend default alongside OpenAI-compatible gateways (**OpenAI**, **OpenRouter**, **Hoosha**, **AvalAI**, **GapGPT**, **MetisAI**) plus a built-in **Cloudflare Worker Proxy** generator (`Api-Revision` & `x-goog-api-key` CORS support).
- Launches in **Ancient Iran · Cyrus** (`achaemenid-cyrus`) with 11 switchable dark/light themes and 12 Persian/bilingual typefaces.

---

## Installation & Quick Start

### Prerequisites
- **Node.js `>= 20.19`** (`22+` recommended for production runs)
- **Bun** (recommended, matches `bun.lock` used in CI) or **npm**
- A **Google Gemini API key** from Google AI Studio (optional if you only use **Flux Free** image generation or third-party OpenAI-compatible gateways)

### 1. Clone & Install

```bash
git clone https://github.com/your-username/negar-ai-studio.git
cd negar-ai-studio
bun install --frozen-lockfile   # or: npm install
```

### 2. Configure `.env` (Server-Only Secrets)

```bash
cp .env.example .env
```

Edit `.env`:

```env
GEMINI_API_KEY="your-real-gemini-api-key"
PORT=3000
APP_URL="http://localhost:3000"
```

> Never commit `.env` or place secret keys in `VITE_*` client variables.

### 3. Run Locally or in Production

```bash
# Development (Express API + WebSocket + Vite middleware on port 3000)
npm run dev

# Verification & Production Build
npm run lint    # TypeScript type-check (tsc --noEmit)
npm test        # Automated API, SSRF, and zero-key security tests
npm run build   # Build production bundle into dist/
NODE_ENV=production npx tsx server.ts
```

*(On Node.js `>= 22.6`, `NODE_ENV=production node server.ts` also executes `server.ts` directly.)*

---

## Connecting APIs & Credits Inquiry

### Option A: Official Google Gemini (Server `.env`)
1. Set `GEMINI_API_KEY` in `.env` and start/restart the server.
2. Negar AI Studio verifies the key via `POST /api/providers/sync` -> `client.models.list()`.
3. Until verified, the top bar and Credits view show **Not Connected** with zero pre-filled balances. Once verified, status switches to **API Connected** and unlocks Chat, Live Audio/Translate, Gemini Image, Video Director, Subtitles, and Expressive TTS.

### Option B: OpenAI, OpenRouter & Iranian National Net Gateways
1. Open **Settings & Iran Net** (`تنظیمات و نت ملی`).
2. Select **OpenAI**, **OpenRouter**, **Hoosha**, **AvalAI**, **GapGPT**, or **MetisAI** (or switch quickly to Iran Net routing).
3. Enter your gateway API key and click **Verify & Query Credits** (`تایید و استعلام کردیت`).
4. The app automatically queries available models and live account balance (where supported by the gateway). Clearing the key immediately reverts the provider to **Not Connected**.

### Option C: Cloudflare Worker Proxy (Restricted Networks)
Follow the [Cloudflare Worker Proxy Guide](./docs/CLOUDFLARE_WORKER.md) ([فارسی](./docs/CLOUDFLARE_WORKER.fa.md)) to deploy a zero-cost relay worker and paste its `*.workers.dev` URL into **Settings -> Quick-Apply Cloudflare Worker URL**.

---

## How to Use Core Features

1. **Chat & AI Memory**: Select a model (`gemini-4-hydrogen` for fast multimodal chat, `gemini-4-carbon` for deeper reasoning), toggle **Google Search** for cited web answers, attach files (`image/audio/video/PDF`), and review saved notes inside **AI Memory**.
2. **Live Voice / Simultaneous Translation**: Click **Live Voice** or **Live Translate** in the sidebar/hero to open the WebSocket audio drawer (`16 kHz` mic capture -> `24 kHz` live response).
3. **Image Studio**: Choose **Flux Free** (no billing needed) or Gemini Image models, set ratio/resolution, optionally upload a reference image for **Img2Img**, or pick from the **10 Starter Prompts**.
4. **Video Director & Google Flow**: Pick duration (`3s`–`15s`) and resolution (`360p`–`4K`), optionally upload a first frame, and monitor or cancel jobs inside the **Robot Workshop**—or click **Google Flow Prompt Bridge** to polish a ready-to-paste English director prompt.
5. **Edit, Subtitles & TTS**: Adjust real-time Canvas filters and export PNGs, upload audio/video to generate editable `.srt` subtitles, or synthesize single-voice narration and two-speaker podcasts as `.wav` downloads.

---

## Testing, CI & Security

Negar AI Studio includes automated verification across every commit and pull request:

- **Automated API & Security Tests (`npm test`)**: Exercises `tests/api-security.test.ts` against the live Express app (`createStudioServer`) to verify:
  - Strict **SSRF protection** (`src/services/urlSafety.ts`) blocking loopback, RFC1918, cloud metadata (`169.254.169.254`), obfuscated IPv4, and unsafe IPv6 addresses across `baseUrl` and `modelsPath`.
  - **Zero default key / zero pre-filled credit** enforcement when `GEMINI_API_KEY` or third-party keys are unset.
  - **Input & route parameter validation** rejecting malformed `:id` params, NoSQL-style object payloads, and unsafe `javascript:`/`data:` link schemes.
  - **Zero secret leaks** in `/api/health` and source files (`src/`).
- **CI & Dependency Auditing**:
  - `.github/workflows/ci.yml` installs deterministically from `bun.lock` (`bun install --frozen-lockfile`), runs `bun run lint`, `bun run test`, and `bun run build` across Node.js `20` & `22` (`fail-fast: false`), plus `bun audit` and source secret scanning.
  - `.github/dependabot.yml` checks npm and GitHub Actions dependencies weekly.
  - `.github/workflows/release.yml` validates and publishes official tagged releases (`v*.*.*`).

---

## Project Structure

```text
negar-ai-studio/
├── server.ts                       # Express API + WebSocket Live API bridge + createStudioServer
├── CHANGELOG.md                    # Official version history (v1.0.0+)
├── README.md / README.fa.md        # Bilingual English & Persian documentation
├── CONTRIBUTING.md / SECURITY.md   # Contributor guidelines & private vulnerability policy
├── LICENSE                         # MIT License
├── .env.example                    # Safe environment variable template (no real keys)
├── tests/
│   └── api-security.test.ts        # Automated API, SSRF & zero-key security test suite
├── docs/
│   ├── media/                      # Real UI screenshots + MP4/GIF walkthrough demo
│   ├── ARCHITECTURE.md / .fa.md    # Architecture & key/credits lifecycle docs
│   └── CLOUDFLARE_WORKER.md / .fa.md
├── .github/
│   ├── dependabot.yml              # Weekly npm & Actions security updates
│   ├── workflows/ci.yml            # Lint, API security tests, build, bun audit & secret scan
│   ├── workflows/release.yml       # Automated v*.*.* GitHub Release & tarball packaging
│   ├── ISSUE_TEMPLATE/             # Bug report, feature request & security advisory links
│   └── pull_request_template.md    # Pull request verification checklist
└── src/
    ├── App.tsx                     # Root workspace shell, topbar, sidebar & job orchestration
    ├── types.ts                    # Shared TypeScript interfaces
    ├── styles/themes.css           # 11 themes, 12 fonts, Achaemenid & Robot Workshop CSS
    ├── services/
    │   ├── urlSafety.ts            # Shared SSRF, interaction ID & href sanitization guards
    │   ├── geminiInteractions.ts   # Typed client wrappers for /api/* routes
    │   ├── providers.ts            # Provider presets, credit calculators & Worker template
    │   ├── storage.ts              # IndexedDB blob offloading + localStorage persistence
    │   └── sfx.ts                  # Web Audio API UI sound synthesizer
    ├── components/                 # LiveVoiceDrawer, RobotWorkshopOverlay, TopbarCreditsPill, Modals
    └── views/                      # Chat, Image, Video, Edit/Subtitle/TTS, Memory, Credits, Settings
```

---

## Releases, Maintenance & Community

- **Current Release**: **[`v1.0.1`](./CHANGELOG.md)** — Official open-source release. See [CHANGELOG.md](./CHANGELOG.md) for transparent version history.
- **Contribute**: Bug reports, translations, new themes, and Pull Requests are welcome! Check [CONTRIBUTING.md](./CONTRIBUTING.md) and use our [Issue Templates](./.github/ISSUE_TEMPLATE) or [Pull Request Checklist](./.github/pull_request_template.md).
- **Security Reports**: Never disclose secrets or vulnerabilities publicly—follow [SECURITY.md](./SECURITY.md).

---

## License

Released under the [MIT License](./LICENSE).
