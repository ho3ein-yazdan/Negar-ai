import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type http from 'node:http';
import { createStudioServer } from '../server';
import {
  isSafeExternalUrl,
  isGoogleMediaHost,
  isSafeInteractionId,
  sanitizeHref,
} from '../src/services/urlSafety';

let server: http.Server;
let baseUrl = '';

before(async () => {
  const created = await createStudioServer({ enableVite: false });
  server = created.server;
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

describe('URL Safety & SSRF Protections', () => {
  it('blocks loopback, private, link-local, metadata, obfuscated IPv4, and unsafe IPv6 URLs', () => {
    const blocked = [
      'http://127.0.0.1:3000',
      'http://localhost/admin',
      'http://sub.localhost:8080',
      'http://169.254.169.254/latest/meta-data/',
      'http://metadata.google.internal/computeMetadata/v1/',
      'http://10.0.0.1/api',
      'http://172.16.0.5/api',
      'http://192.168.1.10/api',
      'http://100.64.0.1/api',
      'http://0.0.0.0:3000',
      'http://[::1]:8080',
      'http://[::ffff:127.0.0.1]/secret',
      'http://[fe80::1]/',
      'http://[fc00::1]/',
      'http://2130706433/',
      'http://0x7f000001/',
      'http://0177.0.0.1/',
      'http://user:pass@api.openai.com/v1',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'ftp://example.com',
      '',
    ];
    for (const url of blocked) {
      assert.equal(isSafeExternalUrl(url), false, `Expected blocked URL: ${url}`);
    }
  });

  it('allows legitimate public HTTPS provider & worker URLs', () => {
    const allowed = [
      'https://api.openai.com/v1',
      'https://openrouter.ai/api/v1',
      'https://my-relay.example.workers.dev',
      'https://generativelanguage.googleapis.com',
    ];
    for (const url of allowed) {
      assert.equal(isSafeExternalUrl(url), true, `Expected allowed URL: ${url}`);
    }
  });

  it('restricts server-side Google media credential forwarding to *.googleapis.com HTTPS hosts', () => {
    assert.equal(isGoogleMediaHost('https://generativelanguage.googleapis.com/v1beta/files/abc'), true);
    assert.equal(isGoogleMediaHost('http://generativelanguage.googleapis.com/v1beta/files/abc'), false);
    assert.equal(isGoogleMediaHost('https://evil.example.com/v1beta/files/abc'), false);
    assert.equal(isGoogleMediaHost('https://169.254.169.254/latest/meta-data/'), false);
  });

  it('sanitizes external links and interaction IDs cleanly', () => {
    assert.equal(sanitizeHref('https://example.com/path?a=1'), 'https://example.com/path?a=1');
    assert.equal(sanitizeHref('javascript:alert(1)'), undefined);
    assert.equal(sanitizeHref('data:text/html,<script>alert(1)</script>'), undefined);

    assert.equal(isSafeInteractionId('int_123-abc.456'), true);
    assert.equal(isSafeInteractionId('../../etc/passwd'), false);
    assert.equal(isSafeInteractionId('..'), false);
    assert.equal(isSafeInteractionId('id?extra=1'), false);
  });
});

describe('Express API Security & Zero-Default-Key Safeguards', () => {
  it('returns security headers and never exposes secret keys on /api/health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(res.headers.get('x-powered-by'), null);

    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.ok, true);
    assert.equal(typeof body.hasGeminiKey, 'boolean');
    assert.equal('GEMINI_API_KEY' in body, false);
    assert.equal('apiKey' in body, false);
  });

  it('returns Not Connected (zero pre-filled credits) when third-party provider key is empty', async () => {
    const res = await fetch(`${baseUrl}/api/providers/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'openrouter',
        baseUrl: 'https://openrouter.ai/api/v1',
        providerApiKey: '',
      }),
    });
    assert.equal(res.status, 200);
    const json = (await res.json()) as any;
    assert.equal(json.hasKey, false);
    assert.equal(json.liveApiVerified, false);
    assert.deepEqual(json.pricing, []);
    assert.equal(json.balance?.verified, false);
    assert.equal(json.balance?.remaining, null);
  });

  it('returns Not Connected for Google provider when server GEMINI_API_KEY is unset', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = '';
    try {
      const res = await fetch(`${baseUrl}/api/providers/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'google' }),
      });
      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.hasKey, false);
      assert.equal(json.liveApiVerified, false);
      assert.deepEqual(json.pricing, []);
      assert.equal(json.balance?.verified, false);
      assert.equal(json.balance?.remaining, null);
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it('blocks SSRF attempts via baseUrl and modelsPath across image, video, and sync routes', async () => {
    const syncBaseRes = await fetch(`${baseUrl}/api/providers/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'openai',
        baseUrl: 'http://169.254.169.254/latest/meta-data/',
        providerApiKey: 'test-token',
      }),
    });
    assert.equal(syncBaseRes.status, 400);

    const syncModelsPathRes = await fetch(`${baseUrl}/api/providers/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        modelsPath: 'http://127.0.0.1:3000/api/health',
        providerApiKey: 'test-token',
      }),
    });
    assert.equal(syncModelsPathRes.status, 400);

    const imgSsrfRes = await fetch(`${baseUrl}/api/images/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'google',
        model: 'gemini-3.1-flash-image',
        prompt: 'test',
        baseUrl: 'http://[::1]:8080',
      }),
    });
    assert.equal(imgSsrfRes.status, 400);

    const vidSsrfRes = await fetch(`${baseUrl}/api/videos/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'test',
        baseUrl: 'http://2130706433/',
      }),
    });
    assert.equal(vidSsrfRes.status, 400);
  });

  it('rejects malformed interaction IDs and non-string input injection payloads with HTTP 400', async () => {
    const badIdGet = await fetch(`${baseUrl}/api/interactions/bad%20id%3Ffoo%3D1`);
    assert.equal(badIdGet.status, 400);

    const badIdCancel = await fetch(`${baseUrl}/api/interactions/bad%24id%3Bdrop/cancel`, { method: 'POST' });
    assert.equal(badIdCancel.status, 400);

    const nosqlPrompt = await fetch(`${baseUrl}/api/images/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: { $gt: '' } }),
    });
    assert.equal(nosqlPrompt.status, 400);

    const badChatTypes = await fetch(`${baseUrl}/api/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: { bad: true }, history: 'not-array' }),
    });
    assert.equal(badChatTypes.status, 400);

    const badTts = await fetch(`${baseUrl}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'single', text: 12345 }),
    });
    assert.equal(badTts.status, 400);
  });
});

describe('Source Secret & Unsafe Sink Audit', () => {
  it('contains zero hardcoded API keys or raw HTML injection sinks in src/', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx|css)$/.test(entry.name)) files.push(full);
      }
    };
    walk(srcRoot);

    const secretPattern = /(AIza[0-9A-Za-z_-]{15,}|ghp_[0-9A-Za-z]{15,}|sk-[0-9A-Za-z_-]{10,}|dangerouslySetInnerHTML)/;
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      assert.equal(secretPattern.test(content), false, `Disallowed secret or sink pattern in ${file}`);
    }
  });
});
