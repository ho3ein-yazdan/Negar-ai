import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Pin,
  Archive,
  Trash2,
  Edit3,
  Send,
  Paperclip,
  Mic,
  Languages,
  Radio,
  Globe,
  Volume2,
  Copy,
  Square,
  X,
  FileText,
  Sparkles,
  Brain,
  ExternalLink,
} from 'lucide-react';
import { sanitizeHref } from '../services/urlSafety';
import {
  ChatAttachment,
  ChatMessage,
  ChatThread,
  Lang,
  LedgerEntry,
  MemoryItem,
  ModalConfig,
  ProviderConfig,
  SoundPack,
  ToastItem,
} from '../types';
import {
  extractMemoryCandidates,
  streamChatInteraction,
  synthesizeTtsAudio,
} from '../services/geminiInteractions';
import { playSfx } from '../services/sfx';
import { LiveMode } from '../components/LiveVoiceDrawer';
import { SectionHero } from '../components/SectionHero';

interface ChatViewProps {
  lang: Lang;
  soundPack: SoundPack;
  provider: ProviderConfig;
  chats: ChatThread[];
  activeChatId: string;
  defaultChatModel: string;
  memoryEnabled: boolean;
  memoryItems: MemoryItem[];
  onUpdateChats: (updater: (prev: ChatThread[]) => ChatThread[], nextActiveId?: string) => void;
  onSelectChat: (id: string) => void;
  onAddMemoryItems: (items: Array<{ category: string; text: string; source: string }>) => void;
  onRecordUsage: (entry: {
    task: LedgerEntry['task'];
    model: string;
    credits: number;
    tokens: number;
    status: LedgerEntry['status'];
  }) => void;
  onOpenLive: (mode: LiveMode, onInsert?: (text: string) => void) => void;
  onOpenModal: (cfg: ModalConfig) => void;
  onNotify: (msg: string, tone?: ToastItem['tone']) => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  lang,
  soundPack,
  provider,
  chats,
  activeChatId,
  defaultChatModel,
  memoryEnabled,
  memoryItems,
  onUpdateChats,
  onSelectChat,
  onAddMemoryItems,
  onRecordUsage,
  onOpenLive,
  onOpenModal,
  onNotify,
}) => {
  const [sidebarFilter, setSidebarFilter] = useState<'active' | 'pinned' | 'archived'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [streamDraftText, setStreamDraftText] = useState('');
  const [streamDraftThought, setStreamDraftThought] = useState('');
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);
  const [ttsAudioMap, setTtsAudioMap] = useState<Record<string, string>>({});

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) || chats[0],
    [chats, activeChatId]
  );

  const modelOptions = useMemo(() => {
    const base = Array.isArray(provider.models.chat) ? [...provider.models.chat] : [];
    if (activeChat?.modelId && !base.includes(activeChat.modelId)) {
      base.unshift(activeChat.modelId);
    }
    if (defaultChatModel && !base.includes(defaultChatModel)) {
      base.push(defaultChatModel);
    }
    return base;
  }, [provider.models.chat, activeChat?.modelId, defaultChatModel]);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chats
      .filter((c) => {
        if (sidebarFilter === 'archived') return c.archived;
        if (sidebarFilter === 'pinned') return !c.archived && c.pinned;
        return !c.archived;
      })
      .filter((c) => (!q ? true : c.title.toLowerCase().includes(q)))
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [chats, sidebarFilter, searchQuery]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeChat?.messages.length, streamDraftText]);

  const handleCreateChat = () => {
    playSfx('click', soundPack);
    const id = `chat_${Date.now()}`;
    const newThread: ChatThread = {
      id,
      title: lang === 'fa' ? 'گفت‌وگوی جدید' : 'New Chat',
      pinned: false,
      archived: false,
      modelId: activeChat?.modelId || defaultChatModel || provider.models.chat[0] || 'gemini-4-hydrogen',
      previousInteractionId: null,
      useSearch: false,
      thinkingLevel: 'auto',
      messages: [],
      updatedAt: new Date().toISOString(),
    };
    onUpdateChats((prev) => [newThread, ...prev], id);
    setSidebarFilter('active');
  };

  const handleRenameChat = (chat: ChatThread) => {
    playSfx('modal', soundPack);
    onOpenModal({
      mode: 'rename',
      title: lang === 'fa' ? 'تغییر نام گفت‌وگو' : 'Rename Chat',
      defaultValue: chat.title,
      confirmLabel: lang === 'fa' ? 'ذخیره نام' : 'Save Name',
      onConfirm: (val) => {
        if (!val) return;
        onUpdateChats((prev) => prev.map((c) => (c.id === chat.id ? { ...c, title: val } : c)));
      },
    });
  };

  const handleTogglePin = (chat: ChatThread) => {
    playSfx('click', soundPack);
    onUpdateChats((prev) =>
      prev.map((c) => (c.id === chat.id ? { ...c, pinned: !c.pinned } : c))
    );
  };

  const handleToggleArchive = (chat: ChatThread) => {
    playSfx('click', soundPack);
    onUpdateChats((prev) =>
      prev.map((c) => (c.id === chat.id ? { ...c, archived: !c.archived } : c))
    );
  };

  const handleDeleteChat = (chat: ChatThread) => {
    playSfx('modal', soundPack);
    onOpenModal({
      mode: 'confirm',
      title: lang === 'fa' ? 'حذف گفت‌وگو' : 'Delete Chat',
      message:
        lang === 'fa'
          ? `آیا از حذف «${chat.title}» مطمئن هستید؟ این عمل قابل بازگشت نیست.`
          : `Are you sure you want to permanently delete "${chat.title}"?`,
      confirmLabel: lang === 'fa' ? 'حذف' : 'Delete',
      onConfirm: () => {
        onUpdateChats((prev) => {
          const remaining = prev.filter((c) => c.id !== chat.id);
          if (remaining.length === 0) {
            const freshId = `chat_${Date.now()}`;
            return [
              {
                id: freshId,
                title: lang === 'fa' ? 'گفت‌وگوی جدید' : 'New Chat',
                pinned: false,
                archived: false,
                modelId: defaultChatModel || 'gemini-4-hydrogen',
                previousInteractionId: null,
                useSearch: false,
                thinkingLevel: 'auto',
                messages: [],
                updatedAt: new Date().toISOString(),
              },
            ];
          }
          return remaining;
        });
      },
    });
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    e.target.value = '';
    if (!files.length) return;

    const readPromises = files.map(
      (file) =>
        new Promise<ChatAttachment | null>((resolve) => {
          if (file.size > 14 * 1024 * 1024) {
            onNotify(
              lang === 'fa'
                ? `حجم فایل ${file.name} بیش از ۱۴ مگابایت است.`
                : `${file.name} exceeds the 14MB limit.`,
              'warn'
            );
            resolve(null);
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            resolve({
              id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              name: file.name,
              mimeType: file.type || 'application/octet-stream',
              dataUrl: String(reader.result || ''),
              size: file.size,
            });
          };
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(file);
        })
    );

    const results = (await Promise.all(readPromises)).filter(Boolean) as ChatAttachment[];
    if (results.length) {
      setAttachments((prev) => [...prev, ...results].slice(0, 4));
      playSfx('click', soundPack);
    }
  };

  const handleStopStream = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const handleSend = async () => {
    if (!activeChat || streaming) return;
    const text = inputText.trim();
    if (!text && attachments.length === 0) return;

    playSfx('click', soundPack);
    const sentAttachments = [...attachments];
    setInputText('');
    setAttachments([]);

    const userMsg: ChatMessage = {
      id: `m_${Date.now()}`,
      role: 'user',
      text: text || (lang === 'fa' ? 'این فایل پیوست را تحلیل کن.' : 'Analyze the attached file.'),
      timestamp: new Date().toISOString(),
      attachments: sentAttachments.length ? sentAttachments : undefined,
    };

    const autoTitle =
      activeChat.messages.length === 0 && (activeChat.title === 'گفت‌وگوی جدید' || activeChat.title === 'New Chat')
        ? (text || sentAttachments[0]?.name || 'گفت‌وگو').slice(0, 34)
        : activeChat.title;

    const historyForRequest = activeChat.messages.slice(-16).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    onUpdateChats((prev) =>
      prev.map((c) =>
        c.id === activeChat.id
          ? {
              ...c,
              title: autoTitle,
              messages: [...c.messages, userMsg],
              updatedAt: new Date().toISOString(),
            }
          : c
      )
    );

    // Extract memory candidates passively
    if (memoryEnabled && text) {
      const candidates = extractMemoryCandidates(text);
      if (candidates.length) {
        onAddMemoryItems(
          candidates.map((c) => ({
            ...c,
            source: lang === 'fa' ? `استخراج خودکار از «${autoTitle}»` : `Auto-captured from "${autoTitle}"`,
          }))
        );
      }
    }

    const activeMemText = memoryEnabled
      ? memoryItems
          .filter((m) => m.active)
          .map((m) => `- [${m.category}] ${m.text}`)
          .join('\n')
      : '';

    const systemInstruction = activeMemText
      ? `${
          lang === 'fa'
            ? 'تو دستیار هوشمند استودیو نگار هستی. حافظه و ترجیحات کاربر:'
            : 'You are Negar Studio assistant. Persistent user memory & preferences:'
        }\n${activeMemText}`
      : lang === 'fa'
        ? 'تو دستیار هوشمند و خلاق استودیو نگار هستی. پاسخ‌ها را دقیق، منظم و روان ارائه بده.'
        : 'You are the intelligent assistant of Negar Studio. Respond clearly, accurately, and concisely.';

    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);
    setStreamDraftText('');
    setStreamDraftThought('');

    let liveText = '';
    let liveThought = '';

    try {
      const result = await streamChatInteraction({
        provider,
        model: activeChat.modelId || defaultChatModel || 'gemini-4-hydrogen',
        text: userMsg.text,
        attachments: sentAttachments,
        history: historyForRequest,
        previousInteractionId:
          provider.protocol === 'gemini' ? activeChat.previousInteractionId : null,
        systemInstruction,
        useSearch: provider.protocol === 'gemini' && activeChat.useSearch,
        thinkingLevel: activeChat.thinkingLevel || 'auto',
        signal: controller.signal,
        onDelta: (chunk) => {
          liveText += chunk;
          setStreamDraftText(liveText);
        },
        onThought: (chunk) => {
          liveThought += chunk;
          setStreamDraftThought(liveThought);
        },
      });

      const assistantMsg: ChatMessage = {
        id: `m_${Date.now()}_ai`,
        role: 'assistant',
        text: result.text || liveText || (lang === 'fa' ? 'پاسخی دریافت نشد.' : 'No response received.'),
        thought: liveThought || undefined,
        model: result.model,
        timestamp: new Date().toISOString(),
        citations: result.citations.length ? result.citations : undefined,
      };

      onUpdateChats((prev) =>
        prev.map((c) =>
          c.id === activeChat.id
            ? {
                ...c,
                previousInteractionId: result.interactionId || c.previousInteractionId,
                messages: [...c.messages, assistantMsg],
                updatedAt: new Date().toISOString(),
              }
            : c
        )
      );

      onRecordUsage({
        task: 'chat',
        model: result.model || activeChat.modelId,
        credits: 0,
        tokens: result.tokens || Math.max(40, Math.round((userMsg.text.length + assistantMsg.text.length) / 3)),
        status: 'ok',
      });
      playSfx('success', soundPack);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        if (liveText.trim()) {
          const partialMsg: ChatMessage = {
            id: `m_${Date.now()}_partial`,
            role: 'assistant',
            text: liveText,
            thought: liveThought || undefined,
            model: activeChat.modelId,
            timestamp: new Date().toISOString(),
          };
          onUpdateChats((prev) =>
            prev.map((c) =>
              c.id === activeChat.id ? { ...c, messages: [...c.messages, partialMsg] } : c
            )
          );
        }
        onNotify(lang === 'fa' ? 'پاسخ‌دهی متوقف شد' : 'Response stopped', 'info');
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        onNotify(msg, 'error');
        playSfx('error', soundPack);
        const errAssistant: ChatMessage = {
          id: `m_${Date.now()}_err`,
          role: 'assistant',
          text:
            lang === 'fa'
              ? `⚠️ خطا در دریافت پاسخ:\n${msg}`
              : `⚠️ Error receiving response:\n${msg}`,
          model: activeChat.modelId,
          timestamp: new Date().toISOString(),
        };
        onUpdateChats((prev) =>
          prev.map((c) =>
            c.id === activeChat.id ? { ...c, messages: [...c.messages, errAssistant] } : c
          )
        );
        onRecordUsage({
          task: 'chat',
          model: activeChat.modelId,
          credits: 0,
          tokens: 0,
          status: 'error',
        });
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
      setStreamDraftText('');
      setStreamDraftThought('');
    }
  };

  const handleReadAloud = async (msg: ChatMessage) => {
    if (ttsLoadingId) return;
    if (ttsAudioMap[msg.id]) return;
    setTtsLoadingId(msg.id);
    try {
      const res = await synthesizeTtsAudio({
        mode: 'single',
        text: msg.text.slice(0, 1200),
        voice: 'Zephyr',
        language: lang === 'fa' ? 'fa-IR' : 'en-US',
        style: lang === 'fa' ? 'natural warm Persian studio narrator' : 'clear warm narrator',
      });
      setTtsAudioMap((prev) => ({ ...prev, [msg.id]: res.audioUrl }));
      onRecordUsage({
        task: 'tts',
        model: res.model,
        credits: 0,
        tokens: Math.round(msg.text.length / 4),
        status: 'ok',
      });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'TTS error', 'error');
    } finally {
      setTtsLoadingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      <SectionHero
        lang={lang}
        title={lang === 'fa' ? 'گفت‌وگوی هوشمند و چندرسانه‌ای نگار' : 'Negar Multimodal Chat & Live Voice'}
        subtitle={
          lang === 'fa'
            ? 'قدرت‌گرفته از Gemini Interactions API با حافظه دائمی، تحلیل فایل/تصویر/PDF، جستجوی وب و اتاق صوتی زنده'
            : 'Powered by Gemini Interactions API with persistent memory, multimodal files, web search, and live audio'
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => onOpenLive('voice')}
              className="studio-btn-primary text-xs py-2 px-3"
            >
              <Radio className="w-3.5 h-3.5" />
              {lang === 'fa' ? 'مکالمه زنده' : 'Live Voice'}
            </button>
            <button
              type="button"
              onClick={() => onOpenLive('translate')}
              className="studio-btn-secondary text-xs py-2 px-3"
            >
              <Languages className="w-3.5 h-3.5" />
              {lang === 'fa' ? 'ترجمه هم‌زمان' : 'Live Translate'}
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-4 items-start">
        {/* Multi-Chat Sidebar */}
        <aside className="studio-card p-3.5 flex flex-col gap-3 lg:sticky lg:top-20">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCreateChat}
              className="studio-btn-primary flex-1 text-xs py-2"
            >
              <Plus className="w-4 h-4" />
              {lang === 'fa' ? 'گفت‌وگوی جدید' : 'New Chat'}
            </button>
          </div>

          <div className="relative">
            <Search
              className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'fa' ? 'جستجو در چت‌ها...' : 'Search chats...'}
              className="studio-input ps-8 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl" style={{ background: 'var(--bg-input)' }}>
            {(
              [
                { id: 'active', fa: 'فعال', en: 'Active' },
                { id: 'pinned', fa: 'سنجاق', en: 'Pinned' },
                { id: 'archived', fa: 'بایگانی', en: 'Archived' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSidebarFilter(tab.id)}
                className="py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                style={{
                  background: sidebarFilter === tab.id ? 'var(--accent-soft)' : 'transparent',
                  color: sidebarFilter === tab.id ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {lang === 'fa' ? tab.fa : tab.en}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1.5 max-h-[430px] overflow-y-auto pe-0.5">
            {filteredChats.length === 0 ? (
              <p className="text-xs text-center py-6" style={{ color: 'var(--text-muted)' }}>
                {lang === 'fa' ? 'گفت‌وگویی در این بخش نیست' : 'No chats in this view'}
              </p>
            ) : (
              filteredChats.map((chat) => {
                const isActive = chat.id === activeChat?.id;
                return (
                  <div
                    key={chat.id}
                    onClick={() => {
                      playSfx('click', soundPack);
                      onSelectChat(chat.id);
                    }}
                    className="group p-2.5 rounded-xl border transition-all cursor-pointer"
                    style={{
                      background: isActive ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: isActive ? 'var(--border-strong)' : 'var(--border)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {chat.pinned && <Pin className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />}
                          <span
                            className="text-xs font-bold truncate"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {chat.title}
                          </span>
                        </div>
                        <div className="text-[10.5px] mt-1 font-mono-num truncate" style={{ color: 'var(--text-muted)' }}>
                          {chat.modelId} · {chat.messages.length} {lang === 'fa' ? 'پیام' : 'msgs'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 mt-2 pt-1.5 border-t" style={{ borderColor: 'var(--border)' }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRenameChat(chat);
                        }}
                        className="p-1 rounded-md hover:opacity-80 cursor-pointer"
                        style={{ color: 'var(--text-secondary)' }}
                        title={lang === 'fa' ? 'تغییر نام' : 'Rename'}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTogglePin(chat);
                        }}
                        className="p-1 rounded-md hover:opacity-80 cursor-pointer"
                        style={{ color: chat.pinned ? 'var(--accent)' : 'var(--text-secondary)' }}
                        title={lang === 'fa' ? 'سنجاق کردن' : 'Pin'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleArchive(chat);
                        }}
                        className="p-1 rounded-md hover:opacity-80 cursor-pointer"
                        style={{ color: chat.archived ? 'var(--accent-2)' : 'var(--text-secondary)' }}
                        title={lang === 'fa' ? 'بایگانی' : 'Archive'}
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteChat(chat);
                        }}
                        className="p-1 rounded-md hover:opacity-80 ms-auto cursor-pointer"
                        style={{ color: 'var(--danger)' }}
                        title={lang === 'fa' ? 'حذف' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Main Chat Workspace */}
        <section className="studio-card flex flex-col min-h-[580px] overflow-hidden">
          {/* Chat Controls Header */}
          <div
            className="p-3.5 border-b flex flex-wrap items-center justify-between gap-2.5"
            style={{ borderColor: 'var(--border)', background: 'var(--bg-elevated)' }}
          >
            <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
              <select
                value={activeChat?.modelId || defaultChatModel}
                onChange={(e) => {
                  const nextModel = e.target.value;
                  onUpdateChats((prev) =>
                    prev.map((c) =>
                      c.id === activeChat?.id
                        ? { ...c, modelId: nextModel, previousInteractionId: null }
                        : c
                    )
                  );
                }}
                className="studio-select text-xs py-1.5 w-auto min-w-[185px] font-mono-num"
                aria-label={lang === 'fa' ? 'انتخاب مدل چت' : 'Select chat model'}
              >
                {modelOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              {provider.protocol === 'gemini' && (
                <>
                  <select
                    value={activeChat?.thinkingLevel || 'auto'}
                    onChange={(e) => {
                      const val = e.target.value as ChatThread['thinkingLevel'];
                      onUpdateChats((prev) =>
                        prev.map((c) => (c.id === activeChat?.id ? { ...c, thinkingLevel: val } : c))
                      );
                    }}
                    className="studio-select text-xs py-1.5 w-auto"
                    aria-label={lang === 'fa' ? 'سطح تفکر' : 'Thinking level'}
                  >
                    <option value="auto">{lang === 'fa' ? 'تفکر: خودکار' : 'Thinking: Auto'}</option>
                    <option value="low">{lang === 'fa' ? 'تفکر: سریع' : 'Thinking: Low'}</option>
                    <option value="medium">{lang === 'fa' ? 'تفکر: متعادل' : 'Thinking: Medium'}</option>
                    <option value="high">{lang === 'fa' ? 'تفکر: عمیق' : 'Thinking: High'}</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      onUpdateChats((prev) =>
                        prev.map((c) =>
                          c.id === activeChat?.id ? { ...c, useSearch: !c.useSearch } : c
                        )
                      );
                    }}
                    className="px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    style={{
                      background: activeChat?.useSearch ? 'var(--accent-soft)' : 'var(--bg-input)',
                      borderColor: activeChat?.useSearch ? 'var(--border-strong)' : 'var(--border)',
                      color: activeChat?.useSearch ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    {lang === 'fa' ? 'جستجوی گوگل' : 'Google Search'}
                  </button>
                </>
              )}
            </div>

            <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fa' ? provider.nameFa : provider.nameEn}
              {memoryEnabled && ` · ${lang === 'fa' ? 'حافظه فعال' : 'Memory On'}`}
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 p-4 space-y-4 overflow-y-auto max-h-[520px] min-h-[380px]">
            {(!activeChat || activeChat.messages.length === 0) && !streaming ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3 border"
                  style={{ background: 'var(--accent-soft)', borderColor: 'var(--border-strong)' }}
                >
                  <Sparkles className="w-7 h-7" style={{ color: 'var(--accent)' }} />
                </div>
                <h3 className="text-base font-extrabold mb-1" style={{ color: 'var(--text-primary)' }}>
                  {lang === 'fa' ? 'به گفت‌وگوی هوشمند استودیو نگار خوش آمدید' : 'Welcome to Negar Studio Chat'}
                </h3>
                <p className="text-xs max-w-md leading-relaxed mb-5" style={{ color: 'var(--text-secondary)' }}>
                  {lang === 'fa'
                    ? 'می‌توانید متن بنویسید، تصویر، صوت، ویدیو یا PDF پیوست کنید، جستجوی وب را روشن کنید یا با دکمه‌های صوتی زنده گفت‌وگو و ترجمه هم‌زمان انجام دهید.'
                    : 'Type a prompt, attach images/audio/video/PDFs, enable Google Search grounding, or launch Live Voice and Simultaneous Translation.'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-xl">
                  {(lang === 'fa'
                    ? [
                        'یک سناریوی تبلیغاتی ۳۰ ثانیه‌ای برای برند قهوه تخصصی ایرانی بنویس',
                        'تفاوت سبک معماری هخامنشی تخت‌جمشید و معماری صفوی اصفهان را خلاصه کن',
                        'پرامپت سینمایی حرفه‌ای برای ساخت ویدیوی ۱۰ ثانیه‌ای از کویر لوت طراحی کن',
                        'یک برنامه یادگیری ۴ هفته‌ای برای تسلط بر هوش مصنوعی مولد پیشنهاد بده',
                      ]
                    : [
                        'Write a 30-second commercial script for a modern Persian tea house',
                        'Compare Persepolis Achaemenid stone reliefs with Isfahan Safavid tilework',
                        'Design a cinematic 10-second video prompt set in the Lut Desert at dusk',
                        'Create a 4-week study roadmap for multimodal AI app development',
                      ]
                  ).map((suggestion, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setInputText(suggestion)}
                      className="text-start p-3 rounded-xl border text-xs leading-relaxed transition-colors cursor-pointer hover:opacity-90"
                      style={{
                        background: 'var(--bg-elevated)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {activeChat?.messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className="max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 border"
                        style={{
                          background: isUser ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                          borderColor: isUser ? 'var(--border-strong)' : 'var(--border)',
                        }}
                      >
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-2 mb-2.5">
                            {msg.attachments.map((att) =>
                              att.mimeType.startsWith('image/') && att.dataUrl ? (
                                <img
                                  key={att.id}
                                  src={att.dataUrl}
                                  alt={att.name}
                                  className="w-24 h-24 object-cover rounded-xl border"
                                  style={{ borderColor: 'var(--border)' }}
                                />
                              ) : (
                                <div
                                  key={att.id}
                                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px]"
                                  style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                                >
                                  <FileText className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                                  <span className="truncate max-w-[140px]">{att.name}</span>
                                </div>
                              )
                            )}
                          </div>
                        )}

                        {msg.thought && (
                          <details className="mb-2.5 text-xs">
                            <summary
                              className="cursor-pointer font-semibold flex items-center gap-1.5 select-none"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              <Brain className="w-3.5 h-3.5" />
                              {lang === 'fa' ? 'روند تفکر مدل' : 'Model Reasoning'}
                            </summary>
                            <div
                              className="mt-1.5 p-2.5 rounded-xl border whitespace-pre-wrap text-[11.5px] leading-relaxed"
                              style={{
                                background: 'var(--bg-input)',
                                borderColor: 'var(--border)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              {msg.thought}
                            </div>
                          </details>
                        )}

                        <div
                          className="text-[13.5px] leading-7 whitespace-pre-wrap break-words"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {msg.text}
                        </div>

                        {msg.citations && msg.citations.length > 0 && (
                          <div className="mt-3 pt-2 border-t flex flex-wrap gap-2" style={{ borderColor: 'var(--border)' }}>
                            {msg.citations.slice(0, 6).map((c, idx) => {
                              const safeUrl = sanitizeHref(c.url);
                              if (!safeUrl) return null;
                              return (
                                <a
                                  key={idx}
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold underline"
                                  style={{ color: 'var(--accent-2)' }}
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>{c.title || safeUrl}</span>
                                </a>
                              );
                            })}
                          </div>
                        )}

                        {ttsAudioMap[msg.id] && (
                          <div className="mt-2.5">
                            <audio controls src={ttsAudioMap[msg.id]} className="w-full h-9" />
                          </div>
                        )}

                        <div
                          className="flex items-center justify-between gap-3 mt-2 pt-1.5 border-t text-[10.5px]"
                          style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
                        >
                          <span className="font-mono-num">
                            {msg.model ? `${msg.model} · ` : ''}
                            {new Date(msg.timestamp).toLocaleTimeString(lang === 'fa' ? 'fa-IR' : 'en-US', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {!isUser && (
                              <button
                                type="button"
                                disabled={ttsLoadingId === msg.id}
                                onClick={() => handleReadAloud(msg)}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:opacity-80 cursor-pointer"
                                style={{ color: 'var(--accent-2)' }}
                                title={lang === 'fa' ? 'پخش صوتی پاسخ (TTS)' : 'Read aloud (TTS)'}
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                                <span>
                                  {ttsLoadingId === msg.id
                                    ? lang === 'fa'
                                      ? 'تولید صدا...'
                                      : 'Synthesizing...'
                                    : lang === 'fa'
                                      ? 'شنیدن'
                                      : 'Listen'}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(msg.text).catch(() => {});
                                onNotify(lang === 'fa' ? 'متن کپی شد' : 'Copied to clipboard', 'ok');
                              }}
                              className="p-1 rounded hover:opacity-80 cursor-pointer"
                              style={{ color: 'var(--text-secondary)' }}
                              title={lang === 'fa' ? 'کپی' : 'Copy'}
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {streaming && (
                  <div className="flex flex-col items-start">
                    <div
                      className="max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 border"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
                    >
                      {streamDraftThought && (
                        <div
                          className="mb-2 p-2 rounded-lg text-[11px] whitespace-pre-wrap"
                          style={{ background: 'var(--bg-input)', color: 'var(--text-muted)' }}
                        >
                          {streamDraftThought}
                        </div>
                      )}
                      {streamDraftText ? (
                        <div className="text-[13.5px] leading-7 whitespace-pre-wrap" style={{ color: 'var(--text-primary)' }}>
                          {streamDraftText}
                          <span className="inline-block w-2 h-4 ms-1 align-middle animate-pulse" style={{ background: 'var(--accent)' }} />
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                          <span className="inline-flex gap-1">
                            <span className="w-2 h-2 rounded-full animate-bounce" style={{ background: 'var(--accent)' }} />
                            <span className="w-2 h-2 rounded-full animate-bounce [animation-delay:150ms]" style={{ background: 'var(--accent-2)' }} />
                            <span className="w-2 h-2 rounded-full animate-bounce [animation-delay:300ms]" style={{ background: 'var(--accent)' }} />
                          </span>
                          <span>{lang === 'fa' ? 'نگار در حال نوشتن است...' : 'Negar is typing...'}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Composer Footer */}
          <div className="p-3.5 border-t" style={{ borderColor: 'var(--border)', background: 'var(--bg-elevated)' }}>
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2.5">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs"
                    style={{ background: 'var(--bg-input)', borderColor: 'var(--border-strong)' }}
                  >
                    {att.mimeType.startsWith('image/') ? (
                      <img src={att.dataUrl} alt={att.name} className="w-6 h-6 rounded object-cover" />
                    ) : (
                      <FileText className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    )}
                    <span className="truncate max-w-[140px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                      className="p-0.5 rounded hover:opacity-75 cursor-pointer"
                      style={{ color: 'var(--danger)' }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,audio/*,video/*,.pdf,.txt,.md,.json,.csv"
                onChange={handleFilesSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="studio-btn-secondary p-2.5 shrink-0"
                title={lang === 'fa' ? 'پیوست تصویر، صوت، ویدیو یا PDF' : 'Attach image, audio, video, or PDF'}
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() =>
                  onOpenLive('transcribe', (spoken) =>
                    setInputText((prev) => (prev ? `${prev} ${spoken}` : spoken))
                  )
                }
                className="studio-btn-secondary p-2.5 shrink-0"
                title={lang === 'fa' ? 'تایپ صوتی زنده (Live Transcribe)' : 'Live Voice Dictation'}
              >
                <Mic className="w-4 h-4" />
              </button>

              <textarea
                rows={2}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={
                  lang === 'fa'
                    ? 'پیام خود را بنویسید... (Enter برای ارسال، Shift+Enter خط جدید)'
                    : 'Type your message... (Enter to send, Shift+Enter for new line)'
                }
                className="studio-input resize-none py-2.5 text-sm flex-1"
              />

              {streaming ? (
                <button
                  type="button"
                  onClick={handleStopStream}
                  className="studio-btn-danger py-2.5 px-4 shrink-0"
                >
                  <Square className="w-4 h-4" />
                  <span className="hidden sm:inline">{lang === 'fa' ? 'توقف' : 'Stop'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={!inputText.trim() && attachments.length === 0}
                  className="studio-btn-primary py-2.5 px-4 shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">{lang === 'fa' ? 'ارسال' : 'Send'}</span>
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
