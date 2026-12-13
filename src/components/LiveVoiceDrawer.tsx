import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Languages, Radio, X, Volume2, Copy } from 'lucide-react';
import { Lang } from '../types';

export type LiveMode = 'voice' | 'translate' | 'transcribe';

interface LiveVoiceDrawerProps {
  open: boolean;
  initialMode?: LiveMode;
  lang: Lang;
  onClose: () => void;
  onInsertTranscript?: (text: string) => void;
  onNotify: (msg: string, tone?: 'info' | 'ok' | 'warn' | 'error') => void;
}

const VOICES = ['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir'];
const TARGET_LANGS = [
  { code: 'en', labelFa: 'انگلیسی (English)', labelEn: 'English' },
  { code: 'fa', labelFa: 'فارسی (Persian)', labelEn: 'Persian (فارسی)' },
  { code: 'ar', labelFa: 'عربی (Arabic)', labelEn: 'Arabic' },
  { code: 'fr', labelFa: 'فرانسوی (French)', labelEn: 'French' },
  { code: 'de', labelFa: 'آلمانی (German)', labelEn: 'German' },
  { code: 'es', labelFa: 'اسپانیایی (Spanish)', labelEn: 'Spanish' },
  { code: 'tr', labelFa: 'ترکی استانبولی (Turkish)', labelEn: 'Turkish' },
  { code: 'ja', labelFa: 'ژاپنی (Japanese)', labelEn: 'Japanese' },
];

function float32ToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const samples = Math.floor(bytes.length / 2);
  const float32 = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    float32[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return float32;
}

export const LiveVoiceDrawer: React.FC<LiveVoiceDrawerProps> = ({
  open,
  initialMode = 'voice',
  lang,
  onClose,
  onInsertTranscript,
  onNotify,
}) => {
  const [mode, setMode] = useState<LiveMode>(initialMode);
  const [voice, setVoice] = useState('Zephyr');
  const [targetLang, setTargetLang] = useState('en');
  const [thinking, setThinking] = useState<'minimal' | 'low' | 'medium' | 'high'>('minimal');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [inputLines, setInputLines] = useState<string[]>([]);
  const [outputLines, setOutputLines] = useState<string[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const activeWsOpenRef = useRef<boolean>(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const clearPlaybackQueue = () => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeSourcesRef.current = [];
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    }
  };

  const stopSession = () => {
    activeWsOpenRef.current = false;
    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    clearPlaybackQueue();
    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setStatus('idle');
  };

  useEffect(() => {
    if (!open) {
      stopSession();
    }
    return () => stopSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const scheduleAudioChunk = (base64Pcm: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    const float32 = base64Pcm16ToFloat32(base64Pcm);
    const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
    audioBuffer.copyToChannel(float32, 0);
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + audioBuffer.duration;
    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
    };
  };

  const startSession = async () => {
    stopSession();
    setErrorMsg('');
    setInputLines([]);
    setOutputLines([]);
    setStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const qs = new URLSearchParams({
        mode,
        voice: mode === 'translate' ? voice : voice,
        targetLang,
        thinking,
      });
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live?${qs.toString()}`);
      wsRef.current = ws;

      ws.onopen = () => {
        activeWsOpenRef.current = true;
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;
        source.connect(processor);
        processor.connect(inputCtx.destination);

        processor.onaudioprocess = (e) => {
          if (!activeWsOpenRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
            return;
          }
          const base64 = float32ToPcm16Base64(e.inputBuffer.getChannelData(0));
          wsRef.current.send(JSON.stringify({ audio: base64 }));
        };
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'ready') {
            setStatus('live');
          } else if (msg.type === 'audio' && msg.audio) {
            scheduleAudioChunk(msg.audio);
          } else if (msg.type === 'inputTranscript' && msg.text) {
            setInputLines((prev) => [...prev.slice(-14), msg.text]);
          } else if (msg.type === 'outputTranscript' && msg.text) {
            setOutputLines((prev) => [...prev.slice(-14), msg.text]);
          } else if (msg.type === 'interrupted') {
            clearPlaybackQueue();
          } else if (msg.type === 'error') {
            setErrorMsg(msg.message || 'خطای اتصال زنده');
            setStatus('error');
            onNotify(msg.message || 'خطای اتصال زنده', 'error');
          } else if (msg.type === 'closed') {
            setStatus('idle');
          }
        } catch {
          // ignore
        }
      };

      ws.onerror = () => {
        setErrorMsg(lang === 'fa' ? 'عدم برقراری اتصال WebSocket به سرور لایو.' : 'WebSocket connection error.');
        setStatus('error');
      };

      ws.onclose = () => {
        activeWsOpenRef.current = false;
        setStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'دسترسی به میکروفون تایید نشد.';
      setErrorMsg(msg);
      setStatus('error');
      onNotify(msg, 'error');
    }
  };

  if (!open) return null;

  const fullUserTranscript = inputLines.join(' ').trim();
  const fullAiTranscript = outputLines.join(' ').trim();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(5, 4, 12, 0.72)', backdropFilter: 'blur(8px)' }}
    >
      <div
        className="w-full max-w-2xl rounded-3xl p-5 border flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
        style={{
          background: 'var(--bg-surface-solid)',
          borderColor: 'var(--border-strong)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
        }}
      >
        <div className="flex items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2.5">
            <Radio className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <div>
              <h3 className="text-base font-extrabold" style={{ color: 'var(--text-primary)' }}>
                {lang === 'fa'
                  ? 'اتاق صوتی زنده، ترجمه هم‌زمان و تایپ صوتی'
                  : 'Live Voice, Simultaneous Translation & Live Transcription'}
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                gemini-4-live · gemini-4-live-translate · gemini-3.5-transcribe-live
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopSession();
              onClose();
            }}
            className="studio-btn-secondary px-2.5 py-2"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Selector Tabs */}
        <div className="grid grid-cols-3 gap-2 p-1 rounded-xl" style={{ background: 'var(--bg-input)' }}>
          {(
            [
              { id: 'voice', labelFa: 'گفت‌وگوی زنده', labelEn: 'Live Voice', icon: Volume2 },
              { id: 'translate', labelFa: 'ترجمه هم‌زمان', labelEn: 'Live Translate', icon: Languages },
              { id: 'transcribe', labelFa: 'تایپ صوتی زنده', labelEn: 'Live Transcribe', icon: Mic },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={status === 'live' || status === 'connecting'}
                onClick={() => setMode(tab.id)}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                style={{
                  background: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  border: active ? '1px solid var(--border-strong)' : '1px solid transparent',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{lang === 'fa' ? tab.labelFa : tab.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Mode Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {mode !== 'transcribe' && (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                {lang === 'fa' ? 'صدای گوینده (Preset Voice)' : 'Preset Voice'}
              </label>
              <select
                className="studio-select"
                value={voice}
                disabled={status === 'live'}
                onChange={(e) => setVoice(e.target.value)}
              >
                {mode === 'translate' && (
                  <option value="mirror">{lang === 'fa' ? 'بازتاب صدای خود گوینده (Mirror)' : 'Mirror Speaker Voice'}</option>
                )}
                {VOICES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === 'translate' && (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                {lang === 'fa' ? 'زبان مقصد ترجمه صوتی' : 'Target Translation Language'}
              </label>
              <select
                className="studio-select"
                value={targetLang}
                disabled={status === 'live'}
                onChange={(e) => setTargetLang(e.target.value)}
              >
                {TARGET_LANGS.map((tl) => (
                  <option key={tl.code} value={tl.code}>
                    {lang === 'fa' ? tl.labelFa : tl.labelEn}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === 'voice' && (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                {lang === 'fa' ? 'سطح تفکر در مکالمه زنده' : 'Live Thinking Level'}
              </label>
              <select
                className="studio-select"
                value={thinking}
                disabled={status === 'live'}
                onChange={(e) => setThinking(e.target.value as any)}
              >
                <option value="minimal">{lang === 'fa' ? 'حداقل (فوق سریع)' : 'Minimal (Fastest)'}</option>
                <option value="low">{lang === 'fa' ? 'پایین' : 'Low'}</option>
                <option value="medium">{lang === 'fa' ? 'متوسط' : 'Medium'}</option>
                <option value="high">{lang === 'fa' ? 'عمیق (High)' : 'High'}</option>
              </select>
            </div>
          )}
        </div>

        {/* Live Session Controls */}
        <div
          className="rounded-2xl p-4 border flex flex-col sm:flex-row items-center justify-between gap-3"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
        >
          <div className="text-xs">
            <div className="font-bold" style={{ color: 'var(--text-primary)' }}>
              {status === 'live'
                ? lang === 'fa'
                  ? 'میکروفون فعال است — صحبت کنید (16kHz → 24kHz)'
                  : 'Live microphone active — speak naturally'
                : status === 'connecting'
                  ? lang === 'fa'
                    ? 'در حال برقراری اتصال با سرور Gemini Live...'
                    : 'Connecting to Gemini Live...'
                  : lang === 'fa'
                    ? 'آماده شروع جلسه صوتی زنده'
                    : 'Ready to start live audio session'}
            </div>
            {errorMsg && (
              <div className="mt-1 font-semibold" style={{ color: 'var(--danger)' }}>
                {errorMsg}
              </div>
            )}
          </div>

          {status === 'live' || status === 'connecting' ? (
            <button type="button" onClick={stopSession} className="studio-btn-danger">
              <MicOff className="w-4 h-4" />
              {lang === 'fa' ? 'پایان جلسه زنده' : 'Stop Live Session'}
            </button>
          ) : (
            <button type="button" onClick={startSession} className="studio-btn-primary">
              <Mic className="w-4 h-4" />
              {lang === 'fa' ? 'شروع میکروفون زنده' : 'Start Live Mic'}
            </button>
          )}
        </div>

        {/* Live Bilingual Transcript Panes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl p-3.5 border min-h-[130px]" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                {lang === 'fa' ? 'متن گفتار شما (ورودی)' : 'Your Spoken Input'}
              </span>
              {fullUserTranscript && onInsertTranscript && (
                <button
                  type="button"
                  onClick={() => {
                    onInsertTranscript(fullUserTranscript);
                    onNotify(lang === 'fa' ? 'متن به کادر چت منتقل شد' : 'Inserted into chat input', 'ok');
                  }}
                  className="text-[11px] font-bold underline cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  {lang === 'fa' ? 'ارسال به چت' : 'Insert to Chat'}
                </button>
              )}
            </div>
            <p className="text-xs leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--text-primary)' }}>
              {fullUserTranscript || (lang === 'fa' ? 'پس از شروع، گفتار شما اینجا رونویسی می‌شود...' : 'Your speech transcript will appear here...')}
            </p>
          </div>

          <div className="rounded-2xl p-3.5 border min-h-[130px]" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold" style={{ color: 'var(--accent)' }}>
                {mode === 'translate'
                  ? lang === 'fa'
                    ? 'ترجمه هم‌زمان (خروجی)'
                    : 'Simultaneous Translation'
                  : lang === 'fa'
                    ? 'پاسخ صوتی نگار'
                    : 'Negar Live Response'}
              </span>
              {fullAiTranscript && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(fullAiTranscript).catch(() => {});
                    onNotify(lang === 'fa' ? 'کپی شد' : 'Copied', 'ok');
                  }}
                  className="p-1 rounded hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-xs leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--text-primary)' }}>
              {fullAiTranscript || (lang === 'fa' ? 'پاسخ یا ترجمه هم‌زمان اینجا نمایش داده می‌شود...' : 'Live reply or translation will appear here...')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
