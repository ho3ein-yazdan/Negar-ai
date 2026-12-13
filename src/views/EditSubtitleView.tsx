import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sliders,
  Subtitles,
  Volume2,
  Upload,
  RotateCcw,
  Download,
  Sparkles,
  Plus,
  Trash2,
  Copy,
  FileAudio,
  Users,
  User,
} from 'lucide-react';
import {
  Lang,
  LedgerEntry,
  ModalConfig,
  ProviderConfig,
  SoundPack,
  SubtitleCue,
  ToastItem,
} from '../types';
import {
  generateImagesInteraction,
  generateSubtitlesInteraction,
  synthesizeTtsAudio,
  transcribeAudioFile,
} from '../services/geminiInteractions';
import { playSfx } from '../services/sfx';
import { SectionHero } from '../components/SectionHero';
import { RobotJobController } from './ImageStudioView';

interface EditSubtitleViewProps {
  lang: Lang;
  soundPack: SoundPack;
  provider: ProviderConfig;
  subtitles: SubtitleCue[];
  incomingImage: string | null;
  onClearIncomingImage: () => void;
  onUpdateSubtitles: (cues: SubtitleCue[]) => void;
  onRecordUsage: (entry: {
    task: LedgerEntry['task'];
    model: string;
    credits: number;
    tokens: number;
    status: LedgerEntry['status'];
  }) => void;
  robotJob: RobotJobController;
  onOpenModal: (cfg: ModalConfig) => void;
  onNotify: (msg: string, tone?: ToastItem['tone']) => void;
}

interface FilterState {
  brightness: number;
  contrast: number;
  saturate: number;
  blur: number;
  sepia: number;
  hue: number;
  grayscale: number;
  invert: number;
}

const DEFAULT_FILTERS: FilterState = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  blur: 0,
  sepia: 0,
  hue: 0,
  grayscale: 0,
  invert: 0,
};

const FILTER_PRESETS: Array<{ nameFa: string; nameEn: string; f: Partial<FilterState> }> = [
  { nameFa: 'اصلی', nameEn: 'Original', f: DEFAULT_FILTERS },
  { nameFa: 'طلای هخامنشی', nameEn: 'Persepolis Gold', f: { brightness: 105, contrast: 112, saturate: 122, sepia: 22 } },
  { nameFa: 'سینمایی گرم', nameEn: 'Cinema Warm', f: { brightness: 102, contrast: 118, saturate: 115, sepia: 14 } },
  { nameFa: 'نئون تهران', nameEn: 'Neon Tehran', f: { brightness: 104, contrast: 125, saturate: 155, hue: 12 } },
  { nameFa: 'سیاه‌وسفید نوآر', nameEn: 'Noir B&W', f: { contrast: 132, grayscale: 100, brightness: 98 } },
  { nameFa: 'فیلم وینتیج', nameEn: 'Vintage Film', f: { contrast: 94, saturate: 84, sepia: 38, brightness: 104 } },
];

const TTS_VOICES = ['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir', 'Aoede', 'Leda', 'Orus'];

function formatSrtTime(sec: number): string {
  const safe = Math.max(0, Number(sec) || 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(
    2,
    '0'
  )},${String(ms).padStart(3, '0')}`;
}

export const EditSubtitleView: React.FC<EditSubtitleViewProps> = ({
  lang,
  soundPack,
  provider,
  subtitles,
  incomingImage,
  onClearIncomingImage,
  onUpdateSubtitles,
  onRecordUsage,
  robotJob,
  onOpenModal,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'image' | 'subtitles' | 'tts'>('image');

  // --- Image Filter & AI Edit state ---
  const [sourceImgUrl, setSourceImgUrl] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [aiEditPrompt, setAiEditPrompt] = useState('');
  const [aiEditModel, setAiEditModel] = useState('gemini-nano-banana-2.1');
  const [aiEditBusy, setAiEditBusy] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);
  const imgFileRef = useRef<HTMLInputElement | null>(null);

  // --- Subtitles & Transcribe state ---
  const [mediaFileUrl, setMediaFileUrl] = useState<string | null>(null);
  const [mediaMimeType, setMediaMimeType] = useState<string>('');
  const [mediaFileName, setMediaFileName] = useState<string>('');
  const [mediaDuration, setMediaDuration] = useState<number>(30);
  const [currentPlaySec, setCurrentPlaySec] = useState<number>(0);
  const [subTargetLang, setSubTargetLang] = useState<'fa' | 'en'>('fa');
  const [transcriptText, setTranscriptText] = useState<string>('');
  const [mediaBusy, setMediaBusy] = useState(false);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);

  // --- TTS & Podcast state ---
  const [ttsMode, setTtsMode] = useState<'single' | 'dialogue'>('single');
  const [ttsText, setTtsText] = useState(
    lang === 'fa'
      ? 'سلام! به استودیو نگار خوش آمدید. اینجا هنر اصیل ایرانی با هوش مصنوعی مدرن هم‌آوا می‌شود.'
      : 'Welcome to Negar Studio, where Persian artistry meets next-generation generative AI.'
  );
  const [ttsVoice, setTtsVoice] = useState('Zephyr');
  const [ttsLang, setTtsLang] = useState('fa-IR');
  const [ttsStyle, setTtsStyle] = useState('warm cinematic studio narrator');
  const [dialogueLines, setDialogueLines] = useState<
    Array<{ id: string; speaker: string; voice: string; style: string; text: string }>
  >([
    {
      id: 'dl_1',
      speaker: 'نگار',
      voice: 'Kore',
      style: 'cheerful podcast host',
      text: 'سلام به شنوندگان عزیز! امروز درباره طراحی خلاقانه با هوش مصنوعی صحبت می‌کنیم.',
    },
    {
      id: 'dl_2',
      speaker: 'آرش',
      voice: 'Puck',
      style: 'thoughtful studio director',
      text: 'سلام نگار جان! <laugh> واقعاً سرعت و کیفیت ابزارهای جدید شگفت‌انگیز شده.',
    },
  ]);
  const [ttsAudioUrl, setTtsAudioUrl] = useState<string | null>(null);
  const [ttsBusy, setTtsBusy] = useState(false);

  // Accept incoming image from Image Studio
  useEffect(() => {
    if (incomingImage) {
      setSourceImgUrl(incomingImage);
      setFilters(DEFAULT_FILTERS);
      setSubTab('image');
      onClearIncomingImage();
    }
  }, [incomingImage, onClearIncomingImage]);

  const filterCssString = useMemo(
    () =>
      `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturate}%) blur(${filters.blur}px) sepia(${filters.sepia}%) hue-rotate(${filters.hue}deg) grayscale(${filters.grayscale}%) invert(${filters.invert}%)`,
    [filters]
  );

  // Render image with filters onto canvas
  useEffect(() => {
    if (!sourceImgUrl) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImgRef.current = img;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.filter = filterCssString;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = sourceImgUrl;
  }, [sourceImgUrl, filterCssString]);

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setSourceImgUrl(String(reader.result || ''));
      setFilters(DEFAULT_FILTERS);
    };
    reader.readAsDataURL(file);
  };

  const handleExportFilteredPng = () => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceImgUrl) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `negar-edited-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    playSfx('success', soundPack);
  };

  const handleAiImageEdit = async () => {
    if (!sourceImgUrl || !aiEditPrompt.trim() || aiEditBusy) return;
    playSfx('click', soundPack);
    setAiEditBusy(true);

    const canvasDataUrl = canvasRef.current ? canvasRef.current.toDataURL('image/png') : sourceImgUrl;

    const signal = robotJob.start({
      kind: 'edit',
      title: lang === 'fa' ? 'در حال ویرایش هوشمند تصویر...' : 'Applying AI Image Edit...',
      subText: aiEditModel,
      phaseText: lang === 'fa' ? 'تحلیل تصویر و اعمال تغییرات...' : 'Analyzing image & applying edits...',
      estimatedSeconds: 14,
      prompt: aiEditPrompt.trim(),
    });

    try {
      const res = await generateImagesInteraction({
        provider,
        model: aiEditModel,
        prompt: aiEditPrompt.trim(),
        aspectRatio: '1:1',
        imageSize: '1K',
        count: 1,
        thinkingLevel: 'medium',
        referenceDataUrl: canvasDataUrl,
        signal,
      });

      if (signal.aborted) return;

      const edited = res.images[0]?.dataUrl;
      if (!edited) throw new Error(lang === 'fa' ? 'تصویر ویرایش‌شده دریافت نشد.' : 'No edited image returned.');

      setSourceImgUrl(edited);
      setFilters(DEFAULT_FILTERS);
      onRecordUsage({ task: 'edit', model: aiEditModel, credits: 0, tokens: res.tokens || 0, status: 'ok' });
      await robotJob.finish(true);
      playSfx('success', soundPack);
      onNotify(lang === 'fa' ? 'ویرایش هوشمند روی تصویر اعمال شد!' : 'AI edit applied!', 'ok');
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' || signal.aborted) {
        await robotJob.finish(false);
        return;
      }
      await robotJob.finish(false);
      playSfx('error', soundPack);
      onOpenModal({
        mode: 'alert',
        title: lang === 'fa' ? 'خطا در ویرایش هوش مصنوعی' : 'AI Edit Error',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setAiEditBusy(false);
    }
  };

  // --- Media upload for subtitles / transcription ---
  const handleMediaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 18 * 1024 * 1024) {
      onNotify(
        lang === 'fa' ? 'حجم فایل صوتی/ویدیویی نباید بیش از ۱۸ مگابایت باشد.' : 'File size must be under 18MB.',
        'warn'
      );
      return;
    }
    setMediaFileName(file.name);
    setMediaMimeType(file.type || 'audio/mp3');
    const reader = new FileReader();
    reader.onload = () => setMediaFileUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleGenerateSubtitles = async () => {
    if (!mediaFileUrl || mediaBusy) return;
    playSfx('click', soundPack);
    setMediaBusy(true);

    const signal = robotJob.start({
      kind: 'subtitle',
      title: lang === 'fa' ? 'تولید زیرنویس زمان‌بندی‌شده...' : 'Generating Timed Subtitles...',
      subText: mediaFileName,
      phaseText: lang === 'fa' ? 'تحلیل گفتار و همگام‌سازی زمان‌ها...' : 'Analyzing audio & aligning timestamps...',
      estimatedSeconds: 18,
      prompt: `Generate ${subTargetLang} subtitles for ${mediaFileName}`,
    });

    try {
      const res = await generateSubtitlesInteraction({
        dataUrl: mediaFileUrl,
        mimeType: mediaMimeType,
        targetLang: subTargetLang,
        durationSec: mediaDuration || 30,
        signal,
      });
      if (signal.aborted) return;

      onUpdateSubtitles(res.cues);
      onRecordUsage({
        task: 'subtitle',
        model: 'gemini-4-hydrogen',
        credits: 0,
        tokens: res.tokens || 0,
        status: 'ok',
      });
      await robotJob.finish(true);
      playSfx('success', soundPack);
      onNotify(
        lang === 'fa'
          ? `${res.cues.length} خط زیرنویس با موفقیت استخراج شد.`
          : `${res.cues.length} subtitle cues generated.`,
        'ok'
      );
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' || signal.aborted) {
        await robotJob.finish(false);
        return;
      }
      await robotJob.finish(false);
      playSfx('error', soundPack);
      onOpenModal({
        mode: 'alert',
        title: lang === 'fa' ? 'خطا در تولید زیرنویس' : 'Subtitle Error',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setMediaBusy(false);
    }
  };

  const handleTranscribeAudio = async () => {
    if (!mediaFileUrl || mediaBusy) return;
    playSfx('click', soundPack);
    setMediaBusy(true);

    const signal = robotJob.start({
      kind: 'subtitle',
      title: lang === 'fa' ? 'رونویسی دقیق صوت (Gemini 3.5 Transcribe)...' : 'Transcribing Audio...',
      subText: mediaFileName,
      phaseText: lang === 'fa' ? 'استخراج متن دقیق گفتار...' : 'Extracting verbatim transcript...',
      estimatedSeconds: 14,
      prompt: mediaFileName,
    });

    try {
      const res = await transcribeAudioFile({
        dataUrl: mediaFileUrl,
        mimeType: mediaMimeType,
        prompt:
          subTargetLang === 'fa'
            ? 'متن گفتار را با دقت کامل به زبان فارسی رونویسی کن.'
            : 'Transcribe the speech accurately with clean punctuation.',
        signal,
      });
      if (signal.aborted) return;
      setTranscriptText(res.text);
      onRecordUsage({
        task: 'transcribe',
        model: 'gemini-3.5-transcribe',
        credits: 0,
        tokens: res.tokens || 0,
        status: 'ok',
      });
      await robotJob.finish(true);
      playSfx('success', soundPack);
      onNotify(lang === 'fa' ? 'رونویسی صوت کامل شد.' : 'Audio transcription completed.', 'ok');
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' || signal.aborted) {
        await robotJob.finish(false);
        return;
      }
      await robotJob.finish(false);
      playSfx('error', soundPack);
      onOpenModal({
        mode: 'alert',
        title: lang === 'fa' ? 'خطا در رونویسی صوت' : 'Transcription Error',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setMediaBusy(false);
    }
  };

  const handleDownloadSrt = () => {
    if (!subtitles.length) return;
    const content = subtitles
      .map((c, idx) => `${idx + 1}\n${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}\n${c.text}\n`)
      .join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `negar-subtitles-${Date.now()}.srt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const activeCueText = useMemo(() => {
    const found = subtitles.find((c) => currentPlaySec >= c.start && currentPlaySec <= c.end);
    return found?.text || '';
  }, [subtitles, currentPlaySec]);

  // --- TTS Synthesizer ---
  const handleSynthesizeTts = async () => {
    if (ttsBusy) return;
    playSfx('click', soundPack);
    setTtsBusy(true);
    try {
      const res =
        ttsMode === 'single'
          ? await synthesizeTtsAudio({
              mode: 'single',
              text: ttsText,
              voice: ttsVoice,
              language: ttsLang,
              style: ttsStyle,
            })
          : await synthesizeTtsAudio({
              mode: 'dialogue',
              dialogue: dialogueLines.map(({ speaker, voice, style, text }) => ({
                speaker,
                voice,
                style,
                text,
              })),
            });
      setTtsAudioUrl(res.audioUrl);
      onRecordUsage({
        task: 'tts',
        model: res.model,
        credits: 0,
        tokens: 120,
        status: 'ok',
      });
      playSfx('success', soundPack);
      onNotify(lang === 'fa' ? 'فایل صوتی WAV آماده پخش است!' : 'WAV audio synthesized!', 'ok');
    } catch (err) {
      playSfx('error', soundPack);
      onOpenModal({
        mode: 'alert',
        title: lang === 'fa' ? 'خطا در تولید صدا (TTS)' : 'TTS Synthesis Error',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setTtsBusy(false);
    }
  };

  const sliderDefs: Array<{
    key: keyof FilterState;
    labelFa: string;
    labelEn: string;
    min: number;
    max: number;
    unit: string;
  }> = [
    { key: 'brightness', labelFa: 'روشنایی', labelEn: 'Brightness', min: 20, max: 200, unit: '%' },
    { key: 'contrast', labelFa: 'کنتراست', labelEn: 'Contrast', min: 20, max: 200, unit: '%' },
    { key: 'saturate', labelFa: 'اشباع رنگ', labelEn: 'Saturation', min: 0, max: 220, unit: '%' },
    { key: 'blur', labelFa: 'محوشدگی', labelEn: 'Blur', min: 0, max: 12, unit: 'px' },
    { key: 'sepia', labelFa: 'سپیا (گرم)', labelEn: 'Sepia', min: 0, max: 100, unit: '%' },
    { key: 'hue', labelFa: 'چرخش طیف رنگ', labelEn: 'Hue Rotate', min: -180, max: 180, unit: '°' },
    { key: 'grayscale', labelFa: 'سیاه‌وسفید', labelEn: 'Grayscale', min: 0, max: 100, unit: '%' },
    { key: 'invert', labelFa: 'نگاتیو', labelEn: 'Invert', min: 0, max: 100, unit: '%' },
  ];

  return (
    <div className="flex flex-col gap-4">
      <SectionHero
        lang={lang}
        title={lang === 'fa' ? 'ویرایشگر تصویر، زیرنویس خودکار و استودیو گویندگی' : 'Editor, Auto-Subtitles & Expressive TTS'}
        subtitle={
          lang === 'fa'
            ? 'فیلترهای زنده و ویرایش هوش مصنوعی تصویر، استخراج زیرنویس SRT و رونویسی صوت، و تولید پادکست و نریشن با Gemini TTS'
            : 'Unified image filter studio & AI edits, timed SRT subtitles & transcription, plus single/dual-speaker expressive WAV TTS'
        }
        actions={
          <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: 'var(--bg-input)' }}>
            {(
              [
                { id: 'image', fa: 'ویرایش تصویر', en: 'Image Editor', icon: Sliders },
                { id: 'subtitles', fa: 'زیرنویس و صوت', en: 'Subtitles & Audio', icon: Subtitles },
                { id: 'tts', fa: 'گویندگی و پادکست', en: 'TTS & Podcast', icon: Volume2 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playSfx('tab', soundPack);
                    setSubTab(tab.id);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{lang === 'fa' ? tab.fa : tab.en}</span>
                </button>
              );
            })}
          </div>
        }
      />

      {/* TAB 1: IMAGE FILTER STUDIO & AI EDIT */}
      {subTab === 'image' && (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-4 items-start">
          {/* Canvas Preview Box */}
          <div className="studio-card p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <input
                  ref={imgFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => imgFileRef.current?.click()}
                  className="studio-btn-primary text-xs py-2"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {lang === 'fa' ? 'بارگذاری تصویر' : 'Upload Image'}
                </button>
                <button
                  type="button"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                  disabled={!sourceImgUrl}
                  className="studio-btn-secondary text-xs py-2"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {lang === 'fa' ? 'بازنشانی' : 'Reset'}
                </button>
              </div>
              <button
                type="button"
                disabled={!sourceImgUrl}
                onClick={handleExportFilteredPng}
                className="studio-btn-secondary text-xs py-2"
              >
                <Download className="w-3.5 h-3.5" />
                {lang === 'fa' ? 'خروجی PNG' : 'Export PNG'}
              </button>
            </div>

            <div
              className="rounded-2xl border min-h-[340px] flex items-center justify-center p-3 overflow-hidden"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
            >
              {sourceImgUrl ? (
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-[460px] rounded-xl object-contain"
                />
              ) : (
                <div className="text-center py-10 space-y-2">
                  <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {lang === 'fa'
                      ? 'یک تصویر بارگذاری کنید یا از بخش ساخت تصویر گزینه «ویرایشگر» را بزنید.'
                      : 'Upload an image or click "Edit" on any artwork from Image Studio.'}
                  </p>
                </div>
              )}
            </div>

            {/* AI Image Edit Prompt Box */}
            <div
              className="rounded-2xl p-3.5 border space-y-2.5"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-extrabold flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                  <Sparkles className="w-3.5 h-3.5" />
                  {lang === 'fa' ? 'ویرایش هوشمند با هوش مصنوعی (AI Image Edit)' : 'AI Image Edit (Interactions API)'}
                </span>
                <select
                  value={aiEditModel}
                  onChange={(e) => setAiEditModel(e.target.value)}
                  className="studio-select text-[11px] py-1 w-auto font-mono-num"
                >
                  <option value="gemini-nano-banana-2.1">gemini-nano-banana-2.1</option>
                  <option value="gemini-3.1-flash-lite-image">gemini-3.1-flash-lite-image</option>
                  <option value="gemini-3.1-flash-image">gemini-3.1-flash-image</option>
                </select>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={aiEditPrompt}
                  onChange={(e) => setAiEditPrompt(e.target.value)}
                  placeholder={
                    lang === 'fa'
                      ? 'مثلاً: پس‌زمینه را به غروب طلایی کویر تغییر بده و نور گرم اضافه کن...'
                      : 'e.g., Change the background to golden desert dusk with warm rim lighting...'
                  }
                  className="studio-input text-xs flex-1"
                />
                <button
                  type="button"
                  disabled={!sourceImgUrl || !aiEditPrompt.trim() || aiEditBusy}
                  onClick={handleAiImageEdit}
                  className="studio-btn-primary text-xs py-2 px-4 shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {lang === 'fa' ? 'اعمال ویرایش AI' : 'Apply AI Edit'}
                </button>
              </div>
            </div>
          </div>

          {/* Non-overflowing Unified Filter Studio Box */}
          <div className="studio-card p-4 space-y-4 max-w-full overflow-hidden">
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <Sliders className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              {lang === 'fa' ? 'باکس یکپارچه فیلتر استودیو' : 'Unified Filter Studio Box'}
            </h3>

            <div className="grid grid-cols-2 gap-1.5">
              {FILTER_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setFilters({ ...DEFAULT_FILTERS, ...preset.f })}
                  className="px-2.5 py-2 rounded-xl border text-xs font-bold text-center cursor-pointer transition-colors hover:opacity-90 truncate"
                  style={{
                    background: 'var(--bg-elevated)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {lang === 'fa' ? preset.nameFa : preset.nameEn}
                </button>
              ))}
            </div>

            <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              {sliderDefs.map((s) => (
                <div key={s.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      {lang === 'fa' ? s.labelFa : s.labelEn}
                    </span>
                    <span
                      className="text-[11px] font-bold font-mono-num px-1.5 py-0.5 rounded-md"
                      style={{ background: 'var(--bg-input)', color: 'var(--accent)' }}
                    >
                      {filters[s.key]}
                      {s.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    value={filters[s.key]}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, [s.key]: Number(e.target.value) }))
                    }
                    className="w-full accent-[var(--accent)]"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: AUTO-SUBTITLES & AUDIO TRANSCRIPTION */}
      {subTab === 'subtitles' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
          <div className="studio-card p-4 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <input
                ref={mediaInputRef}
                type="file"
                accept="audio/*,video/*"
                onChange={handleMediaUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => mediaInputRef.current?.click()}
                className="studio-btn-primary text-xs py-2"
              >
                <FileAudio className="w-4 h-4" />
                {lang === 'fa' ? 'آپلود فایل ویدیو یا صوت' : 'Upload Audio / Video'}
              </button>

              <select
                value={subTargetLang}
                onChange={(e) => setSubTargetLang(e.target.value as 'fa' | 'en')}
                className="studio-select text-xs w-auto py-1.5"
              >
                <option value="fa">{lang === 'fa' ? 'زبان خروجی: فارسی' : 'Output: Persian'}</option>
                <option value="en">{lang === 'fa' ? 'زبان خروجی: انگلیسی' : 'Output: English'}</option>
              </select>
            </div>

            {mediaFileUrl ? (
              <div className="relative rounded-2xl overflow-hidden border bg-black" style={{ borderColor: 'var(--border)' }}>
                {mediaMimeType.startsWith('video/') ? (
                  <>
                    <video
                      src={mediaFileUrl}
                      controls
                      onLoadedMetadata={(e) =>
                        setMediaDuration(Math.round((e.currentTarget.duration || 30) * 10) / 10)
                      }
                      onTimeUpdate={(e) => setCurrentPlaySec(e.currentTarget.currentTime)}
                      className="w-full max-h-[300px]"
                    />
                    {activeCueText && (
                      <div className="absolute bottom-12 inset-x-4 flex justify-center pointer-events-none">
                        <span
                          className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold text-center shadow-lg"
                          style={{ background: 'rgba(0,0,0,0.78)', color: '#fff' }}
                        >
                          {activeCueText}
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="p-5 flex flex-col gap-2 items-center" style={{ background: 'var(--bg-elevated)' }}>
                    <span className="text-xs font-bold">{mediaFileName}</span>
                    <audio
                      src={mediaFileUrl}
                      controls
                      onLoadedMetadata={(e) =>
                        setMediaDuration(Math.round((e.currentTarget.duration || 30) * 10) / 10)
                      }
                      onTimeUpdate={(e) => setCurrentPlaySec(e.currentTarget.currentTime)}
                      className="w-full"
                    />
                    {activeCueText && (
                      <div
                        className="mt-2 px-3 py-1.5 rounded-lg text-xs font-bold text-center"
                        style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                      >
                        {activeCueText}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div
                className="rounded-2xl border p-10 text-center text-xs"
                style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}
              >
                {lang === 'fa'
                  ? 'یک فایل MP3، WAV، M4A یا MP4 بارگذاری کنید تا زیرنویس زمان‌بندی‌شده یا متن کامل گفتار استخراج شود.'
                  : 'Upload an MP3, WAV, M4A, or MP4 file to generate timed subtitles or verbatim transcription.'}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!mediaFileUrl || mediaBusy}
                onClick={handleGenerateSubtitles}
                className="studio-btn-primary text-xs py-2.5 flex-1"
              >
                <Subtitles className="w-4 h-4" />
                {lang === 'fa' ? 'تولید زیرنویس زمان‌بندی‌شده (SRT)' : 'Generate Timed Subtitles'}
              </button>
              <button
                type="button"
                disabled={!mediaFileUrl || mediaBusy}
                onClick={handleTranscribeAudio}
                className="studio-btn-secondary text-xs py-2.5 flex-1"
              >
                <Sparkles className="w-4 h-4" />
                {lang === 'fa' ? 'رونویسی دقیق (gemini-3.5-transcribe)' : 'Transcribe (gemini-3.5-transcribe)'}
              </button>
            </div>

            {transcriptText && (
              <div
                className="rounded-2xl p-3.5 border space-y-2"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold" style={{ color: 'var(--accent)' }}>
                    {lang === 'fa' ? 'متن رونویسی کامل' : 'Verbatim Transcript'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(transcriptText).catch(() => {});
                      onNotify(lang === 'fa' ? 'متن کپی شد' : 'Transcript copied', 'ok');
                    }}
                    className="studio-btn-secondary py-1 px-2 text-[11px]"
                  >
                    <Copy className="w-3 h-3" />
                    {lang === 'fa' ? 'کپی' : 'Copy'}
                  </button>
                </div>
                <p className="text-xs leading-7 whitespace-pre-wrap" style={{ color: 'var(--text-primary)' }}>
                  {transcriptText}
                </p>
              </div>
            )}
          </div>

          {/* Editable Subtitle Timeline */}
          <div className="studio-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-extrabold">
                {lang === 'fa' ? 'جدول زمان‌بندی زیرنویس‌ها' : 'Editable Subtitle Timeline'} ({subtitles.length})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const lastEnd = subtitles.length ? subtitles[subtitles.length - 1].end : 0;
                    onUpdateSubtitles([
                      ...subtitles,
                      {
                        id: `sub_${Date.now()}`,
                        start: Number((lastEnd + 0.2).toFixed(1)),
                        end: Number((lastEnd + 3.2).toFixed(1)),
                        text: lang === 'fa' ? 'خط زیرنویس جدید...' : 'New subtitle line...',
                      },
                    ]);
                  }}
                  className="studio-btn-secondary text-xs py-1.5 px-2.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {lang === 'fa' ? 'افزودن خط' : 'Add Cue'}
                </button>
                <button
                  type="button"
                  disabled={!subtitles.length}
                  onClick={handleDownloadSrt}
                  className="studio-btn-primary text-xs py-1.5 px-3"
                >
                  <Download className="w-3.5 h-3.5" />
                  {lang === 'fa' ? 'دانلود SRT' : 'Download .SRT'}
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-[460px] overflow-y-auto pe-1">
              {subtitles.map((cue, idx) => (
                <div
                  key={cue.id}
                  className="p-3 rounded-xl border space-y-2"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold font-mono-num" style={{ color: 'var(--accent)' }}>
                      #{idx + 1}
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      value={cue.start}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onUpdateSubtitles(subtitles.map((c) => (c.id === cue.id ? { ...c, start: val } : c)));
                      }}
                      className="studio-input py-1 px-2 text-xs font-mono-num w-20"
                    />
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>→</span>
                    <input
                      type="number"
                      step="0.1"
                      value={cue.end}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onUpdateSubtitles(subtitles.map((c) => (c.id === cue.id ? { ...c, end: val } : c)));
                      }}
                      className="studio-input py-1 px-2 text-xs font-mono-num w-20"
                    />
                    <button
                      type="button"
                      onClick={() => onUpdateSubtitles(subtitles.filter((c) => c.id !== cue.id))}
                      className="ms-auto p-1 rounded cursor-pointer"
                      style={{ color: 'var(--danger)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={cue.text}
                    onChange={(e) =>
                      onUpdateSubtitles(subtitles.map((c) => (c.id === cue.id ? { ...c, text: e.target.value } : c)))
                    }
                    className="studio-input py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: EXPRESSIVE TTS & PODCAST STUDIO */}
      {subTab === 'tts' && (
        <div className="studio-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 p-1 rounded-xl" style={{ background: 'var(--bg-input)' }}>
              <button
                type="button"
                onClick={() => setTtsMode('single')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                style={{
                  background: ttsMode === 'single' ? 'var(--accent-soft)' : 'transparent',
                  color: ttsMode === 'single' ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <User className="w-3.5 h-3.5" />
                {lang === 'fa' ? 'تک‌گوینده (gemini-3.8-flash-lite-tts)' : 'Single Speaker (Flash Lite TTS)'}
              </button>
              <button
                type="button"
                onClick={() => setTtsMode('dialogue')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                style={{
                  background: ttsMode === 'dialogue' ? 'var(--accent-soft)' : 'transparent',
                  color: ttsMode === 'dialogue' ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <Users className="w-3.5 h-3.5" />
                {lang === 'fa' ? 'پادکست دوگوینده (gemini-3.8-flash-tts)' : 'Dual-Speaker Podcast (Flash TTS)'}
              </button>
            </div>
          </div>

          {ttsMode === 'single' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {lang === 'fa' ? 'صدای گوینده' : 'Voice'}
                  </label>
                  <select value={ttsVoice} onChange={(e) => setTtsVoice(e.target.value)} className="studio-select text-xs">
                    {TTS_VOICES.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {lang === 'fa' ? 'زبان گویندگی' : 'Language'}
                  </label>
                  <select value={ttsLang} onChange={(e) => setTtsLang(e.target.value)} className="studio-select text-xs font-mono-num">
                    <option value="fa-IR">fa-IR (فارسی)</option>
                    <option value="en-US">en-US (English)</option>
                    <option value="ar-XA">ar-XA (العربية)</option>
                    <option value="fr-FR">fr-FR (Français)</option>
                    <option value="de-DE">de-DE (Deutsch)</option>
                    <option value="tr-TR">tr-TR (Türkçe)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {lang === 'fa' ? 'لحن و حس اجرا (Style)' : 'Vocal Style'}
                  </label>
                  <input
                    type="text"
                    value={ttsStyle}
                    onChange={(e) => setTtsStyle(e.target.value)}
                    className="studio-input text-xs"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {lang === 'fa' ? 'متن نریشن' : 'Narration Text'}
                  </label>
                  <div className="flex items-center gap-1.5">
                    {['<laugh>', '<sigh>', '<whisper>'].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setTtsText((prev) => `${prev} ${tag} `)}
                        className="px-2 py-0.5 rounded-md border text-[11px] font-mono-num cursor-pointer"
                        style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--accent)' }}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={4}
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value)}
                  className="studio-input text-sm"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {dialogueLines.map((line, idx) => (
                <div
                  key={line.id}
                  className="p-3 rounded-2xl border space-y-2"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-[120px_120px_1fr_auto] gap-2 items-center">
                    <input
                      type="text"
                      value={line.speaker}
                      onChange={(e) =>
                        setDialogueLines((prev) =>
                          prev.map((l) => (l.id === line.id ? { ...l, speaker: e.target.value } : l))
                        )
                      }
                      className="studio-input py-1.5 text-xs font-bold"
                      placeholder="Speaker"
                    />
                    <select
                      value={line.voice}
                      onChange={(e) =>
                        setDialogueLines((prev) =>
                          prev.map((l) => (l.id === line.id ? { ...l, voice: e.target.value } : l))
                        )
                      }
                      className="studio-select py-1.5 text-xs"
                    >
                      {TTS_VOICES.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={line.style}
                      onChange={(e) =>
                        setDialogueLines((prev) =>
                          prev.map((l) => (l.id === line.id ? { ...l, style: e.target.value } : l))
                        )
                      }
                      className="studio-input py-1.5 text-xs"
                      placeholder="Delivery style..."
                    />
                    <button
                      type="button"
                      disabled={dialogueLines.length <= 1}
                      onClick={() => setDialogueLines((prev) => prev.filter((l) => l.id !== line.id))}
                      className="p-1.5 rounded cursor-pointer disabled:opacity-40"
                      style={{ color: 'var(--danger)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={line.text}
                    onChange={(e) =>
                      setDialogueLines((prev) =>
                        prev.map((l) => (l.id === line.id ? { ...l, text: e.target.value } : l))
                      )
                    }
                    className="studio-input py-1.5 text-xs"
                    placeholder={`Line #${idx + 1}...`}
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setDialogueLines((prev) => [
                    ...prev,
                    {
                      id: `dl_${Date.now()}`,
                      speaker: prev.length % 2 === 0 ? 'نگار' : 'آرش',
                      voice: prev.length % 2 === 0 ? 'Kore' : 'Puck',
                      style: 'natural conversational tone',
                      text: '',
                    },
                  ])
                }
                className="studio-btn-secondary text-xs py-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'fa' ? 'افزودن دیالوگ جدید' : 'Add Dialogue Turn'}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              disabled={ttsBusy}
              onClick={handleSynthesizeTts}
              className="studio-btn-primary text-xs py-2.5 px-5"
            >
              <Volume2 className="w-4 h-4" />
              {ttsBusy
                ? lang === 'fa'
                  ? 'در حال تولید فایل صوتی WAV...'
                  : 'Synthesizing WAV audio...'
                : lang === 'fa'
                  ? 'تولید فایل صوتی با کیفیت استودیویی'
                  : 'Synthesize Studio WAV'}
            </button>

            {ttsAudioUrl && (
              <div className="flex items-center gap-2 flex-1 min-w-[260px]">
                <audio controls src={ttsAudioUrl} className="w-full h-10" />
                <a
                  href={ttsAudioUrl}
                  download={`negar-tts-${Date.now()}.wav`}
                  className="studio-btn-secondary py-2 px-3 text-xs shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  WAV
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
