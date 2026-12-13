import { FontMeta, ProviderConfig, ThemeMeta } from '../types';

export const THEMES: ThemeMeta[] = [
  {
    id: 'achaemenid-cyrus',
    nameFa: 'ایرانِ باستان (کوروش هخامنشی)',
    nameEn: 'Ancient Iran · Cyrus',
    catFa: 'تخت‌جمشید · طلایی و لاجوردی',
    catEn: 'Persepolis · Gold & Lapis',
    colors: ['#d4af37', '#2f7de1', '#18120c'],
  },
  {
    id: 'neon-tehran',
    nameFa: 'شبِ نئون تهران',
    nameEn: 'Neon Tehran',
    catFa: 'نئون چندرنگ و مدرن',
    catEn: 'Neon Cyberpunk',
    colors: ['#ff2e93', '#9b30ff', '#00e5ff'],
  },
  {
    id: 'firoozeh-isfahan',
    nameFa: 'فیروزه اصفهان',
    nameEn: 'Isfahan Turquoise',
    catFa: 'اصیل ایرانی · فیروزه‌ای و طلایی',
    catEn: 'Persian Turquoise & Gold',
    colors: ['#14b8a6', '#eab308', '#0c1b28'],
  },
  {
    id: 'shiraz-rose',
    nameFa: 'رزِ شیراز',
    nameEn: 'Shiraz Rose',
    catFa: 'یاسی و رزگلد شاعرانه',
    catEn: 'Rose Gold & Lilac',
    colors: ['#f472b6', '#f9b89b', '#23121e'],
  },
  {
    id: 'saffron-sunset',
    nameFa: 'غروبِ زعفرانی',
    nameEn: 'Saffron Sunset',
    catFa: 'سینمایی گرم و عمیق',
    catEn: 'Warm Cinematic Amber',
    colors: ['#e5a93c', '#18b6a4', '#12161f'],
  },
  {
    id: 'kavir-carbon',
    nameFa: 'کربنِ کویر',
    nameEn: 'Kavir Carbon',
    catFa: 'مشکی کربنی و نارنجی',
    catEn: 'Obsidian & Desert Ember',
    colors: ['#f97316', '#facc15', '#141417'],
  },
  {
    id: 'velvet-anarestan',
    nameFa: 'مخملِ انارستان',
    nameEn: 'Velvet Pomegranate',
    catFa: 'لوکس شرابی و طلایی',
    catEn: 'Ruby Velvet & Gold',
    colors: ['#e11d48', '#fbbf24', '#220d14'],
  },
  {
    id: 'cyber-emerald',
    nameFa: 'زمردِ سایبری',
    nameEn: 'Cyber Emerald',
    catFa: 'استودیویی زمردی و فیروزه‌ای',
    catEn: 'Emerald Matrix',
    colors: ['#10b981', '#22d3ee', '#0a1a15'],
  },
  {
    id: 'damavand-steel',
    nameFa: 'فولادِ دماوند',
    nameEn: 'Damavand Steel',
    catFa: 'آبی کبالت و فولادی',
    catEn: 'Cobalt Alpine Steel',
    colors: ['#0284c7', '#38bdf8', '#0e1523'],
  },
  {
    id: 'alborz-light',
    nameFa: 'صبحِ البرز',
    nameEn: 'Alborz Light',
    catFa: 'روشن مینیمال و شفاف',
    catEn: 'Clean Daylight Studio',
    isLight: true,
    colors: ['#2563eb', '#0d9488', '#f3f6fa'],
  },
  {
    id: 'golestan-pastel',
    nameFa: 'پاستلِ گلستان',
    nameEn: 'Golestan Pastel',
    catFa: 'روشن لطیف و پاستلی',
    catEn: 'Soft Pastel Light',
    isLight: true,
    colors: ['#ec4899', '#8b5cf6', '#fdf4f8'],
  },
];

export const FONTS: FontMeta[] = [
  { id: 'vazirmatn', nameFa: 'وزیرمتن', nameEn: 'Vazirmatn', styleFa: 'مدرن و استاندارد وب', css: "'Vazirmatn', sans-serif" },
  { id: 'ibm', nameFa: 'آی‌بی‌ام پلکس', nameEn: 'IBM Plex Sans Arabic', styleFa: 'مهندسی و بسیار دقیق', css: "'IBM Plex Sans Arabic', sans-serif" },
  { id: 'readex', nameFa: 'ریدکس پرو', nameEn: 'Readex Pro', styleFa: 'هندسی مدرن و شیک', css: "'Readex Pro', sans-serif" },
  { id: 'lalezar', nameFa: 'لاله‌زار', nameEn: 'Lalezar', styleFa: 'تیتر پوستری و پرقدرت', css: "'Lalezar', sans-serif" },
  { id: 'amiri', nameFa: 'امیری', nameEn: 'Amiri', styleFa: 'نسخ کلاسیک و مجلسی', css: "'Amiri', serif" },
  { id: 'markazi', nameFa: 'مرکزی', nameEn: 'Markazi Text', styleFa: 'کتابی و ادیتوریال', css: "'Markazi Text', serif" },
  { id: 'mirza', nameFa: 'میرزا', nameEn: 'Mirza', styleFa: 'خوشنویسی معاصر', css: "'Mirza', serif" },
  { id: 'harmattan', nameFa: 'هارماتان', nameEn: 'Harmattan', styleFa: 'نرم و روانِ خوانشی', css: "'Harmattan', sans-serif" },
  { id: 'gulzar', nameFa: 'گلزار', nameEn: 'Gulzar', styleFa: 'نستعلیق و خوشنویسی', css: "'Gulzar', serif" },
  { id: 'changa', nameFa: 'چانگا', nameEn: 'Changa', styleFa: 'زاویه‌دار و تکنولوژیک', css: "'Changa', sans-serif" },
  { id: 'baloo', nameFa: 'بالو (گرد)', nameEn: 'Baloo Bhaijaan 2', styleFa: 'فانتزی، گرد و صمیمی', css: "'Baloo Bhaijaan 2', sans-serif" },
  { id: 'shahab', nameFa: 'شهاب', nameEn: 'Shahab', styleFa: 'نسخ مدرن ایرانی', css: "'Shahab', 'Markazi Text', sans-serif" },
];

export const ACCOUNT_TIERS = {
  google: [
    { id: 'none', labelFa: 'بدون سهمیه محلی (فقط وضعیت اتصال API)', labelEn: 'None (API Status Only)', monthly: 0, daily: 0 },
    { id: 'google_pro', labelFa: 'Google AI Pro (۱٬۰۰۰ کردیت ماهانه + ۵۰ روزانه)', labelEn: 'Google AI Pro (1,000/mo + 50/day)', monthly: 1000, daily: 50 },
    { id: 'google_plus', labelFa: 'Google AI Plus (۲۰۰ کردیت ماهانه + ۵۰ روزانه)', labelEn: 'Google AI Plus (200/mo + 50/day)', monthly: 200, daily: 50 },
    { id: 'google_ultra', labelFa: 'Google AI Ultra 100 (۱۰٬۰۰۰ ماهانه · نیم‌بها)', labelEn: 'Google AI Ultra 100 (10,000/mo)', monthly: 10000, daily: 50 },
    { id: 'google_ultra2', labelFa: 'Google AI Ultra 200 (۲۵٬۰۰۰ ماهانه · نیم‌بها)', labelEn: 'Google AI Ultra 200 (25,000/mo)', monthly: 25000, daily: 50 },
    { id: 'google_free', labelFa: 'حساب رایگان Google Flow (۵۰ کردیت روزانه)', labelEn: 'Google Flow Free (50/day)', monthly: 0, daily: 50 },
    { id: 'google_payg', labelFa: 'Google AI Studio (پرداخت به ازای مصرف)', labelEn: 'Google AI Studio (Pay-as-you-go)', monthly: 0, daily: 0 },
  ],
  other: [
    { id: 'payg', labelFa: 'استعلام زنده از API ارائه‌دهنده (بدون مقدار پیش‌فرض)', labelEn: 'Live API Balance Query (No Default)', monthly: 0, daily: 0 },
    { id: 'pro', labelFa: 'اشتراک حرفه‌ای / پرو (محاسبه محلی)', labelEn: 'Pro Plan (Local Tracker)', monthly: 1000, daily: 50 },
    { id: 'ultra', labelFa: 'اشتراک اولترا / استودیویی (محاسبه محلی)', labelEn: 'Ultra Studio Plan (Local Tracker)', monthly: 5000, daily: 200 },
    { id: 'free', labelFa: 'رایگان (محاسبه محلی)', labelEn: 'Free Tier (Local Tracker)', monthly: 50, daily: 10 },
  ],
};

export const INITIAL_PROVIDERS: Record<string, ProviderConfig> = {
  google: {
    id: 'google',
    region: 'intl',
    protocol: 'gemini',
    studioUrl: 'https://aistudio.google.com',
    nameFa: 'گوگل جمنای و فلو (AI Studio)',
    nameEn: 'Google Gemini & Flow (AI Studio)',
    descFa: 'اتصال مستقیم و امن از طریق سرور Google AI Studio · Gemini Interactions API، لایو، ترجمه و Google Flow',
    descEn: 'Server-managed Google AI Studio SDK · Interactions API, Live Voice, Translate & Flow',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    modelsPath: '/models',
    balancePath: '',
    providerApiKey: '',
    tierId: 'none',
    monthlyQuota: 0,
    dailyQuota: 0,
    monthlyUsed: 0,
    dailyUsed: 0,
    lastDayKey: '',
    lastMonthKey: '',
    totalTokens: 0,
    livePricing: [],
    balance: { live: false, verified: false, remaining: null, total: null, unit: 'کردیت', updatedAt: null, note: '' },
    models: {
      chat: ['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'gemini-2.5-flash', 'gemini-4-neon', 'gemini-4-carbon'],
      live: ['gemini-4-live', 'gemini-4-live-translate', 'gemini-3.5-transcribe-live'],
      image: ['flux-free', 'gemini-nano-banana-2.1', 'gemini-3.1-flash-lite-image', 'gemini-3.1-flash-image', 'gemini-3-pro-image'],
      video: ['gemini-omni-1.2-flash', 'veo-3.1-lite'],
    },
  },
  hoosha: {
    id: 'hoosha',
    region: 'ir',
    protocol: 'openai',
    studioUrl: 'https://hoosha.ai',
    nameFa: 'هوشا (Hoosha · نت ملی)',
    nameEn: 'Hoosha AI (Iran)',
    descFa: 'سرویس ایرانی نت ملی بدون نیاز به تحریم‌شکن برای چت، تصویر و ویدیو',
    descEn: 'Iranian National Net OpenAI-compatible gateway',
    baseUrl: 'https://api.hoosha.ai/v1',
    modelsPath: '/models',
    balancePath: '/credits',
    providerApiKey: '',
    tierId: 'payg',
    monthlyQuota: 0,
    dailyQuota: 0,
    monthlyUsed: 0,
    dailyUsed: 0,
    lastDayKey: '',
    lastMonthKey: '',
    totalTokens: 0,
    livePricing: [],
    balance: { live: false, verified: false, remaining: null, total: null, unit: 'کردیت', updatedAt: null, note: '' },
    models: {
      chat: ['gemini-2.5-flash', 'gpt-4o-mini', 'claude-sonnet-4'],
      live: ['gemini-4-live'],
      image: ['flux-free', 'flux-1.1-pro', 'gemini-nano-banana-2.1'],
      video: ['gemini-omni-1.2-flash', 'kling-v2'],
    },
  },
  avalai: {
    id: 'avalai',
    region: 'ir',
    protocol: 'openai',
    studioUrl: 'https://chat.avalai.ir/platform/api-keys',
    nameFa: 'اول‌ای‌آی (AvalAI · نت ملی)',
    nameEn: 'AvalAI (Iran)',
    descFa: 'درگاه رسمی AvalAI در نت ملی با استعلام زنده موجودی از api.avalai.ir',
    descEn: 'Iranian National Net gateway with live balance inquiry',
    baseUrl: 'https://api.avalai.ir/v1',
    modelsPath: '/models',
    balancePath: 'https://api.avalai.ir/user/v1/balance',
    providerApiKey: '',
    tierId: 'payg',
    monthlyQuota: 0,
    dailyQuota: 0,
    monthlyUsed: 0,
    dailyUsed: 0,
    lastDayKey: '',
    lastMonthKey: '',
    totalTokens: 0,
    livePricing: [],
    balance: { live: false, verified: false, remaining: null, total: null, unit: 'UNIT', updatedAt: null, note: '' },
    models: {
      chat: ['gemini-2.5-flash', 'gpt-4o', 'claude-sonnet-4'],
      live: ['gemini-4-live'],
      image: ['flux-free', 'gemini-nano-banana-2.1', 'flux-1.1-pro'],
      video: ['gemini-omni-1.2-flash', 'runway-gen4'],
    },
  },
  gapgpt: {
    id: 'gapgpt',
    region: 'ir',
    protocol: 'openai',
    studioUrl: 'https://gapgpt.app',
    nameFa: 'گپ‌جی‌پی‌تی (GapGPT · نت ملی)',
    nameEn: 'GapGPT (Iran)',
    descFa: 'درگاه ایرانی GapGPT بدون نیاز به فیلترشکن در نت ملی',
    descEn: 'Iranian National Net API provider',
    baseUrl: 'https://gapgpt.app/api/v1',
    modelsPath: '/models',
    balancePath: '/balance',
    providerApiKey: '',
    tierId: 'payg',
    monthlyQuota: 0,
    dailyQuota: 0,
    monthlyUsed: 0,
    dailyUsed: 0,
    lastDayKey: '',
    lastMonthKey: '',
    totalTokens: 0,
    livePricing: [],
    balance: { live: false, verified: false, remaining: null, total: null, unit: 'تومان', updatedAt: null, note: '' },
    models: {
      chat: ['gemini-2.5-flash', 'gpt-4o-mini'],
      live: ['gemini-4-live'],
      image: ['flux-free', 'flux-1.1-pro'],
      video: ['kling-v2', 'luma-ray-2'],
    },
  },
  metisai: {
    id: 'metisai',
    region: 'ir',
    protocol: 'openai',
    studioUrl: 'https://metisai.ir',
    nameFa: 'متیس (MetisAI · نت ملی)',
    nameEn: 'MetisAI (Iran)',
    descFa: 'پروکسی مستقیم نت ملی MetisAI برای مدل‌های Gemini، OpenAI و Flux',
    descEn: 'Iranian National Net OpenAI-compatible proxy',
    baseUrl: 'https://api.metisai.ir/openai/v1',
    modelsPath: '/models',
    balancePath: '/usage',
    providerApiKey: '',
    tierId: 'payg',
    monthlyQuota: 0,
    dailyQuota: 0,
    monthlyUsed: 0,
    dailyUsed: 0,
    lastDayKey: '',
    lastMonthKey: '',
    totalTokens: 0,
    livePricing: [],
    balance: { live: false, remaining: null, total: null, unit: 'کردیت', updatedAt: null, note: '' },
    models: {
      chat: ['gemini-2.5-flash', 'gpt-4o-mini'],
      live: ['gemini-4-live'],
      image: ['flux-free', 'flux-1.1-pro'],
      video: ['veo-3.1-lite', 'runway-gen4'],
    },
  },
  openai: {
    id: 'openai',
    region: 'intl',
    protocol: 'openai',
    studioUrl: 'https://platform.openai.com/api-keys',
    nameFa: 'اوپن‌ای‌آی (OpenAI Platform)',
    nameEn: 'OpenAI Platform API',
    descFa: 'درگاه OpenAI سازگار با چت و تصویرسازی',
    descEn: 'OpenAI Platform API compatible endpoint',
    baseUrl: 'https://api.openai.com/v1',
    modelsPath: '/models',
    balancePath: '',
    providerApiKey: '',
    tierId: 'payg',
    monthlyQuota: 0,
    dailyQuota: 0,
    monthlyUsed: 0,
    dailyUsed: 0,
    lastDayKey: '',
    lastMonthKey: '',
    totalTokens: 0,
    livePricing: [],
    balance: { live: false, verified: false, remaining: null, total: null, unit: 'USD', updatedAt: null, note: '' },
    models: {
      chat: ['gpt-4o', 'gpt-4o-mini'],
      live: ['gpt-4o-realtime-preview'],
      image: ['flux-free', 'gpt-image-1'],
      video: ['sora-2'],
    },
  },
  openrouter: {
    id: 'openrouter',
    region: 'intl',
    protocol: 'openai',
    studioUrl: 'https://openrouter.ai/keys',
    nameFa: 'اوپن‌روتر (OpenRouter Studio)',
    nameEn: 'OpenRouter Studio',
    descFa: 'بیش از ۲۰۰ مدل هوشمند با استعلام زنده موجودی و تعرفه لحظه‌ای',
    descEn: '200+ models with live balance & pricing telemetry',
    baseUrl: 'https://openrouter.ai/api/v1',
    modelsPath: '/models',
    balancePath: '/credits',
    providerApiKey: '',
    tierId: 'payg',
    monthlyQuota: 0,
    dailyQuota: 0,
    monthlyUsed: 0,
    dailyUsed: 0,
    lastDayKey: '',
    lastMonthKey: '',
    totalTokens: 0,
    livePricing: [],
    balance: { live: false, remaining: null, total: null, unit: 'USD', updatedAt: null, note: '' },
    models: {
      chat: ['google/gemini-2.5-flash', 'openai/gpt-4o-mini', 'anthropic/claude-sonnet-4'],
      live: ['gemini-4-live'],
      image: ['flux-free', 'black-forest-labs/flux-1.1-pro'],
      video: ['google/gemini-omni-1.2-flash'],
    },
  },
};

export const CLOUDFLARE_WORKER_CODE = `export default {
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
};`;

export function calcVideoCredits(
  provider: ProviderConfig | undefined,
  modelId: string,
  durationSec: number,
  resolution: string,
  count = 1
): { perClip: number; total: number; formulaNote: string } {
  const m = (modelId || '').toLowerCase();
  const dur = Math.max(3, Math.min(15, Number(durationSec) || 5));
  const res = (resolution || '720p').toLowerCase();
  const n = Math.max(1, Number(count) || 1);
  const isUltra = provider && (provider.tierId === 'google_ultra' || provider.tierId === 'google_ultra2');

  let perClip = 20;
  let formulaNote = '';

  if (m.includes('omni')) {
    const baseSec = Math.min(dur, 10);
    const extSec = Math.max(0, dur - 10);
    if (res.includes('360')) {
      perClip = baseSec * 1 + extSec * 2;
      formulaNote = `Flow 360p: ${baseSec}s×1 + ${extSec}s×2`;
    } else if (res.includes('1080')) {
      perClip = baseSec * 3 + extSec * 7;
      formulaNote = `Flow 1080p: ${baseSec}s×3 + ${extSec}s×7`;
    } else {
      perClip = baseSec * 3 + extSec * 6;
      formulaNote = `Flow 720p: ${baseSec}s×3 + ${extSec}s×6`;
    }
    if (res.includes('4k')) {
      perClip += 50;
      formulaNote += ' + 50 (4K)';
    }
  } else if (m.includes('veo-3.1-lite') || m.includes('veo-lite')) {
    perClip = isUltra ? 5 : 10;
    formulaNote = isUltra ? 'Flow Veo 3.1 Lite (Ultra Half)' : 'Flow Veo 3.1 Lite';
  } else if (m.includes('veo-3.1-quality') || m.includes('quality')) {
    perClip = 100 + (res.includes('4k') ? 50 : 0);
    formulaNote = 'Flow Veo 3.1 Quality';
  } else if (m.includes('veo')) {
    perClip = (isUltra ? 10 : 20) + (res.includes('4k') ? 50 : 0);
    formulaNote = isUltra ? 'Flow Veo Standard (Ultra)' : 'Flow Veo Standard';
  } else if (m.includes('sora')) {
    perClip = Math.round(dur * (res.includes('1080') ? 8 : 4));
    formulaNote = `Sora 2 (${res.toUpperCase()})`;
  } else {
    perClip = Math.round(dur * (res.includes('1080') ? 4 : 3));
    formulaNote = `${dur}s · ${res.toUpperCase()}`;
  }

  return { perClip, total: perClip * n, formulaNote };
}

export function calcImageCredits(
  provider: ProviderConfig | undefined,
  modelId: string,
  quality: string,
  count = 1
): { perImg: number; total: number; noteFa: string; noteEn: string } {
  const m = (modelId || '').toLowerCase();
  const q = (quality || '1K').toLowerCase();
  const n = Math.max(1, Number(count) || 1);
  const isGoogle = provider && provider.protocol === 'gemini';

  if (m === 'flux-free') {
    return {
      perImg: 0,
      total: 0,
      noteFa: 'کاملاً رایگان · بدون نیاز به Billing',
      noteEn: 'Completely free · No billing required',
    };
  }
  if (
    isGoogle &&
    (m.includes('nano-banana-2.1') ||
      m.includes('3.1-flash-lite-image') ||
      m.includes('3.1-flash-image') ||
      m.includes('2.5-flash-image'))
  ) {
    return {
      perImg: 0,
      total: 0,
      noteFa: '۰ کردیت در Google Flow · Interactions API',
      noteEn: '0 credits in Google Flow · Interactions API',
    };
  }
  if (isGoogle && m.includes('pro-image')) {
    const perImg = q.includes('4k') ? 2 : 0;
    return {
      perImg,
      total: perImg * n,
      noteFa: perImg === 0 ? '۰ کردیت در Flow (1K/2K)' : 'Nano Banana Pro 4K (۲ کردیت)',
      noteEn: perImg === 0 ? '0 credits in Flow (1K/2K)' : 'Nano Banana Pro 4K (2 cr)',
    };
  }
  return {
    perImg: 2,
    total: 2 * n,
    noteFa: 'تعرفه استاندارد تصویرساز',
    noteEn: 'Standard image rate',
  };
}

export interface StarterPrompt {
  id: string;
  titleFa: string;
  titleEn: string;
  categoryFa: string;
  categoryEn: string;
  aspectRatio: string;
  prompt: string;
  accent: string;
}

export const IMAGE_STARTER_PROMPTS: StarterPrompt[] = [
  {
    id: 'sp-1',
    titleFa: 'تالار آپادانا در غروب طلایی',
    titleEn: 'Persepolis Apadana at Golden Hour',
    categoryFa: 'معماری باستانی',
    categoryEn: 'Ancient Architecture',
    aspectRatio: '16:9',
    accent: '#d4af37',
    prompt:
      'Grand architectural photograph of Persepolis Apadana columns in golden sunset light, warm sandstone reliefs, royal lapis shadows, volumetric sunbeams through dust motes, Leica 35mm cinema lens, 8k museum editorial grade',
  },
  {
    id: 'sp-2',
    titleFa: 'تهرانِ نئون در بارانِ شب',
    titleEn: 'Neon Tehran in Midnight Rain',
    categoryFa: 'سایبرپانک ایرانی',
    categoryEn: 'Iranian Cyberpunk',
    aspectRatio: '16:9',
    accent: '#ff2e93',
    prompt:
      'Cinematic wide shot of Azadi Tower and Tehran boulevard in midnight rain, glowing Persian neon calligraphy signs reflected in wet asphalt, magenta and cyan atmospheric mist, anamorphic lens bokeh, ultra-sharp photography',
  },
  {
    id: 'sp-3',
    titleFa: 'گنبد فیروزه‌ای مسجد شیخ لطف‌الله',
    titleEn: 'Isfahan Turquoise Dome Geometry',
    categoryFa: 'هندسه و کاشی‌کاری',
    categoryEn: 'Islamic Geometry',
    aspectRatio: '1:1',
    accent: '#14b8a6',
    prompt:
      'Symmetrical upward architectural photography inside an Isfahan turquoise and cobalt arabesque dome, intricate golden peacock tile mosaic, single dramatic shaft of morning daylight illuminating geometric patterns, sharp editorial detail',
  },
  {
    id: 'sp-4',
    titleFa: 'استکان چای زعفرانی در حیاط سنتی',
    titleEn: 'Saffron Tea in a Persian Courtyard',
    categoryFa: 'عکاسی محصول و طبع',
    categoryEn: 'Editorial Still Life',
    aspectRatio: '4:3',
    accent: '#e5a93c',
    prompt:
      'Editorial still life photography of a crystal glass of steaming Persian saffron tea with cardamom and rock candy on a hammered brass tray beside a turquoise courtyard pool, dappled pomegranate tree shadows, warm 50mm macro lens',
  },
  {
    id: 'sp-5',
    titleFa: 'باغ ارم شیراز در مه صبحگاهی',
    titleEn: 'Shiraz Eram Garden in Morning Mist',
    categoryFa: 'طبیعت شاعرانه',
    categoryEn: 'Poetic Landscape',
    aspectRatio: '3:4',
    accent: '#f472b6',
    prompt:
      'Dreamy documentary photo of blooming pink Damask roses and tall cypress trees in Shiraz Eram Garden at dawn, soft golden mist, dew drops on petals, reflection in stone water channel, Kodak Portra 400 aesthetic',
  },
  {
    id: 'sp-6',
    titleFa: 'نگارگری معاصر ایرانی و سیمرغ',
    titleEn: 'Contemporary Persian Simurgh Miniature',
    categoryFa: 'هنر نگارگری',
    categoryEn: 'Fine Art Illustration',
    aspectRatio: '3:4',
    accent: '#c96a3b',
    prompt:
      'Masterpiece modern Persian miniature illustration of the mythical Simurgh phoenix soaring above Mount Qaf, gold leaf clouds, lapis lazuli night sky, intricate crimson and turquoise feathers, museum manuscript texture',
  },
  {
    id: 'sp-7',
    titleFa: 'قله دماوند بالای اقیانوس ابر',
    titleEn: 'Mount Damavand Above Sea of Clouds',
    categoryFa: 'منظره هوایی',
    categoryEn: 'Aerial Landscape',
    aspectRatio: '21:9',
    accent: '#38bdf8',
    prompt:
      'Breathtaking aerial panorama of snow-capped Mount Damavand rising above a glowing sea of clouds at sunrise, crisp alpine blue shadows and amber summit light, ultra-wide National Geographic cinematography',
  },
  {
    id: 'sp-8',
    titleFa: 'مجسمه خوشنویسی نستعلیق در موزه',
    titleEn: 'Sculptural Persian Calligraphy Gallery',
    categoryFa: 'طراحی مینیمال',
    categoryEn: 'Minimalist Sculpture',
    aspectRatio: '1:1',
    accent: '#a855f7',
    prompt:
      'Minimalist luxury gallery photograph of a fluid brushed-gold 3D Persian Nastaliq calligraphy sculpture resting on a dark basalt plinth, dramatic architectural spotlight, soft caustic reflections, crisp museum aesthetics',
  },
  {
    id: 'sp-9',
    titleFa: 'کلبه چوبی در جنگل هیرکانی مه\u200cآلود',
    titleEn: 'Hyrcanian Misty Forest Cabin',
    categoryFa: 'معماری و طبیعت',
    categoryEn: 'Nature & Architecture',
    aspectRatio: '16:9',
    accent: '#10b981',
    prompt:
      'Atmospheric architectural photograph of a modern timber glass cabin tucked inside ancient mossy Hyrcanian beech forest in northern Iran, glowing warm interior hearth contrasting cool emerald rain mist, 8k realism',
  },
  {
    id: 'sp-10',
    titleFa: 'سفال فیروزه‌ای لالجین با نور استودیو',
    titleEn: 'Lalejin Glazed Pottery Studio Shot',
    categoryFa: 'صنایع دستی لوکس',
    categoryEn: 'Craft Product Shot',
    aspectRatio: '4:3',
    accent: '#eab308',
    prompt:
      'High-end studio product photography of handcrafted Iranian Lalejin ceramic vases with cracked turquoise glaze and brushed gold rim on raw travertine stone, sculpted side rim lighting, shallow depth of field',
  },
];
