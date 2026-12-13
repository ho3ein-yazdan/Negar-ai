# Cloudflare Worker Proxy Guide

🌐 **Language:** **English** | [فارسی (Persian)](./CLOUDFLARE_WORKER.fa.md)

If your deployment server is located in a network region where direct access to `https://generativelanguage.googleapis.com` is restricted, **Negar AI Studio** includes a ready-to-deploy **Cloudflare Worker** reverse proxy template with full CORS and header forwarding support (`Api-Revision`, `x-goog-api-key`, `Authorization`, and resumable upload headers).

## Deployment Steps

1. Sign in to the [Cloudflare Dashboard](https://dash.cloudflare.com/) and navigate to **Workers & Pages -> Create -> Create Worker**.
2. Name your worker (for example, `negar-gemini-proxy`) and click **Deploy**.
3. Click **Edit code**, paste the script below (also copyable directly inside the app under **Settings -> Cloudflare Worker Proxy**), and click **Deploy**:

```javascript
export default {
  async fetch(request) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-goog-api-key, Authorization, Api-Revision, X-Goog-Upload-Protocol, X-Goog-Upload-Command, X-Goog-Upload-Header-Content-Length, X-Goog-Upload-Header-Content-Type, X-Goog-Upload-Offset',
      'Access-Control-Expose-Headers': 'x-goog-upload-url, X-Goog-Upload-URL',
    };
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    const url = new URL(request.url);
    const targetUrl = 'https://generativelanguage.googleapis.com' + url.pathname + url.search;
    const cleanHeaders = new Headers();
    const ct = request.headers.get('content-type');
    if (ct) cleanHeaders.set('Content-Type', ct);
    const gKey = request.headers.get('x-goog-api-key');
    if (gKey) cleanHeaders.set('x-goog-api-key', gKey);
    const auth = request.headers.get('authorization');
    if (auth) cleanHeaders.set('Authorization', auth);
    const apiRev = request.headers.get('api-revision');
    if (apiRev) cleanHeaders.set('Api-Revision', apiRev);
    for (const h of [
      'x-goog-upload-protocol',
      'x-goog-upload-command',
      'x-goog-upload-header-content-length',
      'x-goog-upload-header-content-type',
      'x-goog-upload-offset',
    ]) {
      const v = request.headers.get(h);
      if (v) cleanHeaders.set(h, v);
    }

    const upstream = await fetch(targetUrl, {
      method: request.method,
      headers: cleanHeaders,
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
    });
    const respHeaders = new Headers(upstream.headers);
    Object.entries(corsHeaders).forEach(([k, v]) => respHeaders.set(k, v));
    return new Response(upstream.body, { status: upstream.status, headers: respHeaders });
  }
};
```

4. Copy your deployed `*.workers.dev` (or custom domain) URL and paste it into **Settings -> Quick-Apply Cloudflare Worker URL** inside Negar AI Studio.
5. Make sure your `GEMINI_API_KEY` remains configured in your server `.env` file—the Worker only relays requests and never stores credentials.
