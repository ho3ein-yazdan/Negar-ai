# Architecture & Design Overview

🌐 **Language:** **English** | [فارسی (Persian)](./ARCHITECTURE.fa.md)

Negar AI Studio (`negar-ai-studio`) separates a responsive bilingual React SPA from a unified Express + WebSocket backend (`server.ts`) so that server secrets (`GEMINI_API_KEY`) never touch browser code while media persistence stays 100% offline-first on the user's device.

## System Topology

```text
┌──────────────────────────────────────────────────────────────────────┐
│                         Browser (React 19 SPA)                       │
│  · 7 Studio Views + LiveVoiceDrawer + RobotWorkshopOverlay           │
│  · IndexedDB ("negar_studio_media_v1") for heavy base64 media blobs  │
│  · localStorage ("negar_studio_react_v1") for lightweight app state  │
└───────────────┬──────────────────────────────────┬───────────────────┘
                │ HTTP (SSE / JSON)                │ WebSocket (/ws/live)
                ▼                                  ▼
┌──────────────────────────────────────────────────────────────────────┐
│                   Express + WebSocket Server (server.ts)             │
│  · Reads GEMINI_API_KEY exclusively from process.env                 │
│  · Default Interactions Client (ai) -> chat, image, video, cancel    │
│  · v1beta Audio/Live Clients (audioAi, liveAi) -> TTS, transcribe    │
│  · SSRF-guarded proxy for OpenAI-compatible & Iran Net providers     │
│  · Serves Vite middleware in dev & dist/ static bundle in production │
└──────────────────────────────────────────────────────────────────────┘
```

## API Key & Credits Lifecycle (Zero Default Keys)

1. **Unconnected Initial State**: No default or pre-seeded API keys ship with the app, and all provider quotas initialize to `0` (`verified: false`, `remaining: null`).
2. **Not Connected Indicator**:
   - For **Google Gemini**, connected status is enabled only when the server detects `GEMINI_API_KEY` in `.env` **and** `/api/providers/sync` verifies it against `models.list` (`verified: true`).
   - For OpenAI-compatible gateways (OpenAI, OpenRouter, Hoosha, AvalAI, GapGPT, MetisAI), `/api/providers/sync` returns early with zero outbound requests whenever `providerApiKey` is empty.
3. **Automatic Credit & Model Query**: Entering a third-party key in **Settings** (or clicking **Verify & Query Credits**) triggers `/api/providers/sync`, querying live models and account balance when supported by the gateway. Clearing the key immediately reverts the status back to **Not Connected**.

## API & WebSocket Endpoints

| Endpoint | Method / Protocol | Purpose |
| --- | --- | --- |
| `/api/health` | `GET` | Health status and boolean check for configured `GEMINI_API_KEY` |
| `/api/chat/stream` | `POST` (SSE) | Streaming Interactions API chat (`previous_interaction_id`, thinking, Search) or OpenAI-compatible SSE |
| `/api/quips` | `POST` | Prompt-aware witty quips for the Robot Workshop overlay |
| `/api/images/generate` | `POST` | Flux Free, Gemini Image Interactions (`1K`/`2K`/`4K`, Img2Img), or OpenAI-compat images |
| `/api/videos/start` | `POST` | Background video generation (`gemini-omni-1.2-flash`, `3s`–`15s`, `360p`–`4k`) |
| `/api/interactions/:id` | `GET` | Poll async interaction completion and decode output video URIs server-side |
| `/api/interactions/:id/cancel` | `POST` | Cancel active server-side interaction jobs |
| `/api/flow/polish` | `POST` | Rewrite scene ideas into English cinematic prompts for Google Flow |
| `/api/transcribe` | `POST` | Audio file transcription (`gemini-3.5-transcribe` on `v1beta`) |
| `/api/subtitles/generate` | `POST` | Structured timed JSON cues converted into `.srt` subtitles |
| `/api/tts` | `POST` | Single-speaker (`gemini-3.8-flash-lite-tts`) & dual-speaker (`gemini-3.8-flash-tts`) `.wav` audio |
| `/api/providers/sync` | `POST` | Verify active API key, sync live model lists, and query provider balances |
| `/ws/live` | `WebSocket` | Bidirectional 16 kHz -> 24 kHz PCM bridge for `gemini-4-live`, `gemini-4-live-translate`, `gemini-3.5-transcribe-live` |

## Offline-First Media Offloading

Large `data:` URLs (generated images, video clips, attachments) are transparently extracted from state during persistence (`src/services/storage.ts`), stored in **IndexedDB** under `idb:<key>` references, hydrated back into memory on load, and garbage-collected automatically when items or projects are deleted.
