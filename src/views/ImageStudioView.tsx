import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Pin,
  Edit3,
  Trash2,
  Sparkles,
  Upload,
  X,
  Download,
  Copy,
  Sliders,
  Image as ImageIcon,
  Maximize2,
  Wand2,
} from 'lucide-react';
import {
  ImageItem,
  ImageProject,
  Lang,
  LedgerEntry,
  ModalConfig,
  ProviderConfig,
  RobotJobKind,
  RobotJobState,
  SoundPack,
  ToastItem,
} from '../types';
import { calcImageCredits, IMAGE_STARTER_PROMPTS } from '../services/providers';
import { generateImagesInteraction } from '../services/geminiInteractions';
import { playSfx } from '../services/sfx';
import { SectionHero } from '../components/SectionHero';

export interface RobotJobController {
  start: (cfg: {
    kind: RobotJobKind;
    title: string;
    subText: string;
    phaseText: string;
    estimatedSeconds: number;
    prompt: string;
  }) => AbortSignal;
  update: (patch: Partial<RobotJobState>) => void;
  finish: (success?: boolean) => Promise<void>;
}

interface ImageStudioViewProps {
  lang: Lang;
  soundPack: SoundPack;
  provider: ProviderConfig;
  projects: ImageProject[];
  activeProjectId: string;
  defaultImageModel: string;
  onUpdateProjects: (updater: (prev: ImageProject[]) => ImageProject[], nextActiveId?: string) => void;
  onSelectProject: (id: string) => void;
  onSendToEditor: (dataUrl: string) => void;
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

const ASPECT_RATIOS = ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9'];
const QUALITIES = ['1K', '2K', '4K'];

export const ImageStudioView: React.FC<ImageStudioViewProps> = ({
  lang,
  soundPack,
  provider,
  projects,
  activeProjectId,
  defaultImageModel,
  onUpdateProjects,
  onSelectProject,
  onSendToEditor,
  onRecordUsage,
  robotJob,
  onOpenModal,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'studio' | 'starters'>('studio');
  const [prompt, setPrompt] = useState('');
  const [model, setModel] = useState(defaultImageModel || provider.models.image[0] || 'flux-free');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [imageSize, setImageSize] = useState('1K');
  const [count, setCount] = useState(1);
  const [thinkingLevel, setThinkingLevel] = useState<'minimal' | 'medium' | 'high'>('minimal');
  const [referenceDataUrl, setReferenceDataUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<ImageItem | null>(null);

  const refFileInput = useRef<HTMLInputElement | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0],
    [projects, activeProjectId]
  );

  const modelOptions = useMemo(() => {
    const list = Array.isArray(provider.models.image) ? [...provider.models.image] : [];
    if (model && !list.includes(model)) list.unshift(model);
    if (!list.includes('flux-free')) list.push('flux-free');
    return list;
  }, [provider.models.image, model]);

  const costInfo = useMemo(
    () => calcImageCredits(provider, model, imageSize, count),
    [provider, model, imageSize, count]
  );

  const sortedProjects = useMemo(
    () =>
      [...projects].sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      }),
    [projects]
  );

  const handleCreateProject = () => {
    playSfx('click', soundPack);
    const id = `ip_${Date.now()}`;
    const num = projects.length + 1;
    onUpdateProjects(
      (prev) => [
        {
          id,
          title: lang === 'fa' ? `پروژه تصویر ${num}` : `Image Project ${num}`,
          pinned: false,
          items: [],
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ],
      id
    );
  };

  const handleRenameProject = (proj: ImageProject) => {
    playSfx('modal', soundPack);
    onOpenModal({
      mode: 'rename',
      title: lang === 'fa' ? 'تغییر نام پروژه تصویر' : 'Rename Image Project',
      defaultValue: proj.title,
      confirmLabel: lang === 'fa' ? 'ذخیره' : 'Save',
      onConfirm: (val) => {
        if (!val) return;
        onUpdateProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, title: val } : p)));
      },
    });
  };

  const handleDeleteProject = (proj: ImageProject) => {
    playSfx('modal', soundPack);
    onOpenModal({
      mode: 'confirm',
      title: lang === 'fa' ? 'حذف پروژه تصویر' : 'Delete Image Project',
      message:
        lang === 'fa'
          ? `آیا از حذف پروژه «${proj.title}» و تمام تصاویر داخل آن مطمئن هستید؟`
          : `Delete "${proj.title}" and all images inside it?`,
      confirmLabel: lang === 'fa' ? 'حذف' : 'Delete',
      onConfirm: () => {
        onUpdateProjects((prev) => {
          const rest = prev.filter((p) => p.id !== proj.id);
          if (rest.length === 0) {
            return [
              {
                id: `ip_${Date.now()}`,
                title: lang === 'fa' ? 'پروژه تصویر ۱' : 'Image Project 1',
                pinned: false,
                items: [],
                createdAt: new Date().toISOString(),
              },
            ];
          }
          return rest;
        });
      },
    });
  };

  const handleRefUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setReferenceDataUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || busy || !activeProject) return;
    playSfx('click', soundPack);
    setBusy(true);

    const estSec = model === 'flux-free' ? 8 * count : (imageSize === '4K' ? 18 : 12) * count;
    const signal = robotJob.start({
      kind: 'image',
      title: lang === 'fa' ? 'در حال خلق تصویر هنری شما...' : 'Crafting Your Artwork...',
      subText: `${model} · ${aspectRatio} · ${imageSize}`,
      phaseText: lang === 'fa' ? 'ارسال به موتور تصویرساز...' : 'Dispatching to image engine...',
      estimatedSeconds: estSec,
      prompt: prompt.trim(),
    });

    const progTimer = window.setInterval(() => {
      robotJob.update({
        progress: Math.min(88, Math.round(18 + Math.random() * 68)),
        phaseText: lang === 'fa' ? 'نورپردازی و پردازش پیکسل‌ها...' : 'Rendering lighting & pixels...',
      });
    }, 2200);

    try {
      const result = await generateImagesInteraction({
        provider,
        model,
        prompt: prompt.trim(),
        aspectRatio,
        imageSize,
        count,
        thinkingLevel,
        referenceDataUrl,
        signal,
      });

      if (signal.aborted) return;

      if (result.interactionId) {
        robotJob.update({ interactionId: result.interactionId });
      }

      const createdAt = new Date().toISOString();
      const newItems: ImageItem[] = result.images.map((img, i) => ({
        id: `img_${Date.now()}_${i}`,
        dataUrl: img.dataUrl,
        prompt: prompt.trim(),
        model,
        aspectRatio,
        imageSize,
        credits: costInfo.perImg,
        createdAt,
        caption: result.caption || undefined,
      }));

      onUpdateProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id ? { ...p, items: [...newItems, ...p.items] } : p
        )
      );

      onRecordUsage({
        task: 'image',
        model,
        credits: costInfo.total,
        tokens: result.tokens || 0,
        status: 'ok',
      });

      await robotJob.finish(true);
      playSfx('success', soundPack);
      onNotify(
        lang === 'fa'
          ? `${newItems.length} تصویر با موفقیت ساخته و ذخیره شد.`
          : `${newItems.length} image(s) generated and saved.`,
        'ok'
      );
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' || signal.aborted) {
        await robotJob.finish(false);
        return;
      }
      await robotJob.finish(false);
      playSfx('error', soundPack);
      const msg = err instanceof Error ? err.message : String(err);
      onRecordUsage({ task: 'image', model, credits: 0, tokens: 0, status: 'error' });
      onOpenModal({
        mode: 'alert',
        title: lang === 'fa' ? 'خطا در تولید تصویر' : 'Image Generation Error',
        message: msg,
      });
    } finally {
      window.clearInterval(progTimer);
      setBusy(false);
    }
  };

  const downloadImage = (item: ImageItem) => {
    const a = document.createElement('a');
    a.href = item.dataUrl;
    a.download = `negar-studio-${item.id}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="flex flex-col gap-4">
      <SectionHero
        lang={lang}
        title={lang === 'fa' ? 'استودیو خلق تصویر و نگارگری هوشمند' : 'AI Image Studio & Starter Prompts'}
        subtitle={
          lang === 'fa'
            ? 'ساخت تصویر با Nano Banana 2.1، Gemini Image و موتور رایگان Flux Free با پشتیبانی از تصویر مرجع و کیفیت تا 4K'
            : 'Create art with Nano Banana 2.1, Gemini Image, or Flux Free — supporting reference images and up to 4K resolution'
        }
        actions={
          <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: 'var(--bg-input)' }}>
            <button
              type="button"
              onClick={() => setSubTab('studio')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
              style={{
                background: subTab === 'studio' ? 'var(--accent-soft)' : 'transparent',
                color: subTab === 'studio' ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {lang === 'fa' ? 'کارگاه ساخت تصویر' : 'Create Studio'}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('starters')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
              style={{
                background: subTab === 'starters' ? 'var(--accent-soft)' : 'transparent',
                color: subTab === 'starters' ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {lang === 'fa' ? '۱۰ پرامپت الهام‌بخش' : '10 Starter Prompts'}
            </button>
          </div>
        }
      />

      {subTab === 'starters' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {IMAGE_STARTER_PROMPTS.map((sp) => (
            <div key={sp.id} className="studio-card p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-bold" style={{ color: sp.accent }}>
                    {lang === 'fa' ? sp.categoryFa : sp.categoryEn}
                  </span>
                  <span className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                    {sp.aspectRatio}
                  </span>
                </div>
                <h3 className="text-sm font-extrabold mb-2" style={{ color: 'var(--text-primary)' }}>
                  {lang === 'fa' ? sp.titleFa : sp.titleEn}
                </h3>
                <p
                  className="text-xs leading-relaxed line-clamp-4"
                  dir="ltr"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {sp.prompt}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('click', soundPack);
                    setPrompt(sp.prompt);
                    setAspectRatio(sp.aspectRatio);
                    setSubTab('studio');
                    onNotify(lang === 'fa' ? 'پرامپت در استودیو بارگذاری شد' : 'Prompt loaded into studio', 'ok');
                  }}
                  className="studio-btn-primary flex-1 text-xs py-2"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  {lang === 'fa' ? 'استفاده در استودیو' : 'Use in Studio'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(sp.prompt).catch(() => {});
                    onNotify(lang === 'fa' ? 'پرامپت کپی شد' : 'Prompt copied', 'ok');
                  }}
                  className="studio-btn-secondary p-2"
                  title={lang === 'fa' ? 'کپی' : 'Copy'}
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[250px_1fr] gap-4 items-start">
          {/* Image Projects Sidebar */}
          <aside className="studio-card p-3.5 flex flex-col gap-3">
            <button type="button" onClick={handleCreateProject} className="studio-btn-primary text-xs py-2 w-full">
              <Plus className="w-4 h-4" />
              {lang === 'fa' ? 'پروژه تصویر جدید' : 'New Image Project'}
            </button>

            <div className="flex flex-col gap-1.5 max-h-[460px] overflow-y-auto">
              {sortedProjects.map((proj) => {
                const isActive = proj.id === activeProject?.id;
                return (
                  <div
                    key={proj.id}
                    onClick={() => {
                      playSfx('click', soundPack);
                      onSelectProject(proj.id);
                    }}
                    className="p-2.5 rounded-xl border cursor-pointer transition-all"
                    style={{
                      background: isActive ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: isActive ? 'var(--border-strong)' : 'var(--border)',
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      {proj.pinned && <Pin className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />}
                      <span className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {proj.title}
                      </span>
                    </div>
                    <div className="text-[11px] mt-1 font-mono-num" style={{ color: 'var(--text-muted)' }}>
                      {proj.items.length} {lang === 'fa' ? 'تصویر' : 'images'}
                    </div>
                    <div className="flex items-center gap-1 mt-2 pt-1.5 border-t" style={{ borderColor: 'var(--border)' }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRenameProject(proj);
                        }}
                        className="p-1 rounded hover:opacity-80 cursor-pointer"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateProjects((prev) =>
                            prev.map((p) => (p.id === proj.id ? { ...p, pinned: !p.pinned } : p))
                          );
                        }}
                        className="p-1 rounded hover:opacity-80 cursor-pointer"
                        style={{ color: proj.pinned ? 'var(--accent)' : 'var(--text-secondary)' }}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteProject(proj);
                        }}
                        className="p-1 rounded hover:opacity-80 ms-auto cursor-pointer"
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Controls + Gallery */}
          <div className="flex flex-col gap-4">
            <div className="studio-card p-4 space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {lang === 'fa' ? 'توصیف صحنه (پرامپت فارسی یا انگلیسی)' : 'Scene Description (Prompt)'}
                </label>
                <textarea
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={
                    lang === 'fa'
                      ? 'مثلاً: عکس سینمایی از ستون‌های تخت‌جمشید در نور طلایی غروب با آسمان لاجوردی و جزئیات 8K...'
                      : 'e.g., Architectural golden-hour shot of Persepolis sandstone columns under royal lapis sky...'
                  }
                  className="studio-input text-sm resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11.5px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {lang === 'fa' ? 'موتور تصویرساز' : 'Image Model'}
                  </label>
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="studio-select text-xs font-mono-num"
                  >
                    {modelOptions.map((m) => (
                      <option key={m} value={m}>
                        {m === 'flux-free'
                          ? lang === 'fa'
                            ? 'flux-free (رایگان و بدون Billing)'
                            : 'flux-free (Free Engine)'
                          : m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11.5px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {lang === 'fa' ? 'نسبت تصویر' : 'Aspect Ratio'}
                  </label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value)}
                    className="studio-select text-xs font-mono-num"
                  >
                    {ASPECT_RATIOS.map((ar) => (
                      <option key={ar} value={ar}>
                        {ar}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11.5px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {lang === 'fa' ? 'کیفیت خروجی' : 'Resolution'}
                  </label>
                  <select
                    value={imageSize}
                    onChange={(e) => setImageSize(e.target.value)}
                    className="studio-select text-xs font-mono-num"
                  >
                    {QUALITIES.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                      {lang === 'fa' ? 'تعداد' : 'Count'}
                    </label>
                    <select
                      value={count}
                      onChange={(e) => setCount(Number(e.target.value))}
                      className="studio-select text-xs font-mono-num"
                    >
                      {[1, 2, 3, 4].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                      {lang === 'fa' ? 'سطح تفکر' : 'Thinking'}
                    </label>
                    <select
                      value={thinkingLevel}
                      onChange={(e) => setThinkingLevel(e.target.value as any)}
                      className="studio-select text-xs"
                    >
                      <option value="minimal">{lang === 'fa' ? 'سریع' : 'Minimal'}</option>
                      <option value="medium">{lang === 'fa' ? 'متوسط' : 'Medium'}</option>
                      <option value="high">{lang === 'fa' ? 'عمیق' : 'High'}</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Reference image + Credit preview + Generate */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center gap-3 flex-wrap">
                  <input
                    ref={refFileInput}
                    type="file"
                    accept="image/*"
                    onChange={handleRefUpload}
                    className="hidden"
                  />
                  {referenceDataUrl ? (
                    <div className="flex items-center gap-2 p-1.5 rounded-xl border" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}>
                      <img src={referenceDataUrl} alt="ref" className="w-10 h-10 rounded-lg object-cover" />
                      <span className="text-xs font-semibold">{lang === 'fa' ? 'تصویر مرجع فعال' : 'Reference active'}</span>
                      <button
                        type="button"
                        onClick={() => setReferenceDataUrl(null)}
                        className="p-1 rounded hover:opacity-80 cursor-pointer"
                        style={{ color: 'var(--danger)' }}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => refFileInput.current?.click()}
                      className="studio-btn-secondary text-xs py-2"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {lang === 'fa' ? 'آپلود تصویر مرجع (Img2Img)' : 'Upload Reference Image'}
                    </button>
                  )}

                  <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <span className="font-bold font-mono-num" style={{ color: 'var(--accent)' }}>
                      {costInfo.total.toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-US')}{' '}
                      {lang === 'fa' ? 'کردیت' : 'cr'}
                    </span>
                    <span className="mx-1.5" style={{ color: 'var(--text-muted)' }}>·</span>
                    <span>{lang === 'fa' ? costInfo.noteFa : costInfo.noteEn}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!prompt.trim() || busy}
                  onClick={handleGenerate}
                  className="studio-btn-primary text-xs py-2.5 px-5 shrink-0"
                >
                  <Sparkles className="w-4 h-4" />
                  {lang === 'fa' ? 'تولید تصویر' : 'Generate Image'}
                </button>
              </div>
            </div>

            {/* Active Project Gallery */}
            <div className="studio-card p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <ImageIcon className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  <span>{activeProject?.title}</span>
                  <span className="text-xs font-mono-num font-normal" style={{ color: 'var(--text-muted)' }}>
                    ({activeProject?.items.length || 0})
                  </span>
                </h3>
              </div>

              {!activeProject || activeProject.items.length === 0 ? (
                <div className="text-center py-12 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {lang === 'fa'
                    ? 'هنوز تصویری در این پروژه ساخته نشده است. پرامپت خود را بنویسید یا یکی از ۱۰ پرامپت الهام‌بخش را انتخاب کنید.'
                    : 'No images in this project yet. Enter a prompt above or pick one of the 10 Starter Prompts.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {activeProject.items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl overflow-hidden border flex flex-col"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
                    >
                      <div
                        className="relative aspect-[4/3] overflow-hidden cursor-pointer group"
                        style={{ background: 'var(--bg-input)' }}
                        onClick={() => setLightboxItem(item)}
                      >
                        <img
                          src={item.dataUrl}
                          alt={item.prompt}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <button
                          type="button"
                          className="absolute top-2 end-2 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                          style={{ background: 'rgba(0,0,0,0.6)', color: '#fff' }}
                          aria-label="Zoom"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-3 flex flex-col gap-2 flex-1 justify-between">
                        <div>
                          <div className="text-[11px] font-mono-num mb-1" style={{ color: 'var(--text-muted)' }}>
                            {item.model} · {item.aspectRatio} · {item.imageSize}
                          </div>
                          <p className="text-xs line-clamp-2 leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                            {item.prompt}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                          <button
                            type="button"
                            onClick={() => downloadImage(item)}
                            className="studio-btn-secondary py-1.5 px-2.5 text-[11px] flex-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {lang === 'fa' ? 'دانلود' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onSendToEditor(item.dataUrl)}
                            className="studio-btn-secondary py-1.5 px-2.5 text-[11px] flex-1"
                          >
                            <Sliders className="w-3.5 h-3.5" />
                            {lang === 'fa' ? 'ویرایشگر' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateProjects((prev) =>
                                prev.map((p) =>
                                  p.id === activeProject.id
                                    ? { ...p, items: p.items.filter((x) => x.id !== item.id) }
                                    : p
                                )
                              );
                            }}
                            className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                            style={{ color: 'var(--danger)' }}
                            title={lang === 'fa' ? 'حذف تصویر' : 'Delete image'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(5, 4, 12, 0.85)', backdropFilter: 'blur(8px)' }}
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="max-w-4xl w-full rounded-3xl overflow-hidden border"
            style={{ background: 'var(--bg-surface-solid)', borderColor: 'var(--border-strong)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
              <span className="text-xs font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                {lightboxItem.model} · {lightboxItem.aspectRatio} · {lightboxItem.imageSize}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadImage(lightboxItem)}
                  className="studio-btn-primary py-1.5 px-3 text-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  {lang === 'fa' ? 'دانلود PNG' : 'Download PNG'}
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  className="studio-btn-secondary p-1.5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 flex justify-center max-h-[72vh] overflow-auto">
              <img
                src={lightboxItem.dataUrl}
                alt={lightboxItem.prompt}
                className="max-h-[66vh] rounded-xl object-contain"
              />
            </div>
            <div className="px-4 py-3 border-t text-xs" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
              {lightboxItem.prompt}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
