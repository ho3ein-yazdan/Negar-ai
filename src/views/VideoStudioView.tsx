import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Pin,
  Edit3,
  Trash2,
  Film,
  Sparkles,
  Upload,
  X,
  Download,
  ExternalLink,
  Copy,
  RefreshCw,
} from 'lucide-react';
import {
  Lang,
  LedgerEntry,
  ModalConfig,
  ProviderConfig,
  SoundPack,
  ToastItem,
  VideoItem,
  VideoProject,
} from '../types';
import { calcVideoCredits } from '../services/providers';
import {
  pollInteraction,
  polishFlowPrompt,
  startVideoInteraction,
} from '../services/geminiInteractions';
import { playSfx } from '../services/sfx';
import { SectionHero } from '../components/SectionHero';
import { RobotJobController } from './ImageStudioView';

interface VideoStudioViewProps {
  lang: Lang;
  soundPack: SoundPack;
  provider: ProviderConfig;
  projects: VideoProject[];
  activeProjectId: string;
  defaultVideoModel: string;
  onUpdateProjects: (updater: (prev: VideoProject[]) => VideoProject[], nextActiveId?: string) => void;
  onSelectProject: (id: string) => void;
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

const CAMERA_MOVES = [
  { id: '', fa: 'خودکار (بدون محدودیت)', en: 'Auto (Director Default)' },
  { id: 'Slow cinematic dolly-in', fa: 'دالی آهسته به جلو (Dolly-In)', en: 'Slow Dolly-In' },
  { id: 'Smooth 360 orbit shot', fa: 'چرخش نرم ۳۶۰ درجه (Orbit)', en: '360 Orbit Shot' },
  { id: 'High-altitude drone aerial pullback', fa: 'عقب‌گرد هوایی پهپاد (Drone Pullback)', en: 'Drone Aerial Pullback' },
  { id: 'Intimate handheld tracking shot', fa: 'دنبال‌کردن دستی سینمایی (Handheld)', en: 'Handheld Tracking' },
  { id: 'Dramatic crane tilt-up reveal', fa: 'حرکت کرین به بالا (Crane Reveal)', en: 'Crane Tilt-Up Reveal' },
  { id: 'Locked tripod static tableau', fa: 'دوربین ثابت استودیویی (Static)', en: 'Static Tripod Frame' },
];

export const VideoStudioView: React.FC<VideoStudioViewProps> = ({
  lang,
  soundPack,
  provider,
  projects,
  activeProjectId,
  defaultVideoModel,
  onUpdateProjects,
  onSelectProject,
  onRecordUsage,
  robotJob,
  onOpenModal,
  onNotify,
}) => {
  const [prompt, setPrompt] = useState('');
  const [model, setModel] = useState(
    defaultVideoModel || provider.models.video[0] || 'gemini-omni-1.2-flash'
  );
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [resolution, setResolution] = useState<'360p' | '720p' | '1080p' | '4k'>('720p');
  const [durationSec, setDurationSec] = useState(5);
  const [cameraMove, setCameraMove] = useState('');
  const [firstFrameDataUrl, setFirstFrameDataUrl] = useState<string | null>(null);
  const [iterateFromId, setIterateFromId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [flowPolishing, setFlowPolishing] = useState(false);
  const [flowBridgeResult, setFlowBridgeResult] = useState<string | null>(null);

  const frameFileRef = useRef<HTMLInputElement | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0],
    [projects, activeProjectId]
  );

  const modelOptions = useMemo(() => {
    const list = Array.isArray(provider.models.video) ? [...provider.models.video] : [];
    if (model && !list.includes(model)) list.unshift(model);
    if (!list.includes('gemini-omni-1.2-flash')) list.unshift('gemini-omni-1.2-flash');
    return list;
  }, [provider.models.video, model]);

  const costInfo = useMemo(
    () => calcVideoCredits(provider, model, durationSec, resolution, 1),
    [provider, model, durationSec, resolution]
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
    const id = `vp_${Date.now()}`;
    const num = projects.length + 1;
    onUpdateProjects(
      (prev) => [
        {
          id,
          title: lang === 'fa' ? `پروژه ویدیو ${num}` : `Video Project ${num}`,
          pinned: false,
          items: [],
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ],
      id
    );
  };

  const handleRenameProject = (proj: VideoProject) => {
    playSfx('modal', soundPack);
    onOpenModal({
      mode: 'rename',
      title: lang === 'fa' ? 'تغییر نام پروژه ویدیو' : 'Rename Video Project',
      defaultValue: proj.title,
      confirmLabel: lang === 'fa' ? 'ذخیره' : 'Save',
      onConfirm: (val) => {
        if (!val) return;
        onUpdateProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, title: val } : p)));
      },
    });
  };

  const handleDeleteProject = (proj: VideoProject) => {
    playSfx('modal', soundPack);
    onOpenModal({
      mode: 'confirm',
      title: lang === 'fa' ? 'حذف پروژه ویدیو' : 'Delete Video Project',
      message:
        lang === 'fa'
          ? `آیا از حذف پروژه «${proj.title}» مطمئن هستید؟`
          : `Delete "${proj.title}" and all its video clips?`,
      confirmLabel: lang === 'fa' ? 'حذف' : 'Delete',
      onConfirm: () => {
        onUpdateProjects((prev) => {
          const rest = prev.filter((p) => p.id !== proj.id);
          if (rest.length === 0) {
            return [
              {
                id: `vp_${Date.now()}`,
                title: lang === 'fa' ? 'پروژه ویدیو ۱' : 'Video Project 1',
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

  const handleFrameUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setFirstFrameDataUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleGenerateVideo = async () => {
    if (!prompt.trim() || busy || !activeProject) return;
    playSfx('click', soundPack);
    setBusy(true);

    const durationStr = `${durationSec}s`;
    const estSec = Math.max(35, durationSec * 6);
    const signal = robotJob.start({
      kind: 'video',
      title: lang === 'fa' ? 'در حال کارگردانی و رندر ویدیو...' : 'Directing & Rendering Video...',
      subText: `${model} · ${aspectRatio} · ${resolution} · ${durationStr}`,
      phaseText: lang === 'fa' ? 'ایجاد نشست پس‌زمینه Interactions API...' : 'Starting background video interaction...',
      estimatedSeconds: estSec,
      prompt: prompt.trim(),
    });

    try {
      const startRes = await startVideoInteraction({
        provider,
        model,
        prompt: prompt.trim(),
        aspectRatio,
        resolution,
        duration: durationStr,
        cameraMove,
        firstFrameDataUrl,
        previousInteractionId: iterateFromId,
        signal,
      });

      if (signal.aborted) return;

      const interactionId = startRes.interactionId;
      if (interactionId) {
        robotJob.update({
          interactionId,
          progress: 14,
          phaseText: lang === 'fa' ? 'صف رندر ویدیو فعال شد — دریافت فریم‌ها...' : 'Render queued — generating frames...',
        });
      }

      let finalVideo = startRes.video || null;
      let pollCount = 0;

      if (!finalVideo && interactionId) {
        while (!signal.aborted && pollCount < 90) {
          await new Promise((r) => setTimeout(r, 4000));
          if (signal.aborted) break;
          pollCount += 1;
          const polled = await pollInteraction(interactionId, signal);
          if (signal.aborted) break;

          const approxProgress = Math.min(94, 15 + pollCount * 4);
          robotJob.update({
            progress: approxProgress,
            phaseText:
              polled.status === 'in_progress'
                ? lang === 'fa'
                  ? `رندر فریم‌های ویدیو و صدا... (بررسی ${pollCount})`
                  : `Rendering video & audio frames... (poll ${pollCount})`
                : lang === 'fa'
                  ? `وضعیت سرور: ${polled.status}`
                  : `Server status: ${polled.status}`,
          });

          if (polled.status === 'completed') {
            finalVideo = polled.video;
            break;
          }
          if (polled.status === 'failed' || polled.status === 'cancelled') {
            throw new Error(
              lang === 'fa'
                ? `تولید ویدیو با وضعیت ${polled.status} متوقف شد.`
                : `Video generation stopped with status: ${polled.status}`
            );
          }
        }
      }

      if (signal.aborted) return;

      const videoUrl = finalVideo?.dataUrl || finalVideo?.uri;
      if (!videoUrl) {
        throw new Error(
          lang === 'fa'
            ? 'ویدیویی از سرور دریافت نشد. لطفاً وضعیت پلن یا پرامپت را بررسی کنید.'
            : 'No video output was returned by the server.'
        );
      }

      const newClip: VideoItem = {
        id: `vid_${Date.now()}`,
        dataUrl: videoUrl,
        prompt: prompt.trim(),
        model,
        aspectRatio,
        resolution,
        duration: durationStr,
        credits: costInfo.total,
        interactionId: interactionId || null,
        createdAt: new Date().toISOString(),
      };

      onUpdateProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id ? { ...p, items: [newClip, ...p.items] } : p
        )
      );

      onRecordUsage({
        task: 'video',
        model,
        credits: costInfo.total,
        tokens: 0,
        status: 'ok',
      });

      setIterateFromId(null);
      await robotJob.finish(true);
      playSfx('success', soundPack);
      onNotify(lang === 'fa' ? 'ویدیو با موفقیت ساخته و ذخیره شد.' : 'Video generated and saved.', 'ok');
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' || signal.aborted) {
        await robotJob.finish(false);
        return;
      }
      await robotJob.finish(false);
      playSfx('error', soundPack);
      const msg = err instanceof Error ? err.message : String(err);
      onRecordUsage({ task: 'video', model, credits: 0, tokens: 0, status: 'error' });
      onOpenModal({
        mode: 'alert',
        title: lang === 'fa' ? 'خطا در تولید ویدیو' : 'Video Generation Error',
        message: msg,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleFlowBridge = async () => {
    if (!prompt.trim() || flowPolishing) return;
    playSfx('click', soundPack);
    setFlowPolishing(true);
    try {
      const polished = await polishFlowPrompt({
        prompt: prompt.trim(),
        aspectRatio,
        duration: `${durationSec}s`,
        cameraMove,
      });
      await navigator.clipboard.writeText(polished).catch(() => {});
      setFlowBridgeResult(polished);
      playSfx('success', soundPack);
      onNotify(
        lang === 'fa'
          ? 'پرامپت سینمایی Google Flow آماده و کپی شد!'
          : 'Google Flow prompt polished & copied!',
        'ok'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Flow bridge error', 'error');
    } finally {
      setFlowPolishing(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <SectionHero
        lang={lang}
        title={lang === 'fa' ? 'استودیو کارگردانی ویدیو (Omni 1.2 Flash & Flow)' : 'AI Video Director Studio'}
        subtitle={
          lang === 'fa'
            ? 'ساخت ویدیو و صدا تا ۱۵ ثانیه و کیفیت 4K از طریق Interactions API با قابلیت لغو آنی سمت سرور و پل پرامپت Google Flow'
            : 'Generate 3s–15s video with synced audio up to 4K via Interactions API, real server cancellation, and 1-click Google Flow bridge'
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[250px_1fr] gap-4 items-start">
        {/* Video Projects Sidebar */}
        <aside className="studio-card p-3.5 flex flex-col gap-3">
          <button type="button" onClick={handleCreateProject} className="studio-btn-primary text-xs py-2 w-full">
            <Plus className="w-4 h-4" />
            {lang === 'fa' ? 'پروژه ویدیو جدید' : 'New Video Project'}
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
                    {proj.items.length} {lang === 'fa' ? 'کلیپ' : 'clips'}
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

        {/* Clean Director Controls + Clips */}
        <div className="flex flex-col gap-4">
          <div className="studio-card p-4 space-y-4">
            {iterateFromId && (
              <div
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--accent-soft)', borderColor: 'var(--border-strong)' }}
              >
                <span className="font-bold" style={{ color: 'var(--accent)' }}>
                  {lang === 'fa'
                    ? 'حالت ادامه / ویرایش ویدیوی قبلی (Multi-Turn Video Edit) فعال است'
                    : 'Iterative Video Edit / Extend mode active'}
                </span>
                <button
                  type="button"
                  onClick={() => setIterateFromId(null)}
                  className="p-1 rounded cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                {lang === 'fa' ? 'سناریو و کارگردانی صحنه' : 'Director Scene Prompt'}
              </label>
              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  lang === 'fa'
                    ? 'صحنه، نورپردازی، حرکت سوژه و فضای صوتی مورد نظر خود را شرح دهید...'
                    : 'Describe subject motion, lighting, framing, and ambient sound...'
                }
                className="studio-input text-sm resize-y"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11.5px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {lang === 'fa' ? 'موتور ویدیوساز' : 'Video Model'}
                </label>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="studio-select text-xs font-mono-num"
                >
                  {modelOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {lang === 'fa' ? 'کادر ویدیو' : 'Aspect Ratio'}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['16:9', '9:16'] as const).map((ar) => (
                    <button
                      key={ar}
                      type="button"
                      onClick={() => setAspectRatio(ar)}
                      className="py-2 rounded-xl border text-xs font-bold font-mono-num cursor-pointer"
                      style={{
                        background: aspectRatio === ar ? 'var(--accent-soft)' : 'var(--bg-input)',
                        borderColor: aspectRatio === ar ? 'var(--border-strong)' : 'var(--border)',
                        color: aspectRatio === ar ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {ar}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {lang === 'fa' ? 'وضوح تصویر' : 'Resolution'}
                </label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as any)}
                  className="studio-select text-xs font-mono-num"
                >
                  <option value="360p">360p (Draft · Fast)</option>
                  <option value="720p">720p (HD · Recommended)</option>
                  <option value="1080p">1080p (Full HD)</option>
                  <option value="4k">4K (Cinema Ultra)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {lang === 'fa' ? 'حرکت دوربین (اختیاری)' : 'Camera Movement'}
                </label>
                <select
                  value={cameraMove}
                  onChange={(e) => setCameraMove(e.target.value)}
                  className="studio-select text-xs"
                >
                  {CAMERA_MOVES.map((cm) => (
                    <option key={cm.id} value={cm.id}>
                      {lang === 'fa' ? cm.fa : cm.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Duration Slider + First Frame */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center pt-1">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {lang === 'fa' ? 'مدت زمان ویدیو (۳ تا ۱۵ ثانیه)' : 'Duration (3s – 15s)'}
                  </span>
                  <span className="font-extrabold font-mono-num" style={{ color: 'var(--accent)' }}>
                    {durationSec}s
                  </span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={15}
                  step={1}
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value))}
                  className="w-full accent-[var(--accent)]"
                />
                <div className="flex items-center gap-1.5 mt-1.5">
                  {[3, 5, 8, 10, 15].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setDurationSec(sec)}
                      className="px-2 py-0.5 rounded-lg border text-[11px] font-mono-num cursor-pointer"
                      style={{
                        background: durationSec === sec ? 'var(--accent-soft)' : 'var(--bg-input)',
                        borderColor: durationSec === sec ? 'var(--border-strong)' : 'var(--border)',
                        color: durationSec === sec ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-start md:justify-end gap-2.5">
                <input
                  ref={frameFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFrameUpload}
                  className="hidden"
                />
                {firstFrameDataUrl ? (
                  <div
                    className="flex items-center gap-2 p-1.5 rounded-xl border"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
                  >
                    <img src={firstFrameDataUrl} alt="first frame" className="w-12 h-9 rounded-lg object-cover" />
                    <span className="text-xs font-semibold">
                      {lang === 'fa' ? 'فریم اول بارگذاری شد' : 'First frame attached'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFirstFrameDataUrl(null)}
                      className="p-1 rounded cursor-pointer"
                      style={{ color: 'var(--danger)' }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => frameFileRef.current?.click()}
                    className="studio-btn-secondary text-xs py-2"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {lang === 'fa' ? 'آپلود تصویر فریم اول (Img2Vid)' : 'Upload First Frame'}
                  </button>
                )}
              </div>
            </div>

            {/* Credit Cost Calculator & Actions */}
            <div
              className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="text-xs">
                <span style={{ color: 'var(--text-secondary)' }}>
                  {lang === 'fa' ? 'تخمین دقیق کردیت:' : 'Estimated Cost:'}{' '}
                </span>
                <span className="font-extrabold font-mono-num text-sm" style={{ color: 'var(--accent)' }}>
                  {costInfo.total.toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-US')}{' '}
                  {lang === 'fa' ? 'کردیت' : 'credits'}
                </span>
                <span className="mx-1.5" style={{ color: 'var(--text-muted)' }}>·</span>
                <span className="font-mono-num text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
                  {costInfo.formulaNote}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={!prompt.trim() || flowPolishing}
                  onClick={handleFlowBridge}
                  className="studio-btn-secondary text-xs py-2.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {flowPolishing
                    ? lang === 'fa'
                      ? 'در حال بهینه‌سازی...'
                      : 'Polishing...'
                    : lang === 'fa'
                      ? 'پل پرامپت Google Flow'
                      : 'Google Flow Prompt Bridge'}
                </button>

                <button
                  type="button"
                  disabled={!prompt.trim() || busy}
                  onClick={handleGenerateVideo}
                  className="studio-btn-primary text-xs py-2.5 px-5"
                >
                  <Sparkles className="w-4 h-4" />
                  {lang === 'fa' ? 'تولید ویدیو' : 'Generate Video'}
                </button>
              </div>
            </div>
          </div>

          {/* Clips Gallery */}
          <div className="studio-card p-4">
            <h3 className="text-sm font-extrabold flex items-center gap-2 mb-3">
              <Film className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>{activeProject?.title}</span>
              <span className="text-xs font-mono-num font-normal" style={{ color: 'var(--text-muted)' }}>
                ({activeProject?.items.length || 0})
              </span>
            </h3>

            {!activeProject || activeProject.items.length === 0 ? (
              <div className="text-center py-12 text-xs" style={{ color: 'var(--text-muted)' }}>
                {lang === 'fa'
                  ? 'هنوز ویدیویی در این پروژه ساخته نشده است.'
                  : 'No generated clips in this project yet.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeProject.items.map((clip) => (
                  <div
                    key={clip.id}
                    className="rounded-2xl overflow-hidden border flex flex-col"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
                  >
                    <video
                      src={clip.dataUrl}
                      controls
                      playsInline
                      className="w-full max-h-[280px] bg-black"
                    />
                    <div className="p-3 space-y-2">
                      <div className="text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                        {clip.model} · {clip.aspectRatio} · {clip.resolution} · {clip.duration}
                      </div>
                      <p className="text-xs line-clamp-2 leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                        {clip.prompt}
                      </p>
                      <div className="flex items-center gap-1.5 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                        <a
                          href={clip.dataUrl}
                          download={`negar-video-${clip.id}.mp4`}
                          className="studio-btn-secondary py-1.5 px-2.5 text-[11px] flex-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {lang === 'fa' ? 'دانلود MP4' : 'Download'}
                        </a>
                        {clip.interactionId && (
                          <button
                            type="button"
                            onClick={() => {
                              setIterateFromId(clip.interactionId);
                              onNotify(
                                lang === 'fa'
                                  ? 'آماده ویرایش یا ادامه روی این ویدیو'
                                  : 'Ready to iterate on this clip',
                                'info'
                              );
                            }}
                            className="studio-btn-secondary py-1.5 px-2.5 text-[11px] flex-1"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            {lang === 'fa' ? 'ادامه / ویرایش' : 'Iterate'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateProjects((prev) =>
                              prev.map((p) =>
                                p.id === activeProject.id
                                  ? { ...p, items: p.items.filter((x) => x.id !== clip.id) }
                                  : p
                              )
                            );
                          }}
                          className="p-1.5 rounded-lg cursor-pointer"
                          style={{ color: 'var(--danger)' }}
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

      {/* Google Flow Prompt Bridge Modal (iframe-safe link instead of window.open) */}
      {flowBridgeResult && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(5, 4, 12, 0.78)', backdropFilter: 'blur(8px)' }}
          onClick={() => setFlowBridgeResult(null)}
        >
          <div
            className="w-full max-w-xl rounded-3xl p-5 border space-y-4"
            style={{ background: 'var(--bg-surface-solid)', borderColor: 'var(--border-strong)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">
                {lang === 'fa' ? 'پرامپت آماده برای Google Flow' : 'Polished Google Flow Prompt'}
              </h3>
              <button
                type="button"
                onClick={() => setFlowBridgeResult(null)}
                className="studio-btn-secondary p-1.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {lang === 'fa'
                ? 'پرامپت سینمایی زیر در کلیپ‌بورد کپی شد. روی دکمه زیر بزنید تا Google Flow در تب جدید باز شود و آن را Paste کنید:'
                : 'Your polished cinema prompt has been copied. Open Google Flow below and paste it directly:'}
            </p>
            <div
              dir="ltr"
              className="p-3.5 rounded-2xl border text-xs leading-relaxed font-mono-num whitespace-pre-wrap"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            >
              {flowBridgeResult}
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(flowBridgeResult).catch(() => {});
                  onNotify(lang === 'fa' ? 'دوباره کپی شد' : 'Copied again', 'ok');
                }}
                className="studio-btn-secondary text-xs"
              >
                <Copy className="w-3.5 h-3.5" />
                {lang === 'fa' ? 'کپی مجدد' : 'Copy Again'}
              </button>
              <a
                href="https://labs.google/fx/tools/flow"
                target="_blank"
                rel="noopener noreferrer"
                className="studio-btn-primary text-xs"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {lang === 'fa' ? 'ورود به Google Flow' : 'Open Google Flow'}
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
