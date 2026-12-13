import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare,
  Image as ImageIcon,
  Film,
  Sliders,
  Brain,
  Coins,
  Settings,
  Palette,
  Type as TypeIcon,
  Menu,
  X,
  Radio,
  Languages,
  Globe,
} from 'lucide-react';
import {
  FontId,
  Lang,
  LedgerEntry,
  ModalConfig,
  ProviderConfig,
  RobotJobState,
  SoundPack,
  StudioState,
  ThemeId,
  ToastItem,
  ViewId,
} from './types';
import { createDefaultState, loadStudioState, saveStudioState, todayKey } from './services/storage';
import { cancelServerInteraction, syncProviderModels } from './services/geminiInteractions';
import { playSfx } from './services/sfx';
import { TopbarCreditsPill } from './components/TopbarCreditsPill';
import { RobotWorkshopOverlay } from './components/RobotWorkshopOverlay';
import { LiveMode, LiveVoiceDrawer } from './components/LiveVoiceDrawer';
import {
  FontPickerModal,
  StudioModal,
  ThemePickerModal,
  ToastStack,
} from './components/StudioModals';
import { ChatView } from './views/ChatView';
import { ImageStudioView, RobotJobController } from './views/ImageStudioView';
import { VideoStudioView } from './views/VideoStudioView';
import { EditSubtitleView } from './views/EditSubtitleView';
import { MemoryView } from './views/MemoryView';
import { CreditsView } from './views/CreditsView';
import { SettingsView } from './views/SettingsView';

const NAV_ITEMS: Array<{
  id: ViewId;
  labelFa: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'chat', labelFa: 'گفت‌وگوی هوشمند', labelEn: 'AI Chat', icon: MessageSquare },
  { id: 'image', labelFa: 'ساخت تصویر', labelEn: 'Image Studio', icon: ImageIcon },
  { id: 'video', labelFa: 'کارگردانی ویدیو', labelEn: 'Video Studio', icon: Film },
  { id: 'edit', labelFa: 'ویرایش، زیرنویس و صدا', labelEn: 'Edit, Subtitles & TTS', icon: Sliders },
  { id: 'memory', labelFa: 'حافظه نگار', labelEn: 'AI Memory', icon: Brain },
  { id: 'credits', labelFa: 'اعتبار و استعلام قیمت', labelEn: 'Credits & Pricing', icon: Coins },
  { id: 'settings', labelFa: 'تنظیمات و نت ملی', labelEn: 'Settings & Iran Net', icon: Settings },
];

const INITIAL_ROBOT_STATE: RobotJobState = {
  open: false,
  kind: 'image',
  title: '',
  subText: '',
  phaseText: '',
  progress: 0,
  estimatedSeconds: 12,
  prompt: '',
  happy: false,
  interactionId: null,
};

export default function App() {
  const [state, setState] = useState<StudioState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [fontModalOpen, setFontModalOpen] = useState(false);
  const [modalConfig, setModalConfig] = useState<ModalConfig | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [incomingEditImage, setIncomingEditImage] = useState<string | null>(null);

  // Live Voice / Translate / Transcribe drawer
  const [liveOpen, setLiveOpen] = useState(false);
  const [liveMode, setLiveMode] = useState<LiveMode>('voice');
  const liveInsertCbRef = useRef<((text: string) => void) | undefined>(undefined);

  // Robot Workshop Overlay & real server-side cancel controller
  const [robotJob, setRobotJob] = useState<RobotJobState>(INITIAL_ROBOT_STATE);
  const robotAbortRef = useRef<AbortController | null>(null);
  const robotInteractionIdRef = useRef<string | null>(null);

  // Hydrate offline IndexedDB + localStorage state on mount
  useEffect(() => {
    let active = true;
    loadStudioState()
      .then((loaded) => {
        if (!active) return;
        setState(loaded);
        setHydrated(true);
      })
      .catch(() => {
        if (active) setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Apply theme, font, lang & RTL/LTR to <html>
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute('data-theme', state.theme);
    html.setAttribute('data-font', state.font);
    html.setAttribute('lang', state.lang);
    html.setAttribute('dir', state.lang === 'fa' ? 'rtl' : 'ltr');
  }, [state.theme, state.font, state.lang]);

  // Persist to IndexedDB + localStorage whenever state updates after hydration
  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      saveStudioState(state);
    }, 280);
    return () => window.clearTimeout(t);
  }, [state, hydrated]);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const activeProvider: ProviderConfig = useMemo(() => {
    return state.providers[state.activeProviderId] || state.providers.google;
  }, [state.providers, state.activeProviderId]);

  const handleSyncProvider = useCallback(async () => {
    const current = state.providers[state.activeProviderId] || state.providers.google;
    if (current.protocol !== 'gemini' && !current.providerApiKey?.trim()) {
      setState((prev) => {
        const prov = prev.providers[current.id];
        if (!prov) return prev;
        return {
          ...prev,
          providers: {
            ...prev.providers,
            [current.id]: {
              ...prov,
              livePricing: [],
              balance: {
                ...prov.balance,
                live: false,
                verified: false,
                remaining: null,
                total: null,
                updatedAt: null,
                note: '',
              },
            },
          },
        };
      });
      return;
    }

    try {
      const res = await syncProviderModels(current);
      setState((prev) => {
        const prov = prev.providers[current.id];
        if (!prov) return prev;
        // Never reset user-selected models when syncing models!
        const syncedChat = res.pricing
          .filter((r) => r.category === 'chat')
          .map((r) => r.id);
        const syncedImg = res.pricing
          .filter((r) => r.category === 'image')
          .map((r) => r.id);
        const syncedVid = res.pricing
          .filter((r) => r.category === 'video')
          .map((r) => r.id);

        const mergeUnique = (existing: string[], incoming: string[]) =>
          Array.from(new Set([...existing, ...incoming]));

        const verified = Boolean(res.liveApiVerified || (res.balance as any)?.verified);

        return {
          ...prev,
          providers: {
            ...prev.providers,
            [current.id]: {
              ...prov,
              livePricing: res.pricing.length ? res.pricing : prov.livePricing,
              balance: {
                ...prov.balance,
                ...(res.balance || {}),
                verified,
                updatedAt: verified ? new Date().toISOString() : null,
              },
              models: {
                chat: mergeUnique(prov.models.chat, syncedChat),
                live: prov.models.live,
                image: mergeUnique(prov.models.image, syncedImg),
                video: mergeUnique(prov.models.video, syncedVid),
              },
            },
          },
        };
      });
    } catch {
      // Quietly ignore background refresh failures
    }
  }, [state.providers, state.activeProviderId]);

  // Verify & query provider credits automatically on startup, provider switch, or when API key changes
  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      handleSyncProvider().catch(() => {});
    }, activeProvider.protocol === 'gemini' ? 50 : 650);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, state.activeProviderId, activeProvider.providerApiKey]);

  const handleRecordUsage = useCallback(
    (entry: {
      task: LedgerEntry['task'];
      model: string;
      credits: number;
      tokens: number;
      status: LedgerEntry['status'];
    }) => {
      setState((prev) => {
        const pid = prev.activeProviderId;
        const prov = prev.providers[pid];
        if (!prov) return prev;

        const addCredits = entry.status === 'ok' ? entry.credits : 0;
        const addTokens = entry.status === 'ok' ? entry.tokens : 0;

        const newLedgerEntry: LedgerEntry = {
          id: `led_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          providerId: pid,
          task: entry.task,
          model: entry.model,
          credits: addCredits,
          tokens: addTokens,
          status: entry.status,
        };

        return {
          ...prev,
          providers: {
            ...prev.providers,
            [pid]: {
              ...prov,
              dailyUsed: (prov.dailyUsed || 0) + addCredits,
              monthlyUsed: (prov.monthlyUsed || 0) + addCredits,
              totalTokens: (prov.totalTokens || 0) + addTokens,
            },
          },
          ledger: [...prev.ledger.slice(-240), newLedgerEntry],
        };
      });
    },
    []
  );

  // Robot Workshop Controller with real server-side cancellation
  const robotJobController: RobotJobController = useMemo(
    () => ({
      start: (cfg) => {
        robotAbortRef.current?.abort();
        const ctrl = new AbortController();
        robotAbortRef.current = ctrl;
        robotInteractionIdRef.current = null;
        setRobotJob({
          open: true,
          kind: cfg.kind,
          title: cfg.title,
          subText: cfg.subText,
          phaseText: cfg.phaseText,
          progress: 12,
          estimatedSeconds: cfg.estimatedSeconds,
          prompt: cfg.prompt,
          happy: false,
          interactionId: null,
        });
        return ctrl.signal;
      },
      update: (patch) => {
        if (patch.interactionId !== undefined) {
          robotInteractionIdRef.current = patch.interactionId;
        }
        setRobotJob((prev) => (prev.open ? { ...prev, ...patch } : prev));
      },
      finish: async (success = false) => {
        if (success) {
          setRobotJob((prev) => ({ ...prev, progress: 100, happy: true }));
          await new Promise((r) => setTimeout(r, 950));
        }
        robotAbortRef.current = null;
        robotInteractionIdRef.current = null;
        setRobotJob(INITIAL_ROBOT_STATE);
      },
    }),
    []
  );

  const handleCancelRobotJob = useCallback(() => {
    playSfx('click', state.soundPack);
    robotAbortRef.current?.abort();
    robotAbortRef.current = null;
    const activeInteractionId = robotInteractionIdRef.current;
    robotInteractionIdRef.current = null;
    setRobotJob(INITIAL_ROBOT_STATE);

    if (activeInteractionId) {
      cancelServerInteraction(activeInteractionId).catch(() => {});
    }

    handleRecordUsage({
      task: robotJob.kind === 'subtitle' ? 'subtitle' : robotJob.kind,
      model: activeProvider.id,
      credits: 0,
      tokens: 0,
      status: 'cancelled',
    });

    notify(
      state.lang === 'fa'
        ? 'عملیات در سرور لغو شد — هیچ کردیتی کسر نشد.'
        : 'Operation cancelled server-side — no credit deducted.',
      'warn'
    );
  }, [state.soundPack, state.lang, robotJob.kind, activeProvider.id, handleRecordUsage, notify]);

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === state.activeView) || NAV_ITEMS[0];

  const handleSelectNav = (view: ViewId) => {
    playSfx('tab', state.soundPack);
    setState((prev) => ({ ...prev, activeView: view }));
    setMobileNavOpen(false);
  };

  const handleOpenLive = (mode: LiveMode, onInsert?: (text: string) => void) => {
    playSfx('modal', state.soundPack);
    liveInsertCbRef.current = onInsert;
    setLiveMode(mode);
    setLiveOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Achaemenid Persepolis Top Frieze (visible on achaemenid-cyrus theme) */}
      <div className="achaemenid-top-frieze" aria-hidden="true" />

      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <aside
          className="hidden lg:flex flex-col w-[256px] shrink-0 border-e sticky top-0 h-screen"
          style={{
            background: 'var(--bg-sidebar)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="p-4 border-b flex items-center gap-3" style={{ borderColor: 'var(--border)' }}>
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center font-extrabold text-base shrink-0 shadow-md"
              style={{ background: 'var(--btn-grad)', color: 'var(--btn-text)' }}
            >
              ن
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold truncate" style={{ color: 'var(--text-primary)' }}>
                {state.lang === 'fa' ? 'استودیو نگار' : 'Negar Studio'}
              </div>
              <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                {state.lang === 'fa' ? 'آتلیه هوشمند ایرانی' : 'Persian AI Studio'}
              </div>
            </div>
          </div>

          <nav className="p-3 flex-1 overflow-y-auto space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = state.activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer border"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'transparent',
                    borderColor: active ? 'var(--border-strong)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{state.lang === 'fa' ? item.labelFa : item.labelEn}</span>
                </button>
              );
            })}

            <div className="pt-3 mt-3 border-t space-y-1.5" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={() => handleOpenLive('voice')}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
              >
                <Radio className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <span className="truncate">{state.lang === 'fa' ? 'مکالمه صوتی زنده' : 'Live Voice Room'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenLive('translate')}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
              >
                <Languages className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-2)' }} />
                <span className="truncate">{state.lang === 'fa' ? 'مترجم هم‌زمان صوتی' : 'Live Speech Translate'}</span>
              </button>
            </div>
          </nav>

          <div className="p-3 border-t text-[11px] space-y-1" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
            <div className="font-bold truncate" style={{ color: 'var(--text-secondary)' }}>
              {state.lang === 'fa' ? activeProvider.nameFa : activeProvider.nameEn}
            </div>
            <div className="truncate font-mono-num">{state.defaults.chat}</div>
          </div>
        </aside>

        {/* Mobile Drawer Overlay */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-40 lg:hidden flex"
            style={{ background: 'rgba(5, 4, 12, 0.72)', backdropFilter: 'blur(6px)' }}
            onClick={() => setMobileNavOpen(false)}
          >
            <aside
              className="w-[270px] max-w-[82vw] h-full p-4 flex flex-col gap-3 border-e overflow-y-auto"
              style={{ background: 'var(--bg-surface-solid)', borderColor: 'var(--border-strong)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
                <span className="text-sm font-extrabold">
                  {state.lang === 'fa' ? 'استودیو نگار' : 'Negar Studio'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="studio-btn-secondary p-1.5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = state.activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectNav(item.id)}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold border cursor-pointer"
                      style={{
                        background: active ? 'var(--accent-soft)' : 'transparent',
                        borderColor: active ? 'var(--border-strong)' : 'transparent',
                        color: active ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{state.lang === 'fa' ? item.labelFa : item.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </aside>
          </div>
        )}

        {/* Main Content Shell */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Topbar */}
          <header
            className="sticky top-0 z-30 px-4 py-2.5 border-b flex items-center justify-between gap-2.5 backdrop-blur-md"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden studio-btn-secondary p-2"
                aria-label="Menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <h1 className="text-sm sm:text-base font-extrabold truncate" style={{ color: 'var(--text-primary)' }}>
                {state.lang === 'fa' ? activeNavMeta.labelFa : activeNavMeta.labelEn}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playSfx('click', state.soundPack);
                  setState((prev) => ({ ...prev, lang: prev.lang === 'fa' ? 'en' : 'fa' }));
                }}
                className="studio-btn-secondary py-1.5 px-2.5 text-xs"
                title={state.lang === 'fa' ? 'تغییر زبان به انگلیسی' : 'Switch to Persian (RTL)'}
              >
                <Globe className="w-3.5 h-3.5" />
                <span className="font-mono-num">{state.lang === 'fa' ? 'EN' : 'فا'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playSfx('modal', state.soundPack);
                  setThemeModalOpen(true);
                }}
                className="studio-btn-secondary py-1.5 px-2.5 text-xs"
                title={state.lang === 'fa' ? 'انتخاب تم (۱۱ تم ایرانی)' : 'Choose Theme'}
              >
                <Palette className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{state.lang === 'fa' ? 'تم' : 'Theme'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playSfx('modal', state.soundPack);
                  setFontModalOpen(true);
                }}
                className="studio-btn-secondary py-1.5 px-2.5 text-xs"
                title={state.lang === 'fa' ? 'انتخاب فونت (۱۲ فونت فارسی)' : 'Choose Font'}
              >
                <TypeIcon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{state.lang === 'fa' ? 'فونت' : 'Font'}</span>
              </button>

              <TopbarCreditsPill
                provider={activeProvider}
                lang={state.lang}
                onRefresh={handleSyncProvider}
                onOpenCredits={() => handleSelectNav('credits')}
              />
            </div>
          </header>

          {/* Active View Canvas */}
          <main className="flex-1 p-4 sm:p-5 max-w-[1440px] w-full mx-auto">
            {state.activeView === 'chat' && (
              <ChatView
                lang={state.lang}
                soundPack={state.soundPack}
                provider={activeProvider}
                chats={state.chats}
                activeChatId={state.activeChatId}
                defaultChatModel={state.defaults.chat}
                memoryEnabled={state.memoryEnabled}
                memoryItems={state.memoryItems}
                onUpdateChats={(updater, nextActiveId) =>
                  setState((prev) => {
                    const nextChats = updater(prev.chats);
                    const resolvedActive =
                      nextActiveId ||
                      (nextChats.some((c) => c.id === prev.activeChatId)
                        ? prev.activeChatId
                        : nextChats[0]?.id || '');
                    return { ...prev, chats: nextChats, activeChatId: resolvedActive };
                  })
                }
                onSelectChat={(id) => setState((prev) => ({ ...prev, activeChatId: id }))}
                onAddMemoryItems={(newItems) =>
                  setState((prev) => {
                    const existingTexts = new Set(prev.memoryItems.map((m) => m.text));
                    const additions = newItems
                      .filter((i) => !existingTexts.has(i.text))
                      .map((i) => ({
                        id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                        category: i.category,
                        text: i.text,
                        active: true,
                        source: i.source,
                        createdAt: todayKey(),
                      }));
                    if (!additions.length) return prev;
                    return { ...prev, memoryItems: [...additions, ...prev.memoryItems] };
                  })
                }
                onRecordUsage={handleRecordUsage}
                onOpenLive={handleOpenLive}
                onOpenModal={setModalConfig}
                onNotify={notify}
              />
            )}

            {state.activeView === 'image' && (
              <ImageStudioView
                lang={state.lang}
                soundPack={state.soundPack}
                provider={activeProvider}
                projects={state.imageProjects}
                activeProjectId={state.activeImgProjectId}
                defaultImageModel={state.defaults.image}
                onUpdateProjects={(updater, nextActiveId) =>
                  setState((prev) => {
                    const nextProjs = updater(prev.imageProjects);
                    const resolvedActive =
                      nextActiveId ||
                      (nextProjs.some((p) => p.id === prev.activeImgProjectId)
                        ? prev.activeImgProjectId
                        : nextProjs[0]?.id || '');
                    return { ...prev, imageProjects: nextProjs, activeImgProjectId: resolvedActive };
                  })
                }
                onSelectProject={(id) => setState((prev) => ({ ...prev, activeImgProjectId: id }))}
                onSendToEditor={(dataUrl) => {
                  setIncomingEditImage(dataUrl);
                  handleSelectNav('edit');
                  notify(
                    state.lang === 'fa' ? 'تصویر به استودیو ویرایش ارسال شد' : 'Image sent to Editor',
                    'ok'
                  );
                }}
                onRecordUsage={handleRecordUsage}
                robotJob={robotJobController}
                onOpenModal={setModalConfig}
                onNotify={notify}
              />
            )}

            {state.activeView === 'video' && (
              <VideoStudioView
                lang={state.lang}
                soundPack={state.soundPack}
                provider={activeProvider}
                projects={state.videoProjects}
                activeProjectId={state.activeVidProjectId}
                defaultVideoModel={state.defaults.video}
                onUpdateProjects={(updater, nextActiveId) =>
                  setState((prev) => {
                    const nextProjs = updater(prev.videoProjects);
                    const resolvedActive =
                      nextActiveId ||
                      (nextProjs.some((p) => p.id === prev.activeVidProjectId)
                        ? prev.activeVidProjectId
                        : nextProjs[0]?.id || '');
                    return { ...prev, videoProjects: nextProjs, activeVidProjectId: resolvedActive };
                  })
                }
                onSelectProject={(id) => setState((prev) => ({ ...prev, activeVidProjectId: id }))}
                onRecordUsage={handleRecordUsage}
                robotJob={robotJobController}
                onOpenModal={setModalConfig}
                onNotify={notify}
              />
            )}

            {state.activeView === 'edit' && (
              <EditSubtitleView
                lang={state.lang}
                soundPack={state.soundPack}
                provider={activeProvider}
                subtitles={state.subtitles}
                incomingImage={incomingEditImage}
                onClearIncomingImage={() => setIncomingEditImage(null)}
                onUpdateSubtitles={(cues) => setState((prev) => ({ ...prev, subtitles: cues }))}
                onRecordUsage={handleRecordUsage}
                robotJob={robotJobController}
                onOpenModal={setModalConfig}
                onNotify={notify}
              />
            )}

            {state.activeView === 'memory' && (
              <MemoryView
                lang={state.lang}
                soundPack={state.soundPack}
                memoryEnabled={state.memoryEnabled}
                items={state.memoryItems}
                onToggleMemoryEnabled={(enabled) =>
                  setState((prev) => ({ ...prev, memoryEnabled: enabled }))
                }
                onUpdateItems={(updater) =>
                  setState((prev) => ({ ...prev, memoryItems: updater(prev.memoryItems) }))
                }
                onOpenModal={setModalConfig}
                onNotify={notify}
              />
            )}

            {state.activeView === 'credits' && (
              <CreditsView
                lang={state.lang}
                soundPack={state.soundPack}
                provider={activeProvider}
                ledger={state.ledger}
                onRefreshProvider={handleSyncProvider}
                onChangeTier={(tierId, monthly, daily) =>
                  setState((prev) => {
                    const pid = prev.activeProviderId;
                    const p = prev.providers[pid];
                    if (!p) return prev;
                    return {
                      ...prev,
                      providers: {
                        ...prev.providers,
                        [pid]: { ...p, tierId, monthlyQuota: monthly, dailyQuota: daily },
                      },
                    };
                  })
                }
                onClearLedger={() => setState((prev) => ({ ...prev, ledger: [] }))}
                onOpenSettings={() => handleSelectNav('settings')}
                onOpenModal={setModalConfig}
              />
            )}

            {state.activeView === 'settings' && (
              <SettingsView
                state={state}
                activeProvider={activeProvider}
                onSelectProvider={(id) =>
                  setState((prev) => ({
                    ...prev,
                    activeProviderId: id,
                  }))
                }
                onUpdateProvider={(id, patch) =>
                  setState((prev) => {
                    const p = prev.providers[id];
                    if (!p) return prev;
                    const keyCleared =
                      patch.providerApiKey !== undefined && !String(patch.providerApiKey).trim();
                    return {
                      ...prev,
                      providers: {
                        ...prev.providers,
                        [id]: {
                          ...p,
                          ...patch,
                          balance: keyCleared
                            ? { ...p.balance, live: false, verified: false, remaining: null, total: null, note: '' }
                            : p.balance,
                        },
                      },
                    };
                  })
                }
                onUpdateDefaults={(patch) =>
                  setState((prev) => ({
                    ...prev,
                    defaults: { ...prev.defaults, ...patch },
                  }))
                }
                onSyncProvider={async () => {
                  await handleSyncProvider();
                  notify(
                    state.lang === 'fa'
                      ? 'لیست مدل‌ها و تعرفه زنده همگام‌سازی شد'
                      : 'Models & live pricing synced',
                    'ok'
                  );
                }}
                onSelectTheme={(theme: ThemeId) => setState((prev) => ({ ...prev, theme }))}
                onSelectFont={(font: FontId) => setState((prev) => ({ ...prev, font }))}
                onSelectSoundPack={(soundPack: SoundPack) => setState((prev) => ({ ...prev, soundPack }))}
                onToggleLang={(lang: Lang) => setState((prev) => ({ ...prev, lang }))}
                onImportBackup={(imported) => {
                  const def = createDefaultState();
                  setState((prev) => ({
                    ...def,
                    ...prev,
                    ...imported,
                    providers: { ...def.providers, ...(imported.providers || {}) },
                  }));
                  notify(
                    state.lang === 'fa' ? 'پشتیبان با موفقیت بازیابی شد' : 'Backup restored successfully',
                    'ok'
                  );
                }}
                onOpenModal={setModalConfig}
                onNotify={notify}
              />
            )}
          </main>
        </div>
      </div>

      {/* Playful Humanoid Robot Workshop Overlay */}
      <RobotWorkshopOverlay job={robotJob} lang={state.lang} onCancel={handleCancelRobotJob} />

      {/* Live Voice / Simultaneous Translation / Live Transcription Drawer */}
      <LiveVoiceDrawer
        open={liveOpen}
        initialMode={liveMode}
        lang={state.lang}
        onClose={() => setLiveOpen(false)}
        onInsertTranscript={(text) => liveInsertCbRef.current?.(text)}
        onNotify={notify}
      />

      {/* Modals & Toasts */}
      <ThemePickerModal
        open={themeModalOpen}
        currentTheme={state.theme}
        lang={state.lang}
        onSelect={(theme) => {
          playSfx('click', state.soundPack);
          setState((prev) => ({ ...prev, theme }));
        }}
        onClose={() => setThemeModalOpen(false)}
      />

      <FontPickerModal
        open={fontModalOpen}
        currentFont={state.font}
        lang={state.lang}
        onSelect={(font) => {
          playSfx('click', state.soundPack);
          setState((prev) => ({ ...prev, font }));
        }}
        onClose={() => setFontModalOpen(false)}
      />

      <StudioModal modal={modalConfig} lang={state.lang} onClose={() => setModalConfig(null)} />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
