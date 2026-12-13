export type Lang = 'fa' | 'en';

export type ViewId =
  | 'chat'
  | 'image'
  | 'video'
  | 'edit'
  | 'memory'
  | 'credits'
  | 'settings';

export type ThemeId =
  | 'achaemenid-cyrus'
  | 'neon-tehran'
  | 'firoozeh-isfahan'
  | 'shiraz-rose'
  | 'saffron-sunset'
  | 'kavir-carbon'
  | 'velvet-anarestan'
  | 'cyber-emerald'
  | 'damavand-steel'
  | 'alborz-light'
  | 'golestan-pastel';

export type FontId =
  | 'vazirmatn'
  | 'ibm'
  | 'readex'
  | 'lalezar'
  | 'amiri'
  | 'markazi'
  | 'mirza'
  | 'harmattan'
  | 'gulzar'
  | 'changa'
  | 'baloo'
  | 'shahab';

export type SoundPack = 'neon' | 'studio' | 'soft' | 'off';

export interface ThemeMeta {
  id: ThemeId;
  nameFa: string;
  nameEn: string;
  catFa: string;
  catEn: string;
  isLight?: boolean;
  colors: [string, string, string];
}

export interface FontMeta {
  id: FontId;
  nameFa: string;
  nameEn: string;
  styleFa: string;
  css: string;
}

export interface LivePricingRow {
  id: string;
  category: string;
  pricingNote: string;
  tier: string;
}

export interface ProviderBalance {
  live: boolean;
  verified?: boolean;
  remaining: number | null;
  total: number | null;
  unit: string;
  updatedAt: string | null;
  note: string;
}

export interface ProviderConfig {
  id: string;
  region: 'intl' | 'ir';
  protocol: 'gemini' | 'openai';
  studioUrl: string;
  nameFa: string;
  nameEn: string;
  descFa: string;
  descEn: string;
  baseUrl: string;
  modelsPath: string;
  balancePath: string;
  providerApiKey: string; // Only for non-Google third-party OpenAI-compatible providers
  tierId: string;
  monthlyQuota: number;
  dailyQuota: number;
  monthlyUsed: number;
  dailyUsed: number;
  lastDayKey: string;
  lastMonthKey: string;
  totalTokens: number;
  livePricing: LivePricingRow[];
  balance: ProviderBalance;
  models: {
    chat: string[];
    live: string[];
    image: string[];
    video: string[];
  };
}

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  size: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  thought?: string;
  model?: string;
  timestamp: string;
  attachments?: ChatAttachment[];
  citations?: Array<{ title?: string; url?: string }>;
}

export interface ChatThread {
  id: string;
  title: string;
  pinned: boolean;
  archived: boolean;
  modelId: string;
  previousInteractionId: string | null;
  useSearch: boolean;
  thinkingLevel: 'auto' | 'low' | 'medium' | 'high';
  messages: ChatMessage[];
  updatedAt: string;
}

export interface ImageItem {
  id: string;
  dataUrl: string;
  prompt: string;
  model: string;
  aspectRatio: string;
  imageSize: string;
  credits: number;
  createdAt: string;
  caption?: string;
}

export interface ImageProject {
  id: string;
  title: string;
  pinned: boolean;
  items: ImageItem[];
  createdAt: string;
}

export interface VideoItem {
  id: string;
  dataUrl: string;
  prompt: string;
  model: string;
  aspectRatio: string;
  resolution: string;
  duration: string;
  credits: number;
  interactionId: string | null;
  createdAt: string;
}

export interface VideoProject {
  id: string;
  title: string;
  pinned: boolean;
  items: VideoItem[];
  createdAt: string;
}

export interface MemoryItem {
  id: string;
  category: string;
  text: string;
  active: boolean;
  source: string;
  createdAt: string;
}

export interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  text: string;
}

export interface LedgerEntry {
  id: string;
  timestamp: string;
  providerId: string;
  task: 'chat' | 'image' | 'video' | 'edit' | 'subtitle' | 'tts' | 'transcribe';
  model: string;
  credits: number;
  tokens: number;
  status: 'ok' | 'cancelled' | 'error';
}

export interface StudioState {
  schemaVersion: number;
  lang: Lang;
  theme: ThemeId;
  font: FontId;
  soundPack: SoundPack;
  activeView: ViewId;
  activeProviderId: string;
  providers: Record<string, ProviderConfig>;
  defaults: {
    chat: string;
    live: string;
    image: string;
    video: string;
  };
  chats: ChatThread[];
  activeChatId: string;
  imageProjects: ImageProject[];
  activeImgProjectId: string;
  videoProjects: VideoProject[];
  activeVidProjectId: string;
  memoryEnabled: boolean;
  memoryItems: MemoryItem[];
  subtitles: SubtitleCue[];
  ledger: LedgerEntry[];
}

export type RobotJobKind = 'image' | 'video' | 'edit' | 'subtitle';

export interface RobotJobState {
  open: boolean;
  kind: RobotJobKind;
  title: string;
  subText: string;
  phaseText: string;
  progress: number;
  estimatedSeconds: number;
  prompt: string;
  happy: boolean;
  interactionId: string | null;
}

export interface ModalConfig {
  title: string;
  message?: string;
  mode: 'alert' | 'confirm' | 'rename' | 'success';
  defaultValue?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: (value?: string) => void;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'ok' | 'warn' | 'error';
}
