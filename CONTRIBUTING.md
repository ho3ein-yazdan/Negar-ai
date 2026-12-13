# Contributing to Negar AI Studio

Thank you for your interest in contributing to **Negar AI Studio** (`negar-ai-studio`)!

## Getting Started

1. Fork the repository and create a new feature or fix branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and add your local `GEMINI_API_KEY` (never commit `.env` or any real credentials):
   ```bash
   cp .env.example .env
   ```
4. Start the development server (Express + Vite middleware on port `3000`):
   ```bash
   npm run dev
   ```

## Quality Checks

Before opening a pull request, ensure both TypeScript checking and the production Vite build succeed cleanly:

```bash
npm run lint
npm run build
```

## Contribution Guidelines

- **Keep secrets out of code**: Never hardcode API keys, tokens, sample credentials, or private URLs anywhere in source files or tests.
- **Respect bilingual RTL/LTR support**: New UI controls and views should support both Persian (`fa`, RTL) and English (`en`, LTR) cleanly using CSS logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`).
- **Avoid browser blocking dialogs**: Use the built-in in-app `StudioModal` and `ToastStack` instead of `window.alert`, `window.confirm`, `window.prompt`, or `window.open`.
- **Keep PRs focused**: Describe what changed, why it matters, and how you tested it.
