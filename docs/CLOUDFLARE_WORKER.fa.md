# راهنمای راه‌اندازی پروکسی Cloudflare Worker

🌐 **زبان:** [English](./CLOUDFLARE_WORKER.md) | **فارسی**

اگر سرور میزبان یا شبکه شما در منطقه‌ای قرار دارد که دسترسی مستقیم به `https://generativelanguage.googleapis.com` با محدودیت یا اختلال مواجه است، **نگار استودیو هوش مصنوعی** دارای یک قالب آماده **Cloudflare Worker** با پشتیبانی کامل از CORS و انتقال امن هدرهای لازم (`Api-Revision`، `x-goog-api-key`، `Authorization` و هدرهای آپلود چندمرحله‌ای) است.

## مراحل استقرار (گام‌به‌گام)

1. وارد [داشبورد Cloudflare](https://dash.cloudflare.com/) شوید و از منوی سمت چپ به مسیر **Workers & Pages -> Create -> Create Worker** بروید.
2. یک نام دلخواه برای ورکر انتخاب کنید (مثلاً `negar-gemini-proxy`) و روی **Deploy** کلیک کنید.
3. گزینه **Edit code** را بزنید، کد زیر را جایگزین محتوای پیش‌فرض کنید (این کد از بخش **تنظیمات -> پروکسی کلودفلر ورکر** داخل خود برنامه نیز قابل کپی است) و سپس **Deploy** را بزنید:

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

4. نشانی ورکر ساخته‌شده (`https://your-worker.workers.dev` یا دامنه اختصاصی متصل به آن) را کپی کنید و در برنامه وارد بخش **تنظیمات -> اعمال سریع نشانی کلودفلر ورکر** شده و آن را ثبت کنید.
5. مطمئن شوید کلید `GEMINI_API_KEY` همچنان فقط در فایل `.env` سمت سرور شما تنظیم شده است؛ این Worker صرفاً درخواست‌ها را عبور می‌دهد و هیچ کلیدی را ذخیره نمی‌کند.
