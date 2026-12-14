import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, ThinkingLevel, Type, type LiveServerMessage } from '@google/genai';
import { isSafeExternalUrl, isGoogleMediaHost, isSafeInteractionId } from './src/services/urlSafety.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

class BadRequestError extends Error {
  status = 400;
}

// Module-scope Gemini SDK clients
const commonHeaders = { 'User-Agent': 'negar-ai-studio/1.0.1' };

function createAiClient(baseUrl?: unknown) {
  const apiKey = process.env.GEMINI_API_KEY || '';
  const httpOptions: { headers: Record<string, string>; baseUrl?: string } = {
    headers: { ...commonHeaders },
  };
  if (baseUrl !== undefined && baseUrl !== null && String(baseUrl).trim() !== '') {
    if (typeof baseUrl !== 'string' || !isSafeExternalUrl(baseUrl)) {
      throw new BadRequestError('آدرس Base URL یا پروکسی نامعتبر است.');
    }
    const clean = baseUrl.trim().replace(/\/+$/, '');
    if (!clean.includes('generativelanguage.googleapis.com')) {
      httpOptions.baseUrl = clean;
    }
  }
  return new GoogleGenAI({ apiKey, httpOptions });
}

function getAi() {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY || '',
    httpOptions: { headers: commonHeaders },
  });
}

function getAudioAi() {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY || '',
    apiVersion: 'v1beta',
    httpOptions: { headers: commonHeaders },
  });
}

function getLiveAi() {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY || '',
    apiVersion: 'v1beta',
    httpOptions: { headers: commonHeaders },
  });
}

// Helper: normalize Gemini API errors into readable Persian + English guidance
function formatServerError(err: unknown): { status: number; message: string } {
  if (err instanceof BadRequestError) {
    return { status: 400, message: err.message };
  }
  const raw = err instanceof Error ? err.message : String(err || 'Unknown server error');
  const lower = raw.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('api key not valid') || raw.includes('403')) {
    return {
      status: 403,
      message: `کلید API معتبر نیست یا دسترسی ندارد. لطفاً مقدار GEMINI_API_KEY را در فایل .env یا متغیرهای محیطی سرور بررسی کنید. (${raw})`,
    };
  }
  if (lower.includes('resource_exhausted') || raw.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: `سقف سهمیه رایگان یا محدودیت مدل پولی رسیده است. می‌توانید از مدل‌های رایگان (مثل gemini-4-hydrogen یا Flux Free) استفاده کنید یا کلید دارای Billing را در متغیر محیطی GEMINI_API_KEY سرور تنظیم نمایید. (${raw})`,
    };
  }
  if (lower.includes('not_found') || raw.includes('404')) {
    return {
      status: 404,
      message: `مدل یا مسیر درخواستی یافت نشد. لطفاً مدل دیگری انتخاب کنید. (${raw})`,
    };
  }
  return { status: 500, message: raw };
}

function getValidThinkingLevelForModel(model: string, requested?: string): string | undefined {
  if (!requested || requested === 'auto') return undefined;
  const m = model.toLowerCase();
  const lvl = requested.toLowerCase();
  if (m.includes('gemini-4-hydrogen') || m.includes('gemini-4-neon')) {
    if (['low', 'medium', 'high', 'xhigh'].includes(lvl)) return lvl;
    return 'low';
  }
  if (m.includes('gemini-4-carbon') || m.includes('gemini-4-argon')) {
    if (['low', 'medium', 'high'].includes(lvl)) return lvl;
    return 'high';
  }
  if (m.includes('3.1-flash-lite')) {
    if (['minimal', 'low', 'medium', 'high'].includes(lvl)) return lvl;
  }
  return undefined;
}

function extractInteractionOutput(interaction: any) {
  let text = '';
  let thought = '';
  const images: Array<{ dataUrl: string; mimeType: string }> = [];
  let video: { dataUrl?: string; uri?: string; mimeType: string } | null = null;
  const citations: Array<{ title?: string; url?: string }> = [];

  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  for (const step of steps) {
    if (step.type === 'thought' && Array.isArray(step.summary)) {
      const t = step.summary.map((c: any) => c.text || '').join('');
      if (t) thought += (thought ? '\n' : '') + t;
    }
    if (step.type === 'google_search_result' && Array.isArray(step.result)) {
      for (const item of step.result) {
        if (item?.url || item?.title) {
          citations.push({ title: item.title, url: item.url });
        }
      }
    }
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const part of step.content) {
        if (part.type === 'text' && part.text) {
          text += part.text;
        } else if (part.type === 'image' && part.data) {
          const mimeType = part.mime_type || 'image/png';
          images.push({ dataUrl: `data:${mimeType};base64,${part.data}`, mimeType });
        } else if (part.type === 'video') {
          const mimeType = part.mime_type || 'video/mp4';
          if (part.data) {
            video = { dataUrl: `data:${mimeType};base64,${part.data}`, mimeType };
          } else if (part.uri) {
            video = { uri: part.uri, mimeType };
          }
        }
      }
    }
  }

  if (!text && typeof interaction?.output_text === 'string') {
    text = interaction.output_text;
  }
  if (!images.length && interaction?.output_image?.data) {
    const mimeType = interaction.output_image.mime_type || 'image/png';
    images.push({ dataUrl: `data:${mimeType};base64,${interaction.output_image.data}`, mimeType });
  }
  if (!video && interaction?.output_video) {
    const mimeType = interaction.output_video.mime_type || 'video/mp4';
    if (interaction.output_video.data) {
      video = { dataUrl: `data:${mimeType};base64,${interaction.output_video.data}`, mimeType };
    } else if (interaction.output_video.uri) {
      video = { uri: interaction.output_video.uri, mimeType };
    }
  }

  return {
    id: interaction?.id || null,
    status: interaction?.status || 'completed',
    text,
    thought,
    images,
    video,
    citations,
    tokens: interaction?.usage?.total_tokens || 0,
  };
}

export async function createStudioServer(options: { enableVite?: boolean } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    next();
  });
  app.use(express.json({ limit: '50mb' }));

  // 1. Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // 2. Streaming Chat (Google Interactions API + OpenAI-compatible Iran/Intl providers)
  app.post('/api/chat/stream', async (req: Request, res: Response) => {
    const {
      provider = 'google',
      baseUrl,
      providerApiKey,
      model = 'gemini-4-hydrogen',
      text = '',
      attachments = [],
      history = [],
      previousInteractionId,
      systemInstruction,
      useSearch = false,
      thinkingLevel,
    } = req.body || {};

    if (typeof text !== 'string' || !Array.isArray(history) || !Array.isArray(attachments)) {
      res.status(400).json({ error: 'ورودی گفت‌وگو نامعتبر است.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      if (provider !== 'google') {
        // OpenAI-compatible Iranian National Net / International provider proxy
        if (!baseUrl || !isSafeExternalUrl(baseUrl)) {
          sendEvent({ type: 'error', message: 'آدرس Base URL ارائه‌دهنده نامعتبر است.' });
          return res.end();
        }
        const endpoint = `${String(baseUrl).trim().replace(/\/+$/, '')}/chat/completions`;
        const messages: any[] = [];
        if (typeof systemInstruction === 'string' && systemInstruction) {
          messages.push({ role: 'system', content: systemInstruction });
        }
        for (const msg of history.slice(-14)) {
          messages.push({
            role: msg?.role === 'assistant' ? 'assistant' : 'user',
            content: typeof msg?.text === 'string' ? msg.text : '',
          });
        }
        const userParts: any[] = [];
        if (text) userParts.push({ type: 'text', text });
        for (const att of attachments) {
          if (att?.mimeType?.startsWith('image/') && att?.data) {
            userParts.push({
              type: 'image_url',
              image_url: { url: `data:${att.mimeType};base64,${att.data}` },
            });
          }
        }
        messages.push({
          role: 'user',
          content: userParts.length === 1 && userParts[0].type === 'text' ? text : userParts,
        });

        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (providerApiKey) headers['Authorization'] = `Bearer ${providerApiKey}`;

        const upstream = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({ model, messages, stream: true }),
        });

        if (!upstream.ok || !upstream.body) {
          const errText = await upstream.text().catch(() => `HTTP ${upstream.status}`);
          sendEvent({ type: 'error', message: `خطای سرویس ارائه‌دهنده (${upstream.status}): ${errText.slice(0, 300)}` });
          return res.end();
        }

        const reader = upstream.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let totalText = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const rawData = trimmed.slice(5).trim();
            if (rawData === '[DONE]') continue;
            try {
              const parsed = JSON.parse(rawData);
              const delta = parsed?.choices?.[0]?.delta?.content;
              if (delta) {
                totalText += delta;
                sendEvent({ type: 'delta', text: delta });
              }
            } catch {
              // ignore partial JSON frames
            }
          }
        }
        sendEvent({ type: 'done', text: totalText, interactionId: null, tokens: Math.ceil(totalText.length / 3) });
        return res.end();
      }

      // Google Gemini Interactions API streaming with automatic model fallback
      const client = createAiClient(baseUrl);
      const inputParts: any[] = [];
      for (const att of attachments) {
        if (!att?.data || !att?.mimeType) continue;
        const mime = String(att.mimeType);
        if (mime.startsWith('image/')) {
          inputParts.push({ type: 'image', data: att.data, mime_type: mime });
        } else if (mime.startsWith('audio/')) {
          inputParts.push({ type: 'audio', data: att.data, mime_type: mime });
        } else if (mime.startsWith('video/')) {
          inputParts.push({ type: 'video', data: att.data, mime_type: mime });
        } else {
          inputParts.push({ type: 'document', data: att.data, mime_type: mime });
        }
      }
      if (text) {
        inputParts.push({ type: 'text', text });
      }
      const interactionInput = inputParts.length === 1 && inputParts[0].type === 'text' ? text : inputParts;

      const candidateModels = [model];
      if (model === 'gemini-4-hydrogen') {
        candidateModels.push('gemini-2.5-flash');
      }

      let succeeded = false;
      let lastErr: unknown = null;

      for (const tryModel of candidateModels) {
        try {
          const params: Record<string, any> = {
            model: tryModel,
            input: interactionInput,
            stream: true,
            store: true,
          };
          if (previousInteractionId && tryModel === model) {
            params.previous_interaction_id = previousInteractionId;
          }
          if (systemInstruction) {
            params.system_instruction = systemInstruction;
          }
          if (useSearch) {
            params.tools = [{ type: 'google_search' }];
          }
          const validThink = getValidThinkingLevelForModel(tryModel, thinkingLevel);
          if (validThink) {
            params.generation_config = { thinking_level: validThink };
          }

          const stream = await (client.interactions as any).create(params);
          let interactionId: string | null = null;
          let tokens = 0;
          let fullText = '';
          const citations: Array<{ title?: string; url?: string }> = [];

          for await (const event of stream) {
            if (event.event_type === 'interaction.created' && event.interaction?.id) {
              interactionId = event.interaction.id;
              sendEvent({ type: 'created', interactionId, model: tryModel });
            } else if (event.event_type === 'step.delta') {
              if (event.delta?.type === 'text' && event.delta.text) {
                fullText += event.delta.text;
                sendEvent({ type: 'delta', text: event.delta.text });
              } else if (event.delta?.type === 'thought_summary' && event.delta?.content?.text) {
                sendEvent({ type: 'thought', text: event.delta.content.text });
              }
            } else if (event.event_type === 'step.stop' && event.step?.type === 'google_search_result') {
              if (Array.isArray(event.step.result)) {
                for (const item of event.step.result) {
                  if (item?.url || item?.title) citations.push({ title: item.title, url: item.url });
                }
              }
            } else if (event.event_type === 'interaction.completed') {
              interactionId = event.interaction?.id || interactionId;
              tokens = event.interaction?.usage?.total_tokens || 0;
              if (!fullText && event.interaction) {
                const extracted = extractInteractionOutput(event.interaction);
                if (extracted.text) {
                  fullText = extracted.text;
                  sendEvent({ type: 'delta', text: extracted.text });
                }
              }
            }
          }

          sendEvent({
            type: 'done',
            interactionId,
            model: tryModel,
            tokens,
            citations,
          });
          succeeded = true;
          break;
        } catch (err) {
          lastErr = err;
          // Only fallback if nothing has been streamed yet
          if (candidateModels.length > 1 && tryModel === candidateModels[0]) {
            continue;
          }
          break;
        }
      }

      if (!succeeded) {
        const formatted = formatServerError(lastErr);
        sendEvent({ type: 'error', message: formatted.message });
      }
    } catch (err) {
      const formatted = formatServerError(err);
      sendEvent({ type: 'error', message: formatted.message });
    } finally {
      if (!res.writableEnded) res.end();
    }
  });

  // 3. Fast AI Robot Quips (prompt-aware witty Persian quips for Robot Workshop)
  app.post('/api/quips', async (req: Request, res: Response) => {
    const { kind = 'image', prompt = '', lang = 'fa' } = req.body || {};
    if (!process.env.GEMINI_API_KEY) {
      return res.json({ quips: [] });
    }
    try {
      const instruction =
        lang === 'en'
          ? `Generate 4 ultra-short, funny, playful workshop quips (max 12 words each) from a cheerful humanoid robot currently crafting a ${kind} for the prompt: "${String(prompt).slice(0, 160)}". Return JSON array of strings.`
          : `۴ جمله خیلی کوتاه، بامزه و صمیمی فارسی (حداکثر ۱۳ کلمه هر کدام) از زبان یک ربات کارگاهی شوخ بنویس که الان مشغول ساخت ${kind === 'video' ? 'ویدیو' : kind === 'subtitle' ? 'زیرنویس' : 'تصویر'} برای این موضوع است: «${String(prompt).slice(0, 160)}». خروجی فقط آرایه JSON از رشته‌ها باشد.`;

      const interaction = await (getAi().interactions as any).create({
        model: 'gemini-3.1-flash-lite',
        input: instruction,
        store: false,
        response_format: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      });
      const out = extractInteractionOutput(interaction);
      let quips: string[] = [];
      try {
        const parsed = JSON.parse(out.text || '[]');
        if (Array.isArray(parsed)) quips = parsed.filter((s) => typeof s === 'string' && s.trim().length > 2).slice(0, 5);
      } catch {
        quips = [];
      }
      return res.json({ quips });
    } catch {
      return res.json({ quips: [] });
    }
  });

  // 4. Image Generation & AI Image Edit (Gemini Interactions API + Flux Free + OpenAI-compat)
  app.post('/api/images/generate', async (req: Request, res: Response) => {
    const {
      provider = 'google',
      baseUrl,
      providerApiKey,
      model = 'flux-free',
      prompt = '',
      aspectRatio = '1:1',
      imageSize = '1K',
      count = 1,
      thinkingLevel = 'medium',
      referenceImage,
    } = req.body || {};

    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'پرامپت تصویر نمی‌تواند خالی یا نامعتبر باشد.' });
    }

    try {
      // Free Flux engine via Pollinations (zero billing required)
      if (model === 'flux-free') {
        const aspectDims: Record<string, [number, number]> = {
          '1:1': [1024, 1024],
          '16:9': [1280, 720],
          '9:16': [720, 1280],
          '4:3': [1024, 768],
          '3:4': [768, 1024],
          '3:2': [1152, 768],
          '2:3': [768, 1152],
          '21:9': [1344, 576],
        };
        const [w, h] = aspectDims[aspectRatio] || [1024, 1024];
        const n = Math.min(Math.max(Number(count) || 1, 1), 4);
        const images: Array<{ dataUrl: string; mimeType: string }> = [];

        // Optionally translate Persian prompt to English with fast model for much sharper Flux results
        let fluxPrompt = prompt.trim();
        if (/[\u0600-\u06FF]/.test(fluxPrompt) && process.env.GEMINI_API_KEY) {
          try {
            const tr = await (getAi().interactions as any).create({
              model: 'gemini-3.1-flash-lite',
              input: `Translate this image generation prompt into vivid, concise English photography/art direction. Output ONLY the English prompt:\n${fluxPrompt}`,
              store: false,
            });
            const trText = extractInteractionOutput(tr).text.trim();
            if (trText) fluxPrompt = trText;
          } catch {
            // keep original prompt
          }
        }

        for (let i = 0; i < n; i++) {
          const seed = Math.floor(Math.random() * 999999) + i;
          const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(fluxPrompt)}?width=${w}&height=${h}&seed=${seed}&nologo=true&model=flux`;
          const r = await fetch(url);
          if (!r.ok) {
            throw new Error(`Flux Free upstream returned HTTP ${r.status}`);
          }
          const buf = Buffer.from(await r.arrayBuffer());
          const mimeType = r.headers.get('content-type') || 'image/jpeg';
          images.push({
            dataUrl: `data:${mimeType};base64,${buf.toString('base64')}`,
            mimeType,
          });
        }
        return res.json({ interactionId: null, images, caption: fluxPrompt, tokens: 0 });
      }

      // OpenAI-compatible third-party provider
      if (provider !== 'google') {
        if (!baseUrl || !isSafeExternalUrl(baseUrl)) {
          return res.status(400).json({ error: 'آدرس Base URL ارائه‌دهنده نامعتبر است.' });
        }
        const endpoint = `${String(baseUrl).replace(/\/+$/, '')}/images/generations`;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (providerApiKey) headers['Authorization'] = `Bearer ${providerApiKey}`;

        const r = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model,
            prompt,
            n: Math.min(Math.max(Number(count) || 1, 1), 4),
            response_format: 'b64_json',
          }),
        });
        if (!r.ok) {
          const errBody = await r.text().catch(() => '');
          return res.status(r.status).json({ error: `خطای سرویس ارائه‌دهنده (${r.status}): ${errBody.slice(0, 300)}` });
        }
        const json: any = await r.json();
        const images = (json?.data || [])
          .map((item: any) => {
            if (item.b64_json) return { dataUrl: `data:image/png;base64,${item.b64_json}`, mimeType: 'image/png' };
            if (item.url) return { dataUrl: item.url, mimeType: 'image/png' };
            return null;
          })
          .filter(Boolean);
        return res.json({ interactionId: null, images, caption: '', tokens: 0 });
      }

      // Official Google Gemini Interactions API for Image Generation & Editing
      const client = createAiClient(baseUrl);
      const n = Math.min(Math.max(Number(count) || 1, 1), 4);
      const collectedImages: Array<{ dataUrl: string; mimeType: string }> = [];
      let lastInteractionId: string | null = null;
      let caption = '';
      let totalTokens = 0;

      const inputPayload = referenceImage?.data
        ? [
            {
              type: 'image',
              data: referenceImage.data,
              mime_type: referenceImage.mimeType || 'image/png',
            },
            { type: 'text', text: prompt.trim() },
          ]
        : prompt.trim();

      for (let i = 0; i < n; i++) {
        const genConfig: Record<string, any> = {
          image_config: {
            aspect_ratio: aspectRatio,
            image_size: imageSize,
          },
        };
        if (thinkingLevel && ['minimal', 'medium', 'high'].includes(thinkingLevel)) {
          genConfig.thinking_level = thinkingLevel;
        }

        const interaction = await (client.interactions as any).create({
          model,
          input: inputPayload,
          response_modalities: ['image', 'text'],
          generation_config: genConfig,
          store: true,
        });
        const extracted = extractInteractionOutput(interaction);
        lastInteractionId = extracted.id || lastInteractionId;
        if (extracted.text) caption = extracted.text;
        totalTokens += extracted.tokens;
        collectedImages.push(...extracted.images);
      }

      if (!collectedImages.length) {
        return res.status(502).json({ error: 'مدل هیچ تصویری برنگرداند. پرامپت دیگری امتحان کنید یا از Flux Free استفاده کنید.' });
      }

      return res.json({
        interactionId: lastInteractionId,
        images: collectedImages,
        caption,
        tokens: totalTokens,
      });
    } catch (err) {
      const formatted = formatServerError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. Video Generation Start (Omni 1.2 Flash via Interactions API background: true)
  app.post('/api/videos/start', async (req: Request, res: Response) => {
    const {
      baseUrl,
      model = 'gemini-omni-1.2-flash',
      prompt = '',
      aspectRatio = '16:9',
      resolution = '720p',
      duration = '5s',
      cameraMove,
      firstFrame,
      previousInteractionId,
    } = req.body || {};

    if (typeof prompt !== 'string' || (!prompt.trim() && (typeof previousInteractionId !== 'string' || !previousInteractionId))) {
      return res.status(400).json({ error: 'پرامپت ویدیو نمی‌تواند خالی یا نامعتبر باشد.' });
    }

    try {
      const client = createAiClient(baseUrl);
      const finalPrompt =
        cameraMove && cameraMove !== 'none'
          ? `${prompt.trim()}. Camera movement: ${cameraMove}.`
          : prompt.trim();

      const inputPayload = firstFrame?.data
        ? [
            {
              type: 'image',
              data: firstFrame.data,
              mime_type: firstFrame.mimeType || 'image/png',
            },
            { type: 'text', text: finalPrompt },
          ]
        : finalPrompt;

      const durStr = String(duration).endsWith('s') ? String(duration) : `${duration}s`;
      const resStr = String(resolution).toLowerCase() === '4k' ? '4k' : String(resolution).toLowerCase();

      const params: Record<string, any> = {
        model: model.includes('omni') ? model : 'gemini-omni-1.2-flash',
        input: inputPayload,
        background: true,
        store: true,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: aspectRatio === '9:16' ? '9:16' : '16:9',
          resolution: ['360p', '720p', '1080p', '4k'].includes(resStr) ? resStr : '720p',
          duration: durStr,
        },
      };
      if (previousInteractionId) {
        params.previous_interaction_id = previousInteractionId;
      }

      const interaction = await (client.interactions as any).create(params);
      const extracted = extractInteractionOutput(interaction);
      return res.json({
        interactionId: extracted.id,
        status: extracted.status,
        video: extracted.video,
      });
    } catch (err) {
      const formatted = formatServerError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 6. Poll Interaction Status & Decode Video/Image cleanly
  app.get('/api/interactions/:id', async (req: Request, res: Response) => {
    const id = req.params.id;
    if (!isSafeInteractionId(id)) return res.status(400).json({ error: 'Invalid interaction ID' });
    try {
      const interaction = await (getAi().interactions as any).get(id);
      const extracted = extractInteractionOutput(interaction);

      // If video returned as Google File URI, fetch binary server-side with GEMINI_API_KEY
      if (extracted.video?.uri && !extracted.video.dataUrl && isGoogleMediaHost(extracted.video.uri)) {
        try {
          const mediaResp = await fetch(extracted.video.uri, {
            headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY || '' },
          });
          if (mediaResp.ok) {
            const buf = Buffer.from(await mediaResp.arrayBuffer());
            const mime = mediaResp.headers.get('content-type') || extracted.video.mimeType || 'video/mp4';
            extracted.video = {
              dataUrl: `data:${mime};base64,${buf.toString('base64')}`,
              mimeType: mime,
            };
          }
        } catch {
          // keep uri if fetch fails
        }
      }

      return res.json(extracted);
    } catch (err) {
      const formatted = formatServerError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 7. Real Server-Side Interaction Cancellation
  app.post('/api/interactions/:id/cancel', async (req: Request, res: Response) => {
    const id = req.params.id;
    if (!isSafeInteractionId(id)) return res.status(400).json({ error: 'Invalid interaction ID' });
    try {
      await (getAi().interactions as any).cancel(id);
      return res.json({ cancelled: true, id });
    } catch (err) {
      const formatted = formatServerError(err);
      return res.status(formatted.status).json({ cancelled: false, error: formatted.message });
    }
  });

  // 8. Google Flow Prompt Bridge — polish prompt into cinematic English director prompt
  app.post('/api/flow/polish', async (req: Request, res: Response) => {
    const { prompt = '', aspectRatio = '16:9', duration = '8s', cameraMove = '' } = req.body || {};
    if (typeof prompt !== 'string' || !prompt.trim()) return res.status(400).json({ error: 'پرامپت خالی یا نامعتبر است.' });
    try {
      const interaction = await (getAi().interactions as any).create({
        model: 'gemini-4-hydrogen',
        input: `Rewrite the following video idea into a single, richly detailed cinematic English prompt ready to paste into Google Flow (Veo / Omni). Include lighting, lens, motion pacing, and atmosphere. Aspect ratio: ${aspectRatio}, Duration: ${duration}${cameraMove && cameraMove !== 'none' ? `, Camera: ${cameraMove}` : ''}. Output ONLY the final polished prompt with no intro or quotes.\n\nIdea:\n${prompt}`,
        store: false,
      });
      const out = extractInteractionOutput(interaction);
      return res.json({ polishedPrompt: out.text.trim() || prompt.trim() });
    } catch (err) {
      const formatted = formatServerError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 9. Audio Transcription (gemini-3.5-transcribe via v1beta audioAi)
  app.post('/api/transcribe', async (req: Request, res: Response) => {
    const { data, mimeType = 'audio/wav', prompt = 'Transcribe this audio accurately in its spoken language.' } = req.body || {};
    if (typeof data !== 'string' || !data) return res.status(400).json({ error: 'فایل صوتی ارسال نشده یا نامعتبر است.' });
    try {
      const interaction = await (getAudioAi().interactions as any).create({
        model: 'gemini-3.5-transcribe',
        input: [
          { type: 'audio', data, mime_type: mimeType },
          { type: 'text', text: prompt },
        ],
      });
      const out = extractInteractionOutput(interaction);
      return res.json({ text: out.text, interactionId: out.id, tokens: out.tokens });
    } catch (err) {
      const formatted = formatServerError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 10. Auto-Subtitles Generator (timed JSON cues for audio/video)
  app.post('/api/subtitles/generate', async (req: Request, res: Response) => {
    const { data, mimeType = 'audio/mp3', targetLang = 'fa', durationSec = 30 } = req.body || {};
    if (typeof data !== 'string' || !data) return res.status(400).json({ error: 'فایل صوتی یا ویدیویی ارسال نشده یا نامعتبر است.' });

    try {
      const mediaType = String(mimeType).startsWith('video/') ? 'video' : 'audio';
      const langLabel = targetLang === 'en' ? 'English' : 'fluent natural Persian (فارسی)';

      // First try direct structured timed subtitle extraction with gemini-4-hydrogen
      const interaction = await (getAi().interactions as any).create({
        model: 'gemini-4-hydrogen',
        input: [
          { type: mediaType, data, mime_type: mimeType },
          {
            type: 'text',
            text: `Listen carefully to the attached ${mediaType} (approx ${Math.round(durationSec)} seconds) and generate accurate, well-paced timed subtitles in ${langLabel}. Each cue should have numeric start and end timestamps in seconds (e.g. start: 0.0, end: 3.4) and concise readable text.`,
          },
        ],
        response_format: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              start: { type: Type.NUMBER, description: 'Start time in seconds' },
              end: { type: Type.NUMBER, description: 'End time in seconds' },
              text: { type: Type.STRING, description: 'Subtitle line text' },
            },
            required: ['start', 'end', 'text'],
          },
        },
        store: true,
      });

      const out = extractInteractionOutput(interaction);
      let cues: Array<{ id: string; start: number; end: number; text: string }> = [];
      try {
        const parsed = JSON.parse(out.text || '[]');
        if (Array.isArray(parsed)) {
          cues = parsed
            .filter((c: any) => typeof c?.text === 'string' && c.text.trim())
            .map((c: any, idx: number) => ({
              id: `sub_${Date.now()}_${idx}`,
              start: Math.max(0, Number(c.start) || 0),
              end: Math.max((Number(c.start) || 0) + 0.5, Number(c.end) || (Number(c.start) || 0) + 2.5),
              text: c.text.trim(),
            }));
        }
      } catch {
        cues = [];
      }

      return res.json({ interactionId: out.id, cues, tokens: out.tokens });
    } catch (err) {
      const formatted = formatServerError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 11. Expressive Text-to-Speech (gemini-3.8-flash-lite-tts & gemini-3.8-flash-tts via v1beta audioAi)
  app.post('/api/tts', async (req: Request, res: Response) => {
    const {
      mode = 'single',
      text = '',
      voice = 'Kore',
      language = 'fa-IR',
      style = 'Clear, warm, natural studio narrator',
      dialogue = [],
    } = req.body || {};

    try {
      if (mode === 'dialogue' && Array.isArray(dialogue) && dialogue.length > 0) {
        const uniqueSpeakers = new Map<string, string>();
        const inputBlocks = dialogue.map((line: any) => {
          const speaker = String(line.speaker || 'Speaker 1').trim();
          const spVoice = String(line.voice || 'Kore');
          uniqueSpeakers.set(speaker, spVoice);
          return {
            type: 'text',
            text: `${speaker}: ${String(line.text || '').trim()}`,
            annotations: [
              {
                type: 'speech_metadata',
                speaker,
                style: String(line.style || 'Natural expressive dialogue'),
              },
            ],
          };
        });

        const speakers = Array.from(uniqueSpeakers.entries()).map(([speaker, spVoice]) => ({
          speaker,
          voice: spVoice,
        }));

        const interaction = await (getAudioAi().interactions as any).create({
          model: 'gemini-3.8-flash-tts',
          input: inputBlocks,
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: { speakers },
          },
        });

        const audio = interaction?.output_audio;
        if (!audio?.data) {
          return res.status(502).json({ error: 'خروجی صوتی از مدل دریافت نشد.' });
        }
        return res.json({
          audioBase64: audio.data,
          mimeType: audio.mime_type || 'audio/wav',
          model: 'gemini-3.8-flash-tts',
        });
      }

      if (typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'متن برای تبدیل به گفتار خالی یا نامعتبر است.' });
      }

      const interaction = await (getAudioAi().interactions as any).create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: text.trim(),
            annotations: style
              ? [
                  {
                    type: 'speech_metadata',
                    style,
                  },
                ]
              : undefined,
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language,
              voice,
            },
          ],
        },
      });

      const audio = interaction?.output_audio;
      if (!audio?.data) {
        return res.status(502).json({ error: 'خروجی صوتی از مدل دریافت نشد.' });
      }
      return res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        model: 'gemini-3.8-flash-lite-tts',
      });
    } catch (err) {
      const formatted = formatServerError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 12. Provider Model Sync & Live Balance Inquiry
  app.post('/api/providers/sync', async (req: Request, res: Response) => {
    const { provider = 'google', baseUrl, modelsPath = '/models', balancePath = '', providerApiKey } = req.body || {};

    try {
      if (provider === 'google') {
        const syncedModels: Array<{ id: string; category: string; pricingNote: string; tier: string }> = [
          { id: 'gemini-4-hydrogen', category: 'chat', pricingNote: 'رایگان در AI Studio / سریع و همه‌کاره', tier: 'Free & Paid' },
          { id: 'gemini-3.1-flash-lite', category: 'chat', pricingNote: 'کمترین تاخیر · بسیار اقتصادی', tier: 'Free & Paid' },
          { id: 'gemini-2.5-flash', category: 'chat', pricingNote: 'مدل پشتیبان پایدار و سریع', tier: 'Free & Paid' },
          { id: 'gemini-4-neon', category: 'chat', pricingNote: 'تحلیل پیشرفته تصویر، ویدیو و کدنویسی', tier: 'Paid' },
          { id: 'gemini-4-carbon', category: 'chat', pricingNote: 'تفکر عمیق (High Thinking)', tier: 'Paid' },
          { id: 'gemini-4-live', category: 'live', pricingNote: 'گفت‌وگوی صوتی زنده دوطرفه', tier: 'Live v1beta' },
          { id: 'gemini-4-live-translate', category: 'live', pricingNote: 'ترجمه گفتار به گفتار هم‌زمان', tier: 'Live v1beta' },
          { id: 'gemini-3.5-transcribe-live', category: 'live', pricingNote: 'تایپ صوتی زنده (Speech-to-Text)', tier: 'Live v1beta' },
          { id: 'gemini-3.8-flash-lite-tts', category: 'audio', pricingNote: 'تبدیل متن به گفتار سریع (WAV)', tier: 'Audio v1beta' },
          { id: 'gemini-3.8-flash-tts', category: 'audio', pricingNote: 'پادکست دوگوینده و طراحی صدا', tier: 'Audio v1beta' },
          { id: 'gemini-3.5-transcribe', category: 'audio', pricingNote: 'رونویسی دقیق فایل‌های صوتی', tier: 'Audio v1beta' },
          { id: 'flux-free', category: 'image', pricingNote: '۰ کردیت · کاملاً رایگان بدون Billing', tier: 'Free' },
          { id: 'gemini-nano-banana-2.1', category: 'image', pricingNote: '۰ کردیت در Flow · کیفیت استودیویی 1K/2K/4K', tier: 'Flow / Paid' },
          { id: 'gemini-3.1-flash-lite-image', category: 'image', pricingNote: '۰ کردیت در Flow · سریع و دقیق', tier: 'Flow / Paid' },
          { id: 'gemini-3.1-flash-image', category: 'image', pricingNote: '۰ کردیت در Flow · تصویرسازی متعادل', tier: 'Flow / Paid' },
          { id: 'gemini-3-pro-image', category: 'image', pricingNote: '۰ تا ۲ کردیت (4K) · پرو استودیویی', tier: 'Flow / Paid' },
          { id: 'gemini-omni-1.2-flash', category: 'video', pricingNote: '360p: ۲۰ کر | 720p (15s): ۶۰ کر | 4K: +۵۰ کر', tier: 'Interactions / Paid' },
          { id: 'veo-3.1-lite', category: 'video', pricingNote: '۱۰ کردیت (۵ کر در Ultra) · Google Flow', tier: 'Google Flow' },
        ];

        // Verify live Gemini API connection only when GEMINI_API_KEY is configured in server env
        const hasServerKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
        let liveApiVerified = false;
        let verifyError = '';
        if (hasServerKey) {
          try {
            const client = createAiClient(baseUrl);
            const pager = await client.models.list({ config: { pageSize: 10 } });
            for await (const m of pager) {
              if (m.name) liveApiVerified = true;
              break;
            }
          } catch (err) {
            verifyError = err instanceof Error ? err.message : String(err);
          }
        }

        return res.json({
          ok: true,
          hasKey: hasServerKey,
          liveApiVerified,
          pricing: liveApiVerified ? syncedModels : [],
          balance: {
            live: false,
            verified: liveApiVerified,
            remaining: null,
            total: null,
            note: !hasServerKey
              ? 'کلید GEMINI_API_KEY در فایل .env سرور تنظیم نشده است.'
              : liveApiVerified
                ? 'اتصال رسمی به Gemini API تایید شد.'
                : `کلید GEMINI_API_KEY تایید نشد (${verifyError || 'بررسی کنید'}).`,
          },
        });
      }

      // OpenAI-compatible provider sync (Hoosha, AvalAI, GapGPT, MetisAI, OpenAI, OpenRouter)
      if (providerApiKey !== undefined && providerApiKey !== null && typeof providerApiKey !== 'string') {
        return res.status(400).json({ error: 'فرمت کلید API نامعتبر است.' });
      }
      const trimmedKey = typeof providerApiKey === 'string' ? providerApiKey.trim() : '';
      if (!trimmedKey) {
        return res.json({
          ok: true,
          hasKey: false,
          liveApiVerified: false,
          pricing: [],
          balance: {
            live: false,
            verified: false,
            remaining: null,
            total: null,
            note: 'کلید API این ارائه‌دهنده هنوز وارد نشده است.',
          },
        });
      }

      if (!baseUrl || !isSafeExternalUrl(baseUrl)) {
        return res.status(400).json({ error: 'آدرس Base URL معتبر نیست.' });
      }
      const headers: Record<string, string> = {
        Authorization: `Bearer ${trimmedKey}`,
      };

      const cleanBase = String(baseUrl).trim().replace(/\/+$/, '');
      const rawModelsPath = typeof modelsPath === 'string' ? modelsPath.trim() : '/models';
      const modelsUrl = rawModelsPath.startsWith('http') ? rawModelsPath : `${cleanBase}${rawModelsPath}`;
      if (!isSafeExternalUrl(modelsUrl)) {
        return res.status(400).json({ error: 'آدرس مسیر مدل‌ها معتبر نیست.' });
      }
      const pricing: Array<{ id: string; category: string; pricingNote: string; tier: string }> = [];

      const mr = await fetch(modelsUrl, { headers });
      if (mr.ok) {
        const mJson: any = await mr.json();
        const list = Array.isArray(mJson?.data) ? mJson.data : [];
        for (const item of list.slice(0, 60)) {
          const id = String(item.id || '');
          if (!id) continue;
          const lower = id.toLowerCase();
          const category =
            lower.includes('veo') || lower.includes('omni') || lower.includes('sora') || lower.includes('kling') || lower.includes('runway') || lower.includes('luma')
              ? 'video'
              : lower.includes('image') || lower.includes('flux') || lower.includes('banana') || lower.includes('dall')
                ? 'image'
                : lower.includes('live') || lower.includes('realtime')
                  ? 'live'
                  : 'chat';
          const pIn = item?.pricing?.prompt ? `$${(Number(item.pricing.prompt) * 1e6).toFixed(2)}/1M` : 'تعرفه زنده ارائه‌دهنده';
          pricing.push({ id, category, pricingNote: pIn, tier: provider.toUpperCase() });
        }
      }

      let balance: Record<string, any> = { live: false, verified: false, remaining: null, total: null, note: '' };
      if (balancePath) {
        const balUrl = balancePath.startsWith('http') ? balancePath : `${cleanBase}${balancePath}`;
        if (isSafeExternalUrl(balUrl)) {
          try {
            const br = await fetch(balUrl, { headers });
            if (br.ok) {
              const bJson: any = await br.json();
              const rem =
                bJson?.data?.total_credits !== undefined && bJson?.data?.total_usage !== undefined
                  ? Number(bJson.data.total_credits) - Number(bJson.data.total_usage)
                  : bJson?.remaining ?? bJson?.balance ?? bJson?.credit ?? bJson?.credits ?? null;
              const tot = bJson?.data?.total_credits ?? bJson?.total ?? null;
              if (rem !== null) {
                balance = {
                  live: true,
                  verified: true,
                  remaining: Number(rem),
                  total: tot !== null ? Number(tot) : null,
                  note: 'استعلام زنده از API',
                };
              }
            }
          } catch {
            // balance endpoint optional
          }
        }
      }

      const verified = mr.ok || Boolean(balance.live);
      if (!balance.live && verified) {
        balance.verified = true;
        balance.note = 'کلید API تایید شد (این درگاه اندپوینت موجودی برنمی‌گرداند).';
      }

      return res.json({ ok: true, hasKey: true, liveApiVerified: verified, pricing, balance });
    } catch (err) {
      const formatted = formatServerError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const server = http.createServer(app);

  // Mount Vite middleware in dev or static dist in production (skip in API-only test harness)
  if (options.enableVite !== false) {
    if (!IS_PROD) {
      const { createServer: createViteServer } = await import('vite');
      const hmrDisabled = process.env.DISABLE_HMR === 'true';
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: hmrDisabled ? false : { server },
          ws: hmrDisabled ? false : undefined,
        },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.resolve(__dirname, 'dist');
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        const indexFile = path.join(distPath, 'index.html');
        if (fs.existsSync(indexFile)) {
          res.sendFile(indexFile);
        } else {
          res.status(404).send('Build output not found.');
        }
      });
    }
  }

  // ============================================================
  // WEBSOCKET BRIDGE FOR GEMINI LIVE API (v1beta)
  // Modes: voice (gemini-4-live), translate (gemini-4-live-translate), transcribe (gemini-3.5-transcribe-live)
  // ============================================================
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (reqUrl.pathname === '/ws/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', async (clientWs: WebSocket, request: http.IncomingMessage) => {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host}`);
    const mode = reqUrl.searchParams.get('mode') || 'voice';
    const voice = reqUrl.searchParams.get('voice') || 'Zephyr';
    const targetLang = reqUrl.searchParams.get('targetLang') || 'en';
    const thinkingParam = reqUrl.searchParams.get('thinking') || 'minimal';
    const customSys = reqUrl.searchParams.get('sys') || '';

    const safeSend = (obj: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(obj));
      }
    };

    if (!process.env.GEMINI_API_KEY) {
      safeSend({ type: 'error', message: 'کلید GEMINI_API_KEY در متغیرهای محیطی (.env) سرور تنظیم نشده است.' });
      clientWs.close();
      return;
    }

    let session: any = null;
    try {
      let model = 'gemini-4-live';
      const config: Record<string, any> = {};

      if (mode === 'translate') {
        model = 'gemini-4-live-translate';
        config.responseModalities = [Modality.AUDIO];
        config.inputAudioTranscription = {};
        config.outputAudioTranscription = {};
        config.translationConfig = {
          targetLanguageCode: targetLang,
          echoTargetLanguage: false,
        };
        if (voice && voice !== 'mirror') {
          config.speechConfig = {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
          };
        }
      } else if (mode === 'transcribe') {
        model = 'gemini-3.5-transcribe-live';
        config.responseModalities = [Modality.TEXT];
        config.inputAudioTranscription = { languageCodes: [] };
      } else {
        model = 'gemini-4-live';
        config.responseModalities = [Modality.AUDIO];
        config.inputAudioTranscription = {};
        config.outputAudioTranscription = {};
        config.speechConfig = {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: voice || 'Zephyr' } },
        };
        config.systemInstruction =
          customSys ||
          'You are Negar (نگار), a warm, articulate, helpful Persian and English creative studio assistant. Keep spoken replies concise, friendly, and natural.';
        if (thinkingParam === 'low') config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        else if (thinkingParam === 'medium') config.thinkingConfig = { thinkingLevel: ThinkingLevel.MEDIUM };
        else if (thinkingParam === 'high') config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
      }

      session = await getLiveAi().live.connect({
        model,
        config,
        callbacks: {
          onopen: () => {
            safeSend({ type: 'ready', model, mode });
          },
          onmessage: (message: LiveServerMessage) => {
            const content: any = message.serverContent;
            if (content?.inputTranscription?.text) {
              safeSend({ type: 'inputTranscript', text: content.inputTranscription.text });
            }
            if (content?.outputTranscription?.text) {
              safeSend({ type: 'outputTranscript', text: content.outputTranscription.text });
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                safeSend({ type: 'audio', audio: part.inlineData.data });
              }
              if (part.text) {
                safeSend({ type: 'outputTranscript', text: part.text });
              }
            }
            if (content?.interrupted) {
              safeSend({ type: 'interrupted' });
            }
            if (content?.turnComplete) {
              safeSend({ type: 'turnComplete' });
            }
          },
          onerror: (err: any) => {
            safeSend({ type: 'error', message: err?.message || 'خطای اتصال زنده به Gemini Live' });
          },
          onclose: () => {
            safeSend({ type: 'closed' });
          },
        },
      });
    } catch (err) {
      const formatted = formatServerError(err);
      safeSend({ type: 'error', message: formatted.message });
      clientWs.close();
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session) return;
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.audio) {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.text) {
          session.sendRealtimeInput({ text: msg.text });
        }
      } catch {
        // ignore malformed frames
      }
    });

    clientWs.on('close', () => {
      try {
        session?.close?.();
      } catch {
        // ignore
      }
    });
  });

  return { app, server, wss };
}

const isMainEntry = (() => {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(__filename);
  } catch {
    return path.resolve(process.argv[1]) === __filename;
  }
})();
if (isMainEntry) {
  createStudioServer({ enableVite: true })
    .then(({ server }) => {
      server.listen(PORT, '0.0.0.0', () => {
        console.log(`Negar Studio server running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start Negar Studio server:', err);
      process.exit(1);
    });
}
