# Changelog

All notable changes to **Negar AI Studio (`negar-ai-studio`)** are documented in this file.

This project adheres to [Semantic Versioning](https://semver.org/) and follows the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format.

---

## [v1.0.1] — 2026-12-13

### Fixed
- **GitHub Actions CI & Release Caching**: Replaced `actions/setup-node` `cache: 'npm'` (which failed immediately in 5 seconds because the repository uses `bun.lock` rather than `package-lock.json`) with `oven-sh/setup-bun` (`bun install --frozen-lockfile` + `~/.bun/install/cache` keyed on `bun.lock`).
- **Independent Matrix Runs**: Set `strategy.fail-fast: false` across Node.js `20` and `22` CI jobs so build/test results report independently.
- **Node Engine Alignment**: Updated `engines.node` in `package.json` to `>=20.19.0` to match Vite 8 runtime requirements.

### Chore
- Removed temporary uploaded screenshot file from `public/` for a clean source release tarball.

---

## [v1.0.0] — 2026-12-13 (Official Public Release)

### Added
- **Multimodal Chat & Persistent AI Memory**: Streaming Gemini Interactions API (`previous_interaction_id`), configurable reasoning levels, Google Search grounding with sanitized source citations, multimodal file attachments, chat organization (`Active`, `Pinned`, `Archived`), and editable user memory notes.
- **Live Voice, Simultaneous Translation & Transcription (`/ws/live`)**: Real-time `16 kHz PCM` mic capture and `24 kHz` gapless audio playback for `gemini-4-live`, `gemini-4-live-translate`, and `gemini-3.5-transcribe-live`.
- **Image Studio & Video Director**: Supports Flux Free (zero billing), `gemini-nano-banana-2.1`, Gemini Image models (`1K`/`2K`/`4K`, Img2Img), `gemini-omni-1.2-flash` background video generation (`3s`–`15s`, `360p`–`4K`), and 1-click **Google Flow Prompt Bridge**.
- **Unified Filter Studio, Auto-Subtitles & Expressive TTS**: Live HTML5 Canvas filter controls, AI image edit, structured timed `.srt` subtitle generator, verbatim audio transcription, and single/dual-speaker `.wav` TTS/podcast synthesis.
- **Humanoid Robot Workshop & Server Cancellation**: Animated progress overlay with real server-side `client.interactions.cancel(id)` support.
- **Bilingual UI, Themes & Regional Routing**: Full Persian RTL / English LTR switching, **11 themes** (defaulting to *Ancient Iran · Cyrus*), **12 Persian fonts**, OpenAI-compatible gateways (OpenAI, OpenRouter, Hoosha, AvalAI, GapGPT, MetisAI), and built-in **Cloudflare Worker Proxy** generator.
- **Automated Testing & Release Infrastructure**: Added `tests/api-security.test.ts` (`npm test`), upgraded GitHub Actions CI + Dependabot + automated `v*.*.*` GitHub Release packaging, and added real UI screenshots + demo video in `docs/media/`.

### Security
- **Zero Default API Keys**: Removed all default or pre-seeded credentials; `GEMINI_API_KEY` stays strictly in server-side `.env` (`process.env`).
- **Zero Pre-Filled Credits**: Credits indicators and dashboard initialize as **Not Connected** (`متصل نیست`) with zero fake quotas until an active API key is verified.
- **Hardened SSRF, Path & Input Validation**: Added `src/services/urlSafety.ts` blocking loopback, private, link-local, metadata, obfuscated IPv4, and unsafe IPv6 addresses across all proxy routes (`baseUrl`, `modelsPath`, `balancePath`, Google media URIs), validated interaction IDs, sanitized external citation/portal URLs, and added standard HTTP security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy`).

### Documentation
- Added complete bilingual documentation: `README.md`, `README.fa.md`, `docs/ARCHITECTURE.md`, `docs/ARCHITECTURE.fa.md`, `docs/CLOUDFLARE_WORKER.md`, `docs/CLOUDFLARE_WORKER.fa.md`, `CONTRIBUTING.md`, and `SECURITY.md`.

---

### Publishing a New Release Tag

Maintainers can cut future official GitHub Releases automatically via `.github/workflows/release.yml`:

```bash
git tag -a v1.0.1 -m "Negar AI Studio v1.0.1"
git push origin v1.0.1
```
