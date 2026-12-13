# Security Policy

## Credential & Secret Handling

**Negar AI Studio (`negar-ai-studio`) ships with zero default, embedded, or hardcoded API keys.**

- **Server-Side Gemini Credentials**: `GEMINI_API_KEY` is read strictly on the backend (`server.ts`) via `process.env.GEMINI_API_KEY` and is never exposed in Vite client bundles (`VITE_*`) or browser storage.
- **Third-Party Provider Keys**: Optional OpenAI-compatible gateways (OpenAI, OpenRouter, Hoosha, AvalAI, GapGPT, MetisAI) start completely blank (`""`). Any key you enter in Settings is saved locally on your own device and sent over HTTPS through the backend proxy.
- **SSRF & Proxy Hardening**: Outbound third-party proxy routes validate URL schemes (`http:`/`https:`) and block loopback, private, and link-local IP ranges (`127.0.0.1`, `169.254.0.0/16`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `.internal`, `.local`).
- **Offline-First Local Persistence**: Chats, projects, generated media, and AI memory stay locally on your browser via IndexedDB and `localStorage`—no external analytics or telemetry servers are contacted.

## Reporting a Vulnerability

If you discover a security vulnerability, credential leak, or unsafe behavior:

1. **Do not** open a public issue containing exploit details or exposed secrets.
2. Report the issue privately to the repository maintainers via GitHub Security Advisories (**Security -> Advisories -> Report a vulnerability**).
3. Include clear reproduction steps, affected files or routes, and expected impact so we can verify and patch quickly.

## Supported Versions

Only the latest release on the default branch receives active security patches.
