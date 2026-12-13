import { ChatAttachment, LivePricingRow, ProviderConfig, SubtitleCue } from '../types';

export interface StreamChatOptions {
  provider: ProviderConfig;
  model: string;
  text: string;
  attachments?: ChatAttachment[];
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  previousInteractionId?: string | null;
  systemInstruction?: string;
  useSearch?: boolean;
  thinkingLevel?: string;
  signal?: AbortSignal;
  onCreated?: (interactionId: string, model: string) => void;
  onDelta: (chunk: string) => void;
  onThought?: (chunk: string) => void;
}

export interface StreamChatResult {
  text: string;
  interactionId: string | null;
  model: string;
  tokens: number;
  citations: Array<{ title?: string; url?: string }>;
}

function stripDataUrlBase64(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

export async function streamChatInteraction(opts: StreamChatOptions): Promise<StreamChatResult> {
  const payload = {
    provider: opts.provider.protocol === 'gemini' ? 'google' : opts.provider.id,
    baseUrl: opts.provider.baseUrl,
    providerApiKey: opts.provider.protocol === 'gemini' ? undefined : opts.provider.providerApiKey,
    model: opts.model,
    text: opts.text,
    attachments: (opts.attachments || []).map((a) => ({
      mimeType: a.mimeType,
      data: stripDataUrlBase64(a.dataUrl),
    })),
    history: opts.history || [],
    previousInteractionId: opts.previousInteractionId || undefined,
    systemInstruction: opts.systemInstruction || undefined,
    useSearch: Boolean(opts.useSearch),
    thinkingLevel: opts.thinkingLevel || 'auto',
  };

  const resp = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: opts.signal,
  });

  if (!resp.ok || !resp.body) {
    const errText = await resp.text().catch(() => `HTTP ${resp.status}`);
    throw new Error(errText);
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let interactionId: string | null = null;
  let usedModel = opts.model;
  let tokens = 0;
  let citations: Array<{ title?: string; url?: string }> = [];

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() || '';
    for (const ev of events) {
      const line = ev.trim();
      if (!line.startsWith('data:')) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      const parsed = JSON.parse(jsonStr);
      if (parsed.type === 'created') {
        interactionId = parsed.interactionId || interactionId;
        if (parsed.model) usedModel = parsed.model;
        opts.onCreated?.(parsed.interactionId, usedModel);
      } else if (parsed.type === 'delta' && parsed.text) {
        fullText += parsed.text;
        opts.onDelta(parsed.text);
      } else if (parsed.type === 'thought' && parsed.text) {
        opts.onThought?.(parsed.text);
      } else if (parsed.type === 'done') {
        interactionId = parsed.interactionId || interactionId;
        if (parsed.model) usedModel = parsed.model;
        tokens = parsed.tokens || tokens;
        if (Array.isArray(parsed.citations)) citations = parsed.citations;
      } else if (parsed.type === 'error') {
        throw new Error(parsed.message || 'خطای ارتباط با سرور هوش مصنوعی');
      }
    }
  }

  return { text: fullText, interactionId, model: usedModel, tokens, citations };
}

export async function generateImagesInteraction(params: {
  provider: ProviderConfig;
  model: string;
  prompt: string;
  aspectRatio: string;
  imageSize: string;
  count: number;
  thinkingLevel: string;
  referenceDataUrl?: string | null;
  signal?: AbortSignal;
}): Promise<{
  interactionId: string | null;
  images: Array<{ dataUrl: string; mimeType: string }>;
  caption: string;
  tokens: number;
}> {
  let referenceImage: { data: string; mimeType: string } | undefined;
  if (params.referenceDataUrl) {
    const mimeMatch = params.referenceDataUrl.match(/^data:([^;]+);base64,/);
    referenceImage = {
      mimeType: mimeMatch ? mimeMatch[1] : 'image/png',
      data: stripDataUrlBase64(params.referenceDataUrl),
    };
  }

  const resp = await fetch('/api/images/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: params.provider.protocol === 'gemini' ? 'google' : params.provider.id,
      baseUrl: params.provider.baseUrl,
      providerApiKey: params.provider.protocol === 'gemini' ? undefined : params.provider.providerApiKey,
      model: params.model,
      prompt: params.prompt,
      aspectRatio: params.aspectRatio,
      imageSize: params.imageSize,
      count: params.count,
      thinkingLevel: params.thinkingLevel,
      referenceImage,
    }),
    signal: params.signal,
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `HTTP ${resp.status}`);
  }
  return data;
}

export async function startVideoInteraction(params: {
  provider: ProviderConfig;
  model: string;
  prompt: string;
  aspectRatio: string;
  resolution: string;
  duration: string;
  cameraMove?: string;
  firstFrameDataUrl?: string | null;
  previousInteractionId?: string | null;
  signal?: AbortSignal;
}): Promise<{
  interactionId: string | null;
  status: string;
  video?: { dataUrl?: string; uri?: string; mimeType: string } | null;
}> {
  let firstFrame: { data: string; mimeType: string } | undefined;
  if (params.firstFrameDataUrl) {
    const mimeMatch = params.firstFrameDataUrl.match(/^data:([^;]+);base64,/);
    firstFrame = {
      mimeType: mimeMatch ? mimeMatch[1] : 'image/png',
      data: stripDataUrlBase64(params.firstFrameDataUrl),
    };
  }

  const resp = await fetch('/api/videos/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      baseUrl: params.provider.baseUrl,
      model: params.model,
      prompt: params.prompt,
      aspectRatio: params.aspectRatio,
      resolution: params.resolution,
      duration: params.duration,
      cameraMove: params.cameraMove,
      firstFrame,
      previousInteractionId: params.previousInteractionId || undefined,
    }),
    signal: params.signal,
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `HTTP ${resp.status}`);
  }
  return data;
}

export async function pollInteraction(
  interactionId: string,
  signal?: AbortSignal
): Promise<{
  id: string;
  status: string;
  text: string;
  video: { dataUrl?: string; uri?: string; mimeType: string } | null;
  images: Array<{ dataUrl: string; mimeType: string }>;
  tokens: number;
}> {
  const resp = await fetch(`/api/interactions/${encodeURIComponent(interactionId)}`, { signal });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `HTTP ${resp.status}`);
  }
  return data;
}

export async function cancelServerInteraction(interactionId: string): Promise<boolean> {
  if (!interactionId) return false;
  try {
    const resp = await fetch(`/api/interactions/${encodeURIComponent(interactionId)}/cancel`, {
      method: 'POST',
    });
    const data = await resp.json().catch(() => ({}));
    return Boolean(data.cancelled);
  } catch {
    return false;
  }
}

export async function polishFlowPrompt(params: {
  prompt: string;
  aspectRatio: string;
  duration: string;
  cameraMove?: string;
}): Promise<string> {
  const resp = await fetch('/api/flow/polish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `HTTP ${resp.status}`);
  }
  return data.polishedPrompt || params.prompt;
}

export async function fetchAiRobotQuips(
  kind: string,
  prompt: string,
  lang: 'fa' | 'en'
): Promise<string[]> {
  try {
    const resp = await fetch('/api/quips', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, prompt, lang }),
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    return Array.isArray(data.quips) ? data.quips : [];
  } catch {
    return [];
  }
}

export async function generateSubtitlesInteraction(params: {
  dataUrl: string;
  mimeType: string;
  targetLang: 'fa' | 'en';
  durationSec: number;
  signal?: AbortSignal;
}): Promise<{ interactionId: string | null; cues: SubtitleCue[]; tokens: number }> {
  const resp = await fetch('/api/subtitles/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      data: stripDataUrlBase64(params.dataUrl),
      mimeType: params.mimeType,
      targetLang: params.targetLang,
      durationSec: params.durationSec,
    }),
    signal: params.signal,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
  return data;
}

export async function transcribeAudioFile(params: {
  dataUrl: string;
  mimeType: string;
  prompt?: string;
  signal?: AbortSignal;
}): Promise<{ text: string; interactionId: string | null; tokens: number }> {
  const resp = await fetch('/api/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      data: stripDataUrlBase64(params.dataUrl),
      mimeType: params.mimeType,
      prompt: params.prompt,
    }),
    signal: params.signal,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
  return data;
}

export async function synthesizeTtsAudio(params: {
  mode: 'single' | 'dialogue';
  text?: string;
  voice?: string;
  language?: string;
  style?: string;
  dialogue?: Array<{ speaker: string; voice: string; style: string; text: string }>;
}): Promise<{ audioUrl: string; mimeType: string; model: string }> {
  const resp = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
  return {
    audioUrl: `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`,
    mimeType: data.mimeType || 'audio/wav',
    model: data.model || 'gemini-3.8-flash-lite-tts',
  };
}

export async function syncProviderModels(provider: ProviderConfig): Promise<{
  ok: boolean;
  liveApiVerified: boolean;
  pricing: LivePricingRow[];
  balance: Partial<ProviderConfig['balance']>;
}> {
  const resp = await fetch('/api/providers/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: provider.protocol === 'gemini' ? 'google' : provider.id,
      baseUrl: provider.baseUrl,
      modelsPath: provider.modelsPath,
      balancePath: provider.balancePath,
      providerApiKey: provider.protocol === 'gemini' ? undefined : provider.providerApiKey,
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
  return data;
}

// Automatically extract user preferences from chat text into AI Memory
export function extractMemoryCandidates(userText: string): Array<{ category: string; text: string }> {
  const clean = userText.trim();
  if (clean.length < 10 || clean.length > 420) return [];
  const results: Array<{ category: string; text: string }> = [];

  const patterns: Array<{ regex: RegExp; category: string }> = [
    { regex: /(?:اسم من|نام من|من\s+[\u0600-\u06FF]+(?:\s+هستم)|my name is\s+[a-z]+)/i, category: 'هویت کاربر' },
    { regex: /(?:همیشه|ترجیح می‌دهم|دوست دارم|لطفاً همیشه|always reply|i prefer|my style is)/i, category: 'ترجیح پاسخ‌دهی' },
    { regex: /(?:پروژه من|برند من|کسب‌وکار من|روی\s+.{3,40}\s+کار می‌کنم|working on|my brand)/i, category: 'پروژه و سبک' },
  ];

  for (const p of patterns) {
    if (p.regex.test(clean)) {
      results.push({
        category: p.category,
        text: clean.length > 140 ? `${clean.slice(0, 140)}...` : clean,
      });
      break;
    }
  }
  return results;
}
